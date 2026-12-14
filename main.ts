// Fishing Game — make.fun entry (Node 22, standard library only).
// Copies game/ and screenshots/ to the output dir and writes dossier.json.
// Serve locally with `node serve.ts`, then open http://localhost:8080.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { deflateSync } from 'node:zlib';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---------------------------------------------------------------- PNG encoder (pure JS, no canvas)

// CRC32 lookup table (IEEE 802.3 polynomial 0xEDB88320).
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuf, data]);
  const crc = crc32(crcData);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(pixels: Uint8Array, width: number, height: number): Buffer {
  const raw: number[] = [];
  for (let y = 0; y < height; y++) {
    raw.push(0); // filter byte: None
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + x * 4;
      raw.push(pixels[idx], pixels[idx + 1], pixels[idx + 2], pixels[idx + 3]);
    }
  }
  const rawBuf = Buffer.from(raw);
  const deflated = deflateSync(rawBuf);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8);   // bit depth
  ihdrData.writeUInt8(6, 9);   // colour type: RGBA
  ihdrData.writeUInt8(0, 10);  // compression
  ihdrData.writeUInt8(0, 11);  // filter
  ihdrData.writeUInt8(0, 12);  // interlace
  const ihdr = buildChunk('IHDR', ihdrData);
  const idat = buildChunk('IDAT', deflated);
  const iend = buildChunk('IEND', Buffer.alloc(0));
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  return Buffer.concat([sig, ihdr, idat, iend]);
}

// ---------------------------------------------------------------- pixel renderer

const W = 1280;
const H = 480;
const SCALE_Y = H / 720; // scale from 720p logical to 480p screenshot

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderScene(scene: 'start' | 'play' | 'end', seed: number): Uint8Array {
  const pixels = new Uint8Array(W * H * 4);
  const rand = mulberry32(seed);

  const setPixel = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const idx = (y * W + x) * 4;
    pixels[idx] = r;
    pixels[idx + 1] = g;
    pixels[idx + 2] = b;
    pixels[idx + 3] = a;
  };

  const fillRect = (x: number, y: number, w: number, h: number, r: number, g: number, b: number) => {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        setPixel(px, py, r, g, b);
      }
    }
  };

  const drawEllipse = (cx: number, cy: number, rx: number, ry: number,
    r: number, g: number, b: number, a = 255) => {
    for (let py = Math.max(0, cy - ry); py <= Math.min(H - 1, cy + ry); py++) {
      for (let px = Math.max(0, cx - rx); px <= Math.min(W - 1, cx + rx); px++) {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          setPixel(px, py, r, g, b, a);
        }
      }
    }
  };

  const drawLine = (x0: number, y0: number, x1: number, y1: number,
    r: number, g: number, b: number) => {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = Math.round(x0);
    let y = Math.round(y0);
    const x1r = Math.round(x1);
    const y1r = Math.round(y1);
    const xEnd = sx > 0 ? x1r : x1r;
    const yEnd = sy > 0 ? y1r : y1r;
    while (true) {
      setPixel(x, y, r, g, b);
      if ((sx > 0 && x >= xEnd) || (sx < 0 && x <= xEnd) || (sy > 0 && y >= yEnd) || (sy < 0 && y <= yEnd)) {
        // Reached or passed the end point in one axis — check if we're at the endpoint
        if (x === x1r && y === y1r) break;
        // Otherwise, keep going but bound the iterations
        if ((sx > 0 && x > x1r) || (sx < 0 && x < x1r) || (sy > 0 && y > y1r) || (sy < 0 && y < y1r)) break;
      }
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  };

  // Background: sky
  fillRect(0, 0, W, H, 10, 26, 42);

  // Water gradient
  const waterTop = Math.floor(200 * SCALE_Y);
  const waterGrad = [13, 43, 69];
  for (let y = waterTop; y < H; y++) {
    const t = (y - waterTop) / (H - waterTop);
    const r = Math.floor(waterGrad[0] * (1 - t * 0.5));
    const g = Math.floor(waterGrad[1] * (1 - t * 0.5));
    const b = Math.floor(waterGrad[2] * (1 - t * 0.4));
    for (let x = 0; x < W; x++) {
      setPixel(x, y, r, g, b);
    }
  }

  // Waves
  for (let row = 0; row < 3; row++) {
    const baseY = waterTop + 20 + row * 40;
    for (let x = 0; x < W; x += 6) {
      const y = baseY + Math.sin(x * 0.02 + seed * 0.1 + row * 2) * 5;
      setPixel(x, Math.floor(y), 80, 160, 200);
    }
  }

  if (scene === 'start') {
    // Fish in background
    for (let i = 0; i < 5; i++) {
      const fx = 100 + rand() * (W - 200);
      const fy = waterTop + 40 + rand() * (H - waterTop - 80);
      const fsize = 30 + rand() * 20;
      drawEllipse(fx, fy, fsize, fsize * 0.5, 212, 149, 106);
      drawEllipse(fx - 8, fy - 8, fsize * 0.3, fsize * 0.2, 240, 200, 160);
      drawLine(fx + fsize * 0.4, fy, fx + fsize * 0.7, fy - 12, 160, 90, 58);
      drawLine(fx + fsize * 0.4, fy, fx + fsize * 0.7, fy + 12, 160, 90, 58);
    }
  } else if (scene === 'play') {
    // Player boat
    const boatX = W / 2 - 32;
    const boatY = H - 30;
    fillRect(boatX, boatY, 64, 16, 120, 80, 40);
    drawLine(boatX + 32, boatY, boatX + 32, boatY - 40, 80, 60, 30);
    drawLine(boatX + 32, boatY - 40, boatX + 32, boatY - 120, 200, 200, 200);
    drawEllipse(boatX + 32, boatY - 120, 6, 6, 232, 80, 64);
    drawEllipse(boatX + 32, boatY - 118, 4, 2, 180, 140, 120);

    // Fish swimming
    for (let i = 0; i < 6; i++) {
      const fx = 80 + rand() * (W - 160);
      const fy = waterTop + 60 + rand() * (H - waterTop - 120);
      const fsize = 26 + rand() * 18;
      const dir = rand() > 0.5 ? 1 : -1;
      drawEllipse(fx, fy, fsize, fsize * 0.45, 212, 149, 106);
      drawEllipse(fx - dir * 8, fy - 6, fsize * 0.3, fsize * 0.18, 240, 200, 160);
      drawLine(fx + dir * fsize * 0.4, fy, fx + dir * fsize * 0.7, fy - 10, 160, 90, 58);
      drawLine(fx + dir * fsize * 0.4, fy, fx + dir * fsize * 0.7, fy + 10, 160, 90, 58);
    }

    // Bass (bigger, greenish)
    for (let i = 0; i < 2; i++) {
      const fx = 100 + rand() * (W - 200);
      const fy = waterTop + 80 + rand() * (H - waterTop - 160);
      const fsize = 40 + rand() * 12;
      const dir = rand() > 0.5 ? 1 : -1;
      drawEllipse(fx, fy, fsize, fsize * 0.5, 74, 122, 74);
      drawEllipse(fx - dir * 10, fy - 8, fsize * 0.35, fsize * 0.2, 138, 184, 138);
      drawLine(fx + dir * fsize * 0.45, fy, fx + dir * fsize * 0.8, fy - 14, 58, 90, 58);
      drawLine(fx + dir * fsize * 0.45, fy, fx + dir * fsize * 0.8, fy + 14, 58, 90, 58);
    }
  } else { // end
    fillRect(0, 0, W, H, 0, 0, 0);
    const panelW = 500;
    const panelH = 200;
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2;
    fillRect(px, py, panelW, panelH, 10, 18, 30);
    for (let i = 0; i < panelH; i++) {
      setPixel(px, py + i, 80, 160, 200);
      setPixel(px + panelW - 1, py + i, 80, 160, 200);
    }
    for (let i = 0; i < panelW; i++) {
      setPixel(px + i, py, 80, 160, 200);
      setPixel(px + i, py + panelH - 1, 80, 160, 200);
    }
    fillRect(px + 50, py + 40, 400, 40, 20, 30, 50);
    fillRect(px + 50, py + 100, 400, 30, 20, 30, 50);
    drawEllipse(px + panelW / 2, py + 60, 30, 15, 212, 149, 106);
  }

  return pixels;
}

function generateScreenshots(screenshotsDir: string) {
  const scenes: Array<{ name: string; scene: 'start' | 'play' | 'end' }> = [
    { name: '1-start.png', scene: 'start' },
    { name: '2-play.png', scene: 'play' },
    { name: '3-end.png', scene: 'end' },
  ];

  for (const { name, scene } of scenes) {
    const pixels = renderScene(scene, 1);
    const png = encodePNG(pixels, W, H);
    writeFileSync(join(screenshotsDir, name), png);
  }
}

// ---------------------------------------------------------------- main program

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });

if (!existsSync(join(out, 'screenshots', '1-start.png'))) {
  generateScreenshots(join(out, 'screenshots'));
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
