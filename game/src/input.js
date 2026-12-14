// Fishing Game — keyboard and pointer input. Held keys give direction; one-shot presses queue
// bit flags (start/restart, pause, cast) taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CAST = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CAST_KEYS = new Set(['Space', 'Enter', 'KeyC']);

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;

  window.addEventListener('keydown', (e) => {
    if (LEFT.has(e.code)) left = true;
    else if (RIGHT.has(e.code)) right = true;
    else if (CONFIRM.has(e.code) && !e.repeat) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(e.code) && !e.repeat) actions |= ACTION_PAUSE;
    else if (CAST_KEYS.has(e.code) && !e.repeat) actions |= ACTION_CAST;
    else return;
    e.preventDefault();
  });

  window.addEventListener('keyup', (e) => {
    if (LEFT.has(e.code)) left = false;
    else if (RIGHT.has(e.code)) right = false;
  });

  window.addEventListener('blur', () => { left = false; right = false; });

  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
    actions |= ACTION_CAST;
  });

  return {
    /** -1 left, 1 right, 0 neither/both. */
    direction() { return (right ? 1 : 0) - (left ? 1 : 0); },
    /** One-shot presses since last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
