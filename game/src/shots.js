// Fishing Game — screenshot scenes for ?shot=start|play|end. Each advances the real rules from a
// fresh world with an autopilot that keeps the player alive, paints it twice, sets __shotReady.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_BASS } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 28;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.3;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 12;

/** Seconds until moving in `direction` runs the player into a fish (only bass count for end). */
function timeToHit(state, direction, horizon, avoidBass) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width,
      Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let i = 0; i < state.fish.length; i++) {
      const f = state.fish[i];
      if (!f.active) continue;
      if (avoidBass && f.kind !== KIND_BASS) continue;
      const kind = f.kind === KIND_BASS ? BASS_KIND : FISH_KIND;
      const y = f.y + (f.kind === KIND_BASS ? BASS.speed : FISH.speed) * t * 0.3;
      if (y + f.h > player.y && y < player.y + player.height &&
          f.x < x + player.width + MARGIN && f.x + f.w > x - MARGIN) return t;
    }
  }
  return Infinity;
}

const BASS_KIND = true;
const FISH_KIND = false;
const FISH = { speed: 120 };
const BASS = { speed: 80 };

/** Of the safe ways to move, the one toward the lowest fish (or centre); else the one hit latest. */
function autopilot(state, horizon, avoidBass) {
  let targetFish = null;
  for (let i = 0; i < state.fish.length; i++) {
    const f = state.fish[i];
    if (!f.active) continue;
    if (avoidBass && f.kind === KIND_BASS) continue;
    if (targetFish === null || f.y > targetFish.y) targetFish = f;
  }
  const target = targetFish === null ? FIELD.width / 2 : targetFish.x + targetFish.w / 2;
  const centre = state.player.x + state.player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon, avoidBass);
  for (let i = 0; i < DIRECTIONS.length && bestTime !== Infinity; i++) {
    const t = timeToHit(state, DIRECTIONS[i], horizon, avoidBass);
    if (t > bestTime) { bestTime = t; best = DIRECTIONS[i]; }
  }
  return best;
}

/** Set world to the named scene and return screen + best score to draw. */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i++) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const avoidBass = name !== 'end';
  for (let i = 0; i < limit / STEP; i++) {
    if (world.step(STEP, autopilot(world.state, horizon, avoidBass), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
