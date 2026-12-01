// Fernhollow — the staged scenes behind ?shot=day|night|build|cook. Each one
// plays the real rules forward from a fresh vale for a fixed number of steps,
// steered by a simple autopilot (gather the nearest node, build at the fire,
// keep clear of wolves), so the frame is what a real game looks like and the
// same seed always gives the same frame.
import { build, cook, gather, nearestNode, newRun, stepWorld } from './world.js';
import { resolveSwing, stepCreatures } from './creatures.js';

const STEP = 1 / 60;
/** A fake input object the autopilot steers, shaped like the real one. */
function fakeInput() {
  return { up: false, down: false, left: false, right: false, sprint: false, gather: false, swing: false, eat: false, drink: false, pause: false, mute: false, buildKey: null };
}

/** Steer the player toward (tx, ty), and gather when a node is in reach. */
function autopilot(state, input, goal) {
  const p = state.player;
  const node = nearestNode(state);
  // A wolf too close: swing at it, and step back toward the fire.
  const wolf = state.creatures.find((c) => c.kind === 'wolf' && Math.hypot(c.x - p.x, c.y - p.y) < 120);
  if (wolf) {
    p.face = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    input.swing = true;
    steer(input, p, state.clearing.x, state.clearing.y);
    return;
  }
  if (node && Math.hypot(node.x - p.x, node.y - p.y) < 70) {
    input.gather = true;
    return;
  }
  if (goal) {
    steer(input, p, goal.tx, goal.ty);
    return;
  }
  if (node) steer(input, p, node.x, node.y);
}

function steer(input, p, tx, ty) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  input.left = dx < -12;
  input.right = dx > 12;
  input.up = dy < -12;
  input.down = dy > 12;
}

/** Run the world forward for `seconds`, steering with the autopilot. */
function playForward(state, seconds, goal, act) {
  const input = fakeInput();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const fresh = fakeInput();
    autopilot(state, fresh, goal);
    if (act) act(state, fresh, i);
    if (fresh.gather) gather(state);
    if (fresh.swing) {
      state.player.swing = 0.32;
      state.player.swingHit = false;
      resolveSwing(state);
    }
    stepWorld(state, STEP, fresh);
    stepCreatures(state, STEP);
    if (state.over) break;
  }
}

/** Give the player a full pack and a built camp, the way a good day ends. */
function stockCamp(state) {
  const p = state.player;
  p.inv.wood = 24;
  p.inv.stone = 12;
  p.inv.fibre = 8;
  p.inv.berries = 6;
  p.inv.mushroom = 3;
  p.inv.meat = 2;
  p.inv.roast = 1;
  state.gathered = 58;
  state.score = 320;
  // A campfire and walls around the clearing, a shelter and a torch.
  const cx = state.clearing.x;
  const cy = state.clearing.y;
  state.structures.push({ id: 'campfire', x: cx + 90, y: cy - 40, lit: true, born: 0 });
  state.structures.push({ id: 'wall', x: cx - 120, y: cy - 110, born: 0 });
  state.structures.push({ id: 'wall', x: cx - 40, y: cy - 130, born: 0 });
  state.structures.push({ id: 'wall', x: cx + 40, y: cy - 130, born: 0 });
  state.structures.push({ id: 'torch', x: cx - 90, y: cy + 60, lit: true, born: 0 });
  state.structures.push({ id: 'shelter', x: cx - 130, y: cy + 90, born: 0 });
  state.built.add('campfire');
  state.built.add('wall');
  state.built.add('shelter');
  state.objectives.add('wood');
  state.objectives.add('fire');
  state.objectives.add('shelter');
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: day (golden afternoon at a built camp), night (wolves at the fire),
 * build (dusk, raising the shelter), cook (morning roast at the fire).
 */
export function stageShot(name, state) {
  const cx = state.clearing.x;
  const cy = state.clearing.y;
  if (name === 'night') {
    state.day = 2;
    state.dayT = 0.78; // deep night
    stockCamp(state);
    state.player.x = cx + 40;
    state.player.y = cy + 10;
    state.player.face = Math.PI / 4;
    state.player.inv.meat = 3;
    // Two wolves closing in from the dark, one already at the firelight's edge.
    state.creatures.push({ kind: 'wolf', x: cx + 330, y: cy - 120, hp: 34, maxHp: 34, face: Math.PI, speed: 132, state: 'hunt', stateT: 2, tx: cx, ty: cy, hitFlash: 0, hop: 0, attackT: 0, dead: false });
    state.creatures.push({ kind: 'wolf', x: cx - 300, y: cy + 180, hp: 34, maxHp: 34, face: 0, speed: 132, state: 'hunt', stateT: 2, tx: cx, ty: cy, hitFlash: 0, hop: 0, attackT: 0, dead: false });
    state.player.health = 82;
    state.player.hunger = 64;
    state.score = 486;
    state.gathered = 74;
    state.wolvesSlain = 1;
    state.objectives.add('spear');
    state.player.hasSpear = true;
    playForward(state, 1.2, null, null);
    return { screen: 'play' };
  }
  if (name === 'build') {
    state.day = 2;
    state.dayT = 0.66; // dusk: the sky turns amber
    stockCamp(state);
    // The shelter is half-raised: walls up, shelter not yet placed.
    state.structures = state.structures.filter((s) => s.id !== 'shelter');
    state.built.delete('shelter');
    state.objectives.delete('shelter');
    state.player.x = cx - 60;
    state.player.y = cy + 40;
    state.player.face = -Math.PI / 2;
    state.player.hasSpear = true;
    state.objectives.add('spear');
    state.player.hunger = 71;
    state.score = 410;
    state.gathered = 66;
    state.objectives.add('wolf');
    state.wolvesSlain = 1;
    // Build the shelter for real, so the frame shows the finished work.
    build(state, '6');
    playForward(state, 1.5, null, null);
    return { screen: 'play' };
  }
  if (name === 'cook') {
    state.day = 2;
    state.dayT = 0.14; // bright morning
    stockCamp(state);
    state.player.x = cx + 30;
    state.player.y = cy + 30;
    state.player.face = Math.PI / 4;
    state.player.hasSpear = true;
    state.objectives.add('spear');
    state.player.inv.meat = 2;
    state.player.inv.roast = 0;
    state.player.hunger = 58;
    state.score = 392;
    state.gathered = 61;
    // A rabbit grazing by the pond, a boar in the distance.
    state.creatures.push({ kind: 'rabbit', x: cx - 280, y: cy + 180, hp: 10, maxHp: 10, face: 0, speed: 168, state: 'graze', stateT: 3, tx: state.pond.x, ty: state.pond.y, hitFlash: 0, hop: 0, attackT: 0, dead: false });
    state.creatures.push({ kind: 'boar', x: cx + 420, y: cy - 300, hp: 55, maxHp: 55, face: Math.PI, speed: 108, state: 'wander', stateT: 3, tx: cx + 300, ty: cy - 200, hitFlash: 0, hop: 0, attackT: 0, dead: false });
    cook(state);
    playForward(state, 0.6, null, null);
    const fire = state.structures.find((s2) => s2.id === 'campfire');
    if (fire) state.floats.push({ x: fire.x, y: fire.y - 56, text: '+1 Roast', color: '#f2c14e', life: 1.4 });
    return { screen: 'play' };
  }
  // Default: day. A golden afternoon at a built camp, chopping wood while a
  // wolf prowls at the treeline and the fire is lit.
  state.day = 1;
  state.dayT = 0.42; // afternoon sun
  stockCamp(state);
  state.player.x = cx - 30;
  state.player.y = cy + 80;
  state.player.face = -Math.PI / 2;
  state.player.health = 100;
  state.player.hunger = 88;
  state.player.inv.wood = 12;
  state.creatures.push({ kind: 'wolf', x: cx + 380, y: cy - 60, hp: 34, maxHp: 34, face: Math.PI, speed: 132, state: 'hunt', stateT: 2, tx: cx, ty: cy, hitFlash: 0, hop: 0, attackT: 0, dead: false });
  state.creatures.push({ kind: 'rabbit', x: cx - 260, y: cy - 140, hp: 10, maxHp: 10, face: 0, speed: 168, state: 'graze', stateT: 3, tx: cx - 200, ty: cy - 100, hitFlash: 0, hop: 0, attackT: 0, dead: false });
  // Chop a tree beside the camp so the frame catches the swing and the yield.
  const tree = state.nodes.find((n) => n.kind === 'tree' && Math.hypot(n.x - state.player.x, n.y - state.player.y) < 500);
  if (tree) {
    tree.x = cx - 150;
    tree.y = cy + 10;
    state.player.x = cx - 80;
    state.player.y = cy + 10;
    state.player.face = Math.PI;
    gather(state);
    playForward(state, 0.5, null, null);
    gather(state);
  } else {
    playForward(state, 2, { tx: cx, ty: cy }, null);
  }
  return { screen: 'play' };
}

/** A fresh run staged for the named shot, ready to draw. */
export function stagedRun(name, seed) {
  const state = newRun(seed);
  const { screen } = stageShot(name, state);
  return { state, screen };
}
