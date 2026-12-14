// Fishing Game — drawing only. Takes world state and screen, paints to canvas scaled to window.
import { CAST, FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_BASS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 620, top: 130, line: 32, bottom: 66 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) { value = next; text = prefix + next; }
    return text;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function drawWater(state) {
    // Sky
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY - 180);
    // Water gradient
    const grad = ctx.createLinearGradient(0, FIELD.groundY - 180, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.waterTop);
    grad.addColorStop(0.4, PALETTE.waterDeep);
    grad.addColorStop(1, '#021018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, FIELD.groundY - 180, FIELD.width, 180 + FIELD.height - FIELD.groundY);

    // Waves
    ctx.strokeStyle = 'rgba(100, 180, 220, 0.15)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      const baseY = FIELD.groundY - 160 + row * 40;
      for (let x = 0; x <= FIELD.width; x += 8) {
        const y = baseY + Math.sin(x * 0.02 + state.elapsed * 2 + row) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawFish(f) {
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    const dir = f.vx >= 0 ? 1 : -1;
    const bodyColor = f.kind === KIND_BASS ? PALETTE.bassBody : PALETTE.fishBody;
    const bellyColor = f.kind === KIND_BASS ? PALETTE.bassBelly : PALETTE.fishBelly;
    const finColor = f.kind === KIND_BASS ? '#3a5a3a' : PALETTE.fishFin;

    // Body ellipse
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy, f.w / 2, f.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly
    ctx.fillStyle = bellyColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy + f.h * 0.15, f.w / 2.5, f.h / 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    ctx.fillStyle = finColor;
    ctx.beginPath();
    const tailX = cx + dir * f.w * 0.45;
    ctx.moveTo(tailX, cy);
    ctx.lineTo(tailX + dir * 14, cy - 14);
    ctx.lineTo(tailX + dir * 14, cy + 14);
    ctx.closePath();
    ctx.fill();

    // Dorsal fin
    ctx.beginPath();
    ctx.ellipse(cx - dir * 8, cy - f.h * 0.35, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = '#101010';
    ctx.beginPath();
    ctx.arc(cx + dir * 8, cy - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + dir * 10, cy - 5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.fillStyle = '#8a4a2a';
    ctx.beginPath();
    ctx.arc(cx + dir * (f.w / 2 + 2), cy + 2, 3, 0, Math.PI);
    ctx.fill();
  }

  function drawBobber(x, y, depth) {
    // Line
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + depth);
    ctx.stroke();

    // Bobber at top
    ctx.fillStyle = PALETTE.bobber;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // Bobber at depth
    if (depth > 0) {
      ctx.fillStyle = PALETTE.bobber;
      ctx.beginPath();
      ctx.arc(x, y + depth, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillRect(p.x, p.y, p.width, p.height);
    // Fishing rod hint
    ctx.strokeStyle = '#8a6a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + 10, p.y);
    ctx.lineTo(p.x + 10, p.y - 40);
    ctx.stroke();
  }

  function drawHud(state) {
    ctx.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 20, 28, PALETTE.text, 'left');
    text(levelLabel(state.level), FIELD.width / 2, 20, 28, PALETTE.text, 'center');
    const firstLife = FIELD.width - 24 - LIVES * (22 + 8) + 8;
    text('Lives', firstLife - 10, 20, 28, PALETTE.text, 'right');
    for (let i = 0; i < LIVES; i++) {
      ctx.fillStyle = i < state.lives ? PALETTE.gold : PALETTE.muted;
      ctx.beginPath();
      ctx.arc(firstLife + i * 30 + 8, 32, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cast indicator
    if (state.castLine) {
      ctx.fillStyle = PALETTE.bobber;
      ctx.font = '16px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('Casting...', 24, 58);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(8, 18, 30, 0.92)';
    ctx.fillRect(x, y, PANEL.width, height);
    ctx.strokeStyle = 'rgba(100, 180, 220, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, PANEL.width, height);
    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = ['Cast your line and catch fish for points.', 'Move with ← → or A D.  Cast with Space.', ''];
  const PAUSED_LINES = ['The water waits for you.'];
  const OVER_LINES = ['', ''];

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020810';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWater(state);

    // Draw all fish
    for (const f of state.fish) {
      if (!f.active) continue;
      drawFish(f);
    }

    drawPlayer(state);

    // Bobber if casting
    if (state.castLine) {
      drawBobber(state.bobberX, state.player.y, state.bobberDepth);
    }

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[2] = bestLabel(best);
      drawPanel('Fishing Game', TITLE_LINES, 'Press Space or click to cast');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press Space to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = scoreLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('Game over', OVER_LINES, 'Press Space to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
