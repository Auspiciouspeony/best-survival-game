// Fernhollow — keyboard and mouse: WASD or arrows to move, click or E to
// gather, Space to swing, 1-6 to build, F to eat, Q to drink, P to pause.
export function newInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    // Edge-triggered actions, consumed by the loop the frame they fire.
    gather: false,
    swing: false,
    eat: false,
    drink: false,
    pause: false,
    mute: false,
    buildKey: null,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
  };
}

/** Wire the page's keyboard and mouse into an input state. */
export function attachInput(input, canvas) {
  const keys = {};
  const down = (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') e.preventDefault();
    if (k === 'w' || k === 'arrowup') input.up = true;
    if (k === 's' || k === 'arrowdown') input.down = true;
    if (k === 'a' || k === 'arrowleft') input.left = true;
    if (k === 'd' || k === 'arrowright') input.right = true;
    if (k === 'shift') input.sprint = true;
    if (k === 'e') input.gather = true;
    if (k === ' ') input.swing = true;
    if (k === 'f') input.eat = true;
    if (k === 'q') input.drink = true;
    if (k === 'p') input.pause = true;
    if (k === 'm') input.mute = true;
    if (['1', '2', '3', '4', '5', '6'].includes(k)) input.buildKey = k;
  };
  const up = (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === 'w' || k === 'arrowup') input.up = false;
    if (k === 's' || k === 'arrowdown') input.down = false;
    if (k === 'a' || k === 'arrowleft') input.left = false;
    if (k === 'd' || k === 'arrowright') input.right = false;
    if (k === 'shift') input.sprint = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.mouseClicked = true;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

/** Clear the one-frame actions after the loop has read them. */
export function clearEdges(input) {
  input.gather = false;
  input.swing = false;
  input.eat = false;
  input.drink = false;
  input.pause = false;
  input.mute = false;
  input.buildKey = null;
  input.mouseClicked = false;
}
