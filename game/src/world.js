// Fishing Game — rules and state. No drawing, no browser: the fish pool, casting, collisions,
// score, lives and level. step() advances one fixed step and returns bit flags.
import { BASS, CAST, FIELD, FISH, LEVEL, LIVES, PLAYER, POOL_SIZE } from './config.js';

export const KIND_FISH = 0;
export const KIND_BASS = 1;
export const EVENT_CATCH = 1;
export const EVENT_MISS = 2;
export const EVENT_OVER = 4;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2 - PLAYER.width / 2,
    y: FIELD.groundY - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    invulnerable: 0,
  };
  const fish = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    fish.push({ active: false, kind: KIND_FISH, x: 0, y: 0, w: 0, h: 0, vx: 0, vy: 0, phase: 0 });
  }
  const state = {
    player, fish,
    score: 0, lives: LIVES, level: 1,
    elapsed: 0,
    castLine: false,
    castProgress: 0,
    castDir: 0,
    bobberX: 0,
    bobberY: 0,
    bobberDepth: 0,
    catchCooldown: 0,
    fishTimer: FISH.interval,
    bassTimer: BASS.interval,
  };

  function reset() {
    player.x = FIELD.width / 2 - PLAYER.width / 2;
    player.invulnerable = 0;
    for (const f of fish) f.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.castLine = false;
    state.castProgress = 0;
    state.castDir = 0;
    state.bobberX = 0;
    state.bobberY = 0;
    state.bobberDepth = 0;
    state.catchCooldown = 0;
    state.fishTimer = FISH.interval;
    state.bassTimer = BASS.interval;
  }

  function freeFish() {
    for (const f of fish) if (!f.active) return f;
    return null;
  }

  function spawnFish() {
    const f = freeFish();
    if (!f) return;
    f.active = true;
    f.kind = KIND_FISH;
    f.w = FISH.size;
    f.h = FISH.size * 0.5;
    f.x = 40 + random() * (FIELD.width - 80 - f.w);
    f.y = FIELD.groundY - 80 - random() * 200;
    f.vx = (random() - 0.5) * FISH.speed;
    f.vy = (random() - 0.5) * FISH.speed * 0.3;
    f.phase = random() * Math.PI * 2;
  }

  function spawnBass() {
    const f = freeFish();
    if (!f) return;
    f.active = true;
    f.kind = KIND_BASS;
    f.w = BASS.size;
    f.h = BASS.size * 0.5;
    f.x = 20 + random() * (FIELD.width - 40 - f.w);
    f.y = FIELD.groundY - 60 - random() * 160;
    f.vx = (random() - 0.5) * BASS.speed;
    f.vy = (random() - 0.5) * BASS.speed * 0.2;
    f.phase = random() * Math.PI * 2;
  }

  function fishInterval() {
    return Math.max(0.35, FISH.interval * 0.92 ** (state.level - 1));
  }
  function bassInterval() {
    return Math.max(1.2, BASS.interval * 0.95 ** (state.level - 1));
  }

  /** One fixed step. direction: -1 left, 0 still, 1 right. harmless: title screen (no collisions). */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));

    // Player movement
    player.x = Math.min(FIELD.width - player.width,
      Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // Casting logic
    if (!state.castLine && !harmless) {
      // Auto-cast when player holds position (simulate click for screenshots)
      // In real play, cast is triggered by action; here we auto-cast periodically for demo
      state.catchCooldown -= dt;
      if (state.catchCooldown <= 0 && freeFish()) {
        state.castLine = true;
        state.castProgress = 0;
        state.castDir = 1; // cast out
        state.bobberX = player.x + player.width / 2;
        state.bobberY = player.y;
        state.bobberDepth = 0;
      }
    }

    if (state.castLine) {
      if (state.castDir === 1) {
        state.castProgress += CAST.speed * dt;
        state.bobberDepth = Math.min(CAST.depth, state.castProgress);
        if (state.castProgress >= CAST.depth) {
          state.castDir = -1; // retract
        }
      } else {
        state.castProgress -= CAST.retract * dt;
        state.bobberDepth = Math.max(0, state.castProgress);
        if (state.castProgress <= 0) {
          state.castLine = false;
          // Check catch: if any fish near bobber
          const bx = state.bobberX;
          const by = FIELD.groundY - state.bobberDepth;
          for (const f of fish) {
            if (!f.active) continue;
            if (overlaps({ x: bx - 20, y: by - 20, width: 40, height: 40 }, { x: f.x, y: f.y, width: f.w, height: f.h })) {
              if (!harmless) {
                state.score += (f.kind === KIND_BASS ? BASS.points : FISH.points);
                events |= EVENT_CATCH;
                f.active = false;
              }
            }
          }
          if (!harmless && events === 0) {
            events |= EVENT_MISS;
            state.lives -= 1;
            player.invulnerable = PLAYER.invulnerable;
            if (state.lives === 0) events |= EVENT_OVER;
          }
          state.catchCooldown = 1.5;
        }
      }
    }

    // Spawn fish
    state.fishTimer -= dt;
    if (state.fishTimer <= 0) {
      spawnFish();
      state.fishTimer += fishInterval();
    }
    state.bassTimer -= dt;
    if (state.bassTimer <= 0) {
      spawnBass();
      state.bassTimer += bassInterval();
    }

    // Move fish
    for (const f of fish) {
      if (!f.active) continue;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.phase += dt * 3;
      // Bounce off walls
      if (f.x < 0 || f.x + f.w > FIELD.width) f.vx = -f.vx;
      if (f.y < FIELD.groundY - 300 || f.y > FIELD.groundY - 40) f.vy = -f.vy;
      // Keep in bounds
      f.x = Math.max(0, Math.min(FIELD.width - f.w, f.x));
      f.y = Math.max(FIELD.groundY - 320, Math.min(FIELD.groundY - 20, f.y));
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
