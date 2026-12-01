// Keyboard and pointer input. Held keys give a movement vector; one-shot presses (start,
// pause, eat, craft, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_CRAFT_FIRE = 8;
export const ACTION_CRAFT_WALL = 16;
export const ACTION_CRAFT_TORCH = 32;
export const ACTION_COOK = 64;
export const ACTION_MUTE = 128;
export const ACTION_CRAFT_SPEAR = 256;
export const ACTION_DRINK = 512;
export const ACTION_CRAFT_SHELTER = 1024;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = new Set();
  const sprintKeys = new Set();
  let actions = 0;
  let swingHeld = false;
  let swingPressed = false;
  const mouse = { x: 0, y: 0, inside: false };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      sprintKeys.add(event.code);
      return;
    }
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        // Space also swings the axe once play has started.
        if (event.code === 'Space') swingPressed = true;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_DRINK;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CRAFT_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CRAFT_WALL;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_CRAFT_TORCH;
    } else if (event.code === 'Digit4') {
      if (!event.repeat) actions |= ACTION_COOK;
    } else if (event.code === 'Digit5') {
      if (!event.repeat) actions |= ACTION_CRAFT_SPEAR;
    } else if (event.code === 'Digit6') {
      if (!event.repeat) actions |= ACTION_CRAFT_SHELTER;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyE') {
      swingHeld = true;
      if (!event.repeat) swingPressed = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    sprintKeys.delete(event.code);
    if (event.code === 'KeyE') swingHeld = false;
  });
  window.addEventListener('blur', () => {
    held.clear();
    sprintKeys.clear();
    swingHeld = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
    swingHeld = true;
    swingPressed = true;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    swingHeld = false;
  });

  /** Normalised movement vector from the held keys. */
  function move() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      if (LEFT.has(code)) x -= 1;
      else if (RIGHT.has(code)) x += 1;
      else if (UP.has(code)) y -= 1;
      else if (DOWN.has(code)) y += 1;
    }
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** True once when the axe key or mouse button goes down; the loop clears it. */
  function takeSwing() {
    const taken = swingPressed;
    swingPressed = false;
    return taken;
  }

  function swingIsHeld() {
    return swingHeld;
  }

  /** True while either Shift key is held: sprint. */
  function sprint() {
    return sprintKeys.size > 0;
  }

  return { move, takeActions, takeSwing, swingIsHeld, sprint, mouse };
}
