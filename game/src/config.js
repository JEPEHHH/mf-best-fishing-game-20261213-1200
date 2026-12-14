// Fishing Game — tuning constants. Playfield 1280x720 logical; the renderer scales to the window.
export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** Fixed simulation step, in seconds. */ export const STEP = 1 / 60;

export const FISH = {
  size: 48,
  speed: 120,
  speedPerLevel: 20,
  interval: 1.2,
  intervalJitter: 0.6,
  points: 10,
};

export const BASS = {
  size: 56,
  speed: 80,
  speedPerLevel: 12,
  interval: 3.0,
  intervalJitter: 1.0,
  points: 25,
};

export const CAST = {
  speed: 600,
  retract: 400,
  depth: 420,
};

export const PLAYER = {
  width: 64,
  height: 20,
  speed: 480,
  invulnerable: 1.2,
};

export const LIVES = 3;
export const LEVEL = { seconds: 15, max: 12 };
export const POOL_SIZE = 48;

export const PALETTE = {
  sky: '#0a1a2a',
  waterTop: '#0d2b45',
  waterDeep: '#062030',
  waterShallow: '#1a5a7a',
  fishBody: '#d4956a',
  fishBelly: '#f0c8a0',
  fishFin: '#a05a3a',
  bassBody: '#4a7a4a',
  bassBelly: '#8ab88a',
  line: '#c8c8c8',
  bobber: '#e85040',
  panel: '#0a1a2a',
  text: '#e8f0f8',
  muted: '#8899aa',
  gold: '#f0c040',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'fishing-game.best';
