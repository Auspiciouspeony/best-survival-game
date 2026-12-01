// Fernhollow — boot and the game loop: title, play, pause and game over,
// plus the ?shot= scenes the screenshots are taken from.
import { VIEW } from './config.js';
import { attachInput, clearEdges, newInput } from './input.js';
import { build, drink, eat, gather, nearestNode, newRun, stepWorld, toast } from './world.js';
import { resolveSwing, stepCreatures } from './creatures.js';
import { ZOOM, cameraFor, drawFrame } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, newAudio, playBuild, playChop, playHurt, playPickup, playSwing } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const input = newInput();
attachInput(input, canvas);
const audio = newAudio();

let state = newRun(seed);
let screen = 'title'; // title | play | over
let paused = false;
let statusT = 0;

if (shotName) {
  // A staged screenshot scene: the frame is fixed, only the fire flickers.
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  state.nearestNode = nearestNode(state);
  const drawShot = () => {
    state.time += 1 / 60;
    drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
    requestAnimationFrame(drawShot);
  };
  drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
  requestAnimationFrame(drawShot);
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** One frame of the live game: read input, step the world, draw it. */
function tick(dt) {
  if (input.mute) audio.muted = !audio.muted;
  if (input.pause && screen === 'play') {
    paused = !paused;
    toast(state, paused ? 'Paused — press P to continue' : '');
  }
  if (screen === 'title') {
    if (input.swing || input.mouseClicked || input.gather) {
      ensureAudio(audio);
      screen = 'play';
      toast(state, 'Gather wood and stone — build a campfire before dusk [1]');
    }
    drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
    clearEdges(input);
    return;
  }
  if (screen === 'over') {
    if (input.swing || input.mouseClicked) {
      restart();
    }
    drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
    clearEdges(input);
    return;
  }
  if (paused) {
    drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
    clearEdges(input);
    return;
  }

  // Mouse click: face the click, gather what is near, else swing at it.
  if (input.mouseClicked) {
    ensureAudio(audio);
    const rect = canvas.getBoundingClientRect();
    const sx = (input.mouseX / rect.width) * VIEW.width;
    const sy = (input.mouseY / rect.height) * VIEW.height;
    const cam = cameraFor(state, VIEW.width / ZOOM, VIEW.height / ZOOM);
    const wx = cam.x + sx / ZOOM;
    const wy = cam.y + sy / ZOOM;
    state.player.face = Math.atan2(wy - state.player.y, wx - state.player.x);
    const node = nearestNode(state);
    if (node && Math.hypot(node.x - state.player.x, node.y - state.player.y) < 90) {
      gather(state);
      playChop(audio);
    } else {
      state.player.swing = 0.32;
      state.player.swingHit = false;
      playSwing(audio);
    }
  }
  if (input.gather) {
    if (gather(state)) playChop(audio);
    else {
      state.player.swing = 0.32;
      state.player.swingHit = false;
      playSwing(audio);
    }
  }
  if (input.swing) {
    state.player.swing = 0.32;
    state.player.swingHit = false;
    playSwing(audio);
  }
  if (input.buildKey) {
    const msg = build(state, input.buildKey);
    if (msg) {
      toast(state, msg);
      if (msg.includes('built') || msg.includes('crafted')) playBuild(audio);
    }
  }
  if (input.eat) {
    const msg = eat(state);
    toast(state, msg);
    if (msg.startsWith('Ate')) playPickup(audio);
  }
  if (input.drink) toast(state, drink(state));

  const hpBefore = state.player.health;
  const event = stepWorld(state, dt, input);
  stepCreatures(state, dt);
  resolveSwing(state);
  if (state.player.health < hpBefore) playHurt(audio);
  state.nearestNode = nearestNode(state);

  // The screen reader's status line, updated twice a second.
  statusT += dt;
  if (statusT > 0.5) {
    statusT = 0;
    const p = state.player;
    statusLine.textContent = `Day ${state.day}, health ${Math.round(p.health)}, hunger ${Math.round(p.hunger)}, score ${state.score}.`;
  }
  if (event === 1 || state.over) screen = 'over';
  drawFrame(ctx, state, screen, VIEW.width, VIEW.height);
  clearEdges(input);
}

/** Start a fresh run after game over. */
function restart() {
  state = newRun((Math.random() * 1e9) | 0);
  screen = 'play';
  paused = false;
  toast(state, 'A new day in the vale — gather before dusk');
}

// Restart with R as well as a click.
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'r' && screen === 'over') restart();
});
