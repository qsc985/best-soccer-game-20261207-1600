// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (shoot, pass, sprint release, start, pause) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost and
// never counted twice. The mouse aims: a click passes toward the clicked
// point, and the pointer's position steers a charged shot.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_SHOOT_RELEASE = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX', 'KeyK']);
const SHOOT = new Set(['Space']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false, sprint: false };
  let actions = 0;
  let pointer = { x: 0, y: 0, inside: false };
  let click = null;

  function setKey(code, value) {
    if (UP.has(code)) keys.up = value;
    else if (DOWN.has(code)) keys.down = value;
    else if (LEFT.has(code)) keys.left = value;
    else if (RIGHT.has(code)) keys.right = value;
    else if (SPRINT.has(code)) keys.sprint = value;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || SPRINT.has(event.code)) {
      setKey(event.code, true);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SHOOT.has(event.code)) actions |= ACTION_SHOOT_RELEASE;
    setKey(event.code, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.up = keys.down = keys.left = keys.right = keys.sprint = false;
  });

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    pointer = { ...toLogical(event), inside: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    pointer = { ...point, inside: true };
    if (event.button === 0) click = point;
    else if (event.button === 2) actions |= ACTION_SHOOT;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Normalised steering from the held movement keys. */
    move() {
      const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      const length = Math.hypot(x, y);
      return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
    },
    sprinting() {
      return keys.sprint;
    },
    /** The pointer's position in logical pitch coordinates. */
    pointer() {
      return pointer;
    },
    /** The last click point since the previous call, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
