/**
 * Audio engine — procedural sound effects using Web Audio API.
 * No external files; all sounds synthesised at runtime.
 */

/**
 * Lazy-initialise an AudioContext bound to this page.
 * Browsers require a user gesture before creating/resuming an AudioContext,
 * so we create it on the first pointer/keyboard interaction.
 */
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Play a short beep at `Hz` for `duration` seconds with a quick fade-out.
 */
function beep(
  freq,
  duration,
  volume = 0.18,
  type = 'sine'
) {
  const ctx = ensureAudio();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration + 0.02);
}

/**
 * Little splash when a cast lands in the water.
 */
export function playSplash() {
  beep(220, 0.12, 0.10, 'triangle');
  beep(140, 0.18, 0.08, 'triangle');
}

/**
 * Tug when the hook catches a fish — three quick rising notes.
 */
export function playTug() {
  beep(330, 0.08, 0.14);
  beep(440, 0.07, 0.14);
  beep(550, 0.10, 0.14);
}

/**
 * Cheer when a fish is landed.
 */
export function playCatch() {
  beep(523, 0.12, 0.16, 'triangle');
  beep(659, 0.12, 0.16, 'triangle');
  beep(784, 0.20, 0.16, 'triangle');
}

/**
 * Soft thunk when a cast misses water.
 */
export function playMiss() {
  beep(100, 0.22, 0.08, 'sawtooth');
}

/**
 * UI click / button confirmation.
 */
export function playClick() {
  beep(880, 0.04, 0.10, 'square');
}
