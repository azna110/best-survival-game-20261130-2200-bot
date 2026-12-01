// Keyboard and mouse, read fresh every frame. The game asks this module
// what the player is doing right now; it never touches DOM events itself.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_EAT = 'eat';
export const ACTION_BUILD_FIRE = 'fire';
export const ACTION_BUILD_SHELTER = 'shelter';
export const ACTION_BUILD_TORCH = 'torch';
export const ACTION_SLEEP = 'sleep';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  p: ACTION_PAUSE,
  f: ACTION_EAT,
  1: ACTION_BUILD_FIRE,
  2: ACTION_BUILD_SHELTER,
  3: ACTION_BUILD_TORCH,
  e: ACTION_SLEEP,
  m: ACTION_MUTE,
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 };

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const k = keyOf(event);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  function track(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (event) => {
    track(event);
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    keys, mouse,
    /** Movement vector from WASD or arrows, normalised. */
    move() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    /** True once for the frame the key went down (edge-triggered). */
    actionPressed(action) {
      for (const k of pressed) {
        if (KEY_ACTIONS[k] === action) return true;
      }
      return false;
    },
    /** True while the key is held. */
    actionHeld(action) {
      for (const k of keys) {
        if (KEY_ACTIONS[k] === action) return true;
      }
      return false;
    },
    /** True once for the frame the mouse was clicked. */
    clicked() {
      return mouse.clicked;
    },
    /** Clear the edge-triggered presses after the frame reads them. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
