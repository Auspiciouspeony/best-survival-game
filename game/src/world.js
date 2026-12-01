// Fernhollow — the vale itself: what grows in it, what the player can gather
// and build, and the clock that turns day into night.
import { CREATURES, DAY_LENGTH, GATHER, OBJECTIVES, PHASE, PLAYER, RECIPES, WORLD } from './config.js';
import { makeRandom, pick, randInt } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_MUSHROOM = 'mushroom';
export const KIND_FIBRE = 'fibre';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;

/** A fresh, empty run: day one, dawn, an empty pack and a new vale. */
export function newRun(seed) {
  const rng = makeRandom(seed);
  const state = {
    seed,
    rng,
    time: 0, // seconds since the run began
    day: 1,
    dayT: 0.06, // fraction through the current day (0 = dawn)
    over: false,
    won: false,
    score: 0,
    gathered: 0,
    wolvesSlain: 0,
    boarsSlain: 0,
    rabbitsHunted: 0,
    built: new Set(),
    objectives: new Set(),
    toast: '',
    toastUntil: 0,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2 + 60,
      face: -Math.PI / 2,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      stamina: PLAYER.maxStamina,
      inv: { wood: 0, stone: 0, fibre: 0, berries: 0, mushroom: 0, meat: 0, roast: 0 },
      hasSpear: false,
      swing: 0, // seconds left in the current swing, 0 = not swinging
      swingHit: false,
      hurt: 0, // seconds left of the red hurt flash
      walkPhase: 0,
      moving: false,
      nearFire: false,
      sheltered: false,
    },
    nodes: [],
    structures: [],
    creatures: [],
    particles: [],
    floats: [], // floating "+2 Wood" texts
    pond: { x: WORLD.width * 0.24, y: WORLD.height * 0.26, rx: 190, ry: 120 },
    clearing: { x: WORLD.width / 2, y: WORLD.height / 2 + 60, r: 160 },
    nightSpawned: 0, // wolves released so far tonight
    bloodMoon: false,
    rain: false,
  };
  growVale(state);
  return state;
}

/** Scatter trees, rocks, bushes, mushrooms and fibre grass over the vale. */
function growVale(state) {
  const { rng } = state;
  const clear = (x, y, r) => {
    const dx = x - state.clearing.x;
    const dy = y - state.clearing.y;
    if (dx * dx + dy * dy < (state.clearing.r + r) * (state.clearing.r + r)) return true;
    const px = x - state.pond.x;
    const py = y - state.pond.y;
    return (px * px) / (state.pond.rx + r) ** 2 + (py * py) / (state.pond.ry + r) ** 2 < 1;
  };
  const kinds = [];
  for (let i = 0; i < 46; i += 1) kinds.push({ kind: KIND_TREE, kind2: pick(rng, ['oak', 'pine', 'pine', 'birch']) });
  for (let i = 0; i < 22; i += 1) kinds.push({ kind: KIND_ROCK });
  for (let i = 0; i < 20; i += 1) kinds.push({ kind: KIND_BUSH });
  for (let i = 0; i < 16; i += 1) kinds.push({ kind: KIND_MUSHROOM });
  for (let i = 0; i < 26; i += 1) kinds.push({ kind: KIND_FIBRE });
  for (const spec of kinds) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = 70 + rng() * (WORLD.width - 140);
      y = 70 + rng() * (WORLD.height - 140);
      tries += 1;
    } while (clear(x, y, 60) && tries < 24);
    const node = {
      kind: spec.kind,
      tree: spec.kind2 ?? null,
      x,
      y,
      size: 0.8 + rng() * 0.5,
      hits: GATHER[spec.kind].hits,
      maxHits: GATHER[spec.kind].hits,
      shake: 0,
      sway: rng() * Math.PI * 2,
    };
    state.nodes.push(node);
  }
  // The first rabbits and a boar, already grazing when the run opens.
  for (let i = 0; i < 4; i += 1) {
    state.creatures.push(spawnCreature(state, 'rabbit', 300 + rng() * 400, 200 + rng() * 300));
  }
  state.creatures.push(spawnCreature(state, 'boar', WORLD.width / 2 + 420, WORLD.height / 2 - 260));
}

/** A creature of the named kind at (x, y), with its own wander habits. */
export function spawnCreature(state, kind, x, y) {
  const spec = CREATURES[kind];
  return {
    kind,
    x,
    y,
    hp: spec.hp,
    maxHp: spec.hp,
    face: Math.random() * Math.PI * 2,
    speed: spec.speed * (0.9 + Math.random() * 0.2),
    state: kind === 'rabbit' ? 'graze' : 'wander',
    stateT: 1 + Math.random() * 3,
    tx: x,
    ty: y,
    hitFlash: 0,
    hop: Math.random() * Math.PI * 2,
    attackT: 0,
    dead: false,
  };
}

/** Day, dusk or night, from the fraction through the day. */
export function phaseOf(dayT) {
  if (dayT < PHASE.dayEnd) return 'day';
  if (dayT < PHASE.duskEnd) return 'dusk';
  if (dayT < PHASE.nightEnd) return 'night';
  return 'dawn';
}

/** How dark the world is, 0 in bright daylight, 1 in deep night. */
export function darknessOf(dayT) {
  const p = phaseOf(dayT);
  if (p === 'day') return 0;
  if (p === 'dusk') return 0.45 * ((dayT - PHASE.dayEnd) / (PHASE.duskEnd - PHASE.dayEnd));
  if (p === 'night') return 0.45 + 0.55 * Math.min(1, (dayT - PHASE.duskEnd) / 0.06);
  return 1 - ((dayT - PHASE.nightEnd) / (1 - PHASE.nightEnd)) * 0.9;
}

/** The nearest gatherable node within reach of the player, if any. */
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = 78;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** The nearest structure of a kind within `range` of the player. */
export function nearestStructure(state, id, range) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const s of state.structures) {
    if (s.id !== id) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** True when the player can afford a recipe's cost. */
export function canAfford(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((state.player.inv[item] ?? 0) < n) return false;
  }
  return true;
}

/** Pay a recipe's cost out of the pack. */
function payCost(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) state.player.inv[item] -= n;
}

/** Mark an objective done and add its score the first time it happens. */
export function completeObjective(state, id) {
  if (state.objectives.has(id)) return;
  state.objectives.add(id);
  state.score += 40;
}

/** A floating "+2 Wood" style label above the world. */
function floatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.4 });
}

/** A burst of small chips/leaves/sparks. */
function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
  }
}

/** Chop / pick / mine the nearest node: one hit, its yield when it breaks. */
export function gather(state) {
  const node = nearestNode(state);
  if (!node) return false;
  const p = state.player;
  p.face = Math.atan2(node.y - p.y, node.x - p.x);
  p.swing = PLAYER.swingTime;
  p.swingHit = false;
  node.shake = 0.25;
  node.hits -= 1;
  burst(state, node.x, node.y - 20, node.kind === KIND_TREE ? '#9c6b3f' : node.kind === KIND_ROCK ? '#9aa0a8' : '#c23b4e', 6);
  if (node.hits > 0) return true;
  const spec = GATHER[node.kind];
  for (const [item, n] of Object.entries(spec.yield)) {
    p.inv[item] += n;
    state.gathered += n;
    state.score += 2;
    floatText(state, node.x, node.y - 46, `+${n} ${spec.name}`, '#f2c14e');
  }
  if (node.kind === KIND_TREE) {
    state.structures.push({ id: 'stump', x: node.x, y: node.y, size: node.size });
  }
  if (p.inv.wood >= 10) completeObjective(state, 'wood');
  return true;
}

/** Try to build the recipe with this key; returns a message for the HUD. */
export function build(state, key) {
  const recipe = RECIPES.find((r) => r.key === key);
  if (!recipe) return null;
  const p = state.player;
  if (recipe.id === 'cook') return cook(state);
  if (recipe.id === 'spear') {
    if (p.hasSpear) return 'Spear already crafted';
    if (!canAfford(state, recipe)) return 'Need 3 wood, 2 fibre';
    payCost(state, recipe);
    p.hasSpear = true;
    completeObjective(state, 'spear');
    state.score += 25;
    floatText(state, p.x, p.y - 52, 'Spear crafted!', '#f2c14e');
    return 'Spear crafted — longer reach, harder hits';
  }
  if (!canAfford(state, recipe)) {
    const need = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(', ');
    return `Need ${need}`;
  }
  payCost(state, recipe);
  const a = p.face;
  const d = 74;
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(a) * d));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(a) * d));
  state.structures.push({ id: recipe.id, x, y, lit: recipe.id === 'campfire' || recipe.id === 'torch', born: state.time });
  state.built.add(recipe.id);
  state.score += 30;
  if (recipe.id === 'campfire') completeObjective(state, 'fire');
  if (recipe.id === 'shelter') completeObjective(state, 'shelter');
  floatText(state, x, y - 40, `${recipe.name} built!`, '#f2c14e');
  return `${recipe.name} built`;
}

/** Cook raw meat into a roast at a lit campfire. */
export function cook(state) {
  const p = state.player;
  const fire = nearestStructure(state, 'campfire', 130);
  if (!fire) return 'Cook at a campfire — build one first [1]';
  if (p.inv.meat < 1) return 'No raw meat — hunt a rabbit or boar';
  p.inv.meat -= 1;
  p.inv.roast += 1;
  state.score += 15;
  completeObjective(state, 'roast');
  floatText(state, fire.x, fire.y - 44, '+1 Roast', '#f2c14e');
  burst(state, fire.x, fire.y - 10, '#f08c1e', 8);
  return 'Roast cooked — eat with F';
}

/** Eat the best food in the pack. */
export function eat(state) {
  const p = state.player;
  if (p.inv.roast > 0) {
    p.inv.roast -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 35);
    p.health = Math.min(PLAYER.maxHealth, p.health + 10);
    floatText(state, p.x, p.y - 52, '+35 food  +10 health', '#7ec850');
    return 'Ate a roast';
  }
  if (p.inv.berries > 0) {
    p.inv.berries -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 9);
    floatText(state, p.x, p.y - 52, '+9 food', '#7ec850');
    return 'Ate berries';
  }
  if (p.inv.mushroom > 0) {
    p.inv.mushroom -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 6);
    floatText(state, p.x, p.y - 52, '+6 food', '#7ec850');
    return 'Ate a mushroom';
  }
  return 'Nothing to eat — gather berries';
}

/** Drink at the pond when standing at its edge. */
export function drink(state) {
  const p = state.player;
  const pond = state.pond;
  const dx = (p.x - pond.x) / (pond.rx + 40);
  const dy = (p.y - pond.y) / (pond.ry + 40);
  if (dx * dx + dy * dy > 1) return 'No water here — find the pond';
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 4);
  p.stamina = PLAYER.maxStamina;
  floatText(state, p.x, p.y - 52, 'Drank — refreshed', '#6fc3e8');
  return 'Drank from the pond';
}

/** Show a short toast at the top of the screen. */
export function toast(state, text) {
  state.toast = text;
  state.toastUntil = state.time + 4;
}

/** One fixed step of the world: clock, hunger, creatures, particles. */
export function stepWorld(state, dt, input) {
  const p = state.player;
  if (state.over) return EVENT_OVER;
  state.time += dt;
  state.dayT += dt / DAY_LENGTH;
  if (state.dayT >= 1) {
    state.dayT -= 1;
    state.day += 1;
    state.nightSpawned = 0;
    if (state.day === 3) completeObjective(state, 'day3');
    if (state.day === 2 && state.bloodMoon === false && state.rng() < 0.35) {
      state.bloodMoon = true;
      toast(state, 'Blood moon tonight — the wolves will be many');
    }
  }
  const phase = phaseOf(state.dayT);

  // Night falls: wolves slip out of the treeline.
  if (phase === 'night' || phase === 'dusk') {
    const want = state.bloodMoon ? 5 : 2 + Math.min(2, state.day - 1);
    if (state.nightSpawned < want && state.rng() < dt * 0.25) {
      const a = state.rng() * Math.PI * 2;
      const x = Math.max(80, Math.min(WORLD.width - 80, p.x + Math.cos(a) * 700));
      const y = Math.max(80, Math.min(WORLD.height - 80, p.y + Math.sin(a) * 700));
      state.creatures.push(spawnCreature(state, 'wolf', x, y));
      state.nightSpawned += 1;
    }
  }
  if (phase === 'night' && !state.objectives.has('night') && state.dayT > PHASE.duskEnd + 0.02) {
    // Surviving the night is counted when dawn breaks (below).
  }
  if (phase === 'dawn' && state.day > 1) completeObjective(state, 'night');

  // Movement.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
  }
  const sprinting = input.sprint && p.stamina > 1 && len > 0;
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(PLAYER.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  p.x = Math.max(30, Math.min(WORLD.width - 30, p.x + mx * speed * dt));
  p.y = Math.max(30, Math.min(WORLD.height - 30, p.y + my * speed * dt));
  p.moving = len > 0;
  if (p.moving) {
    p.face = Math.atan2(my, mx);
    p.walkPhase += dt * 11;
  }

  // Hunger drains; an empty belly eats health.
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) p.health -= 2.2 * dt;

  // Near a lit fire: warm, and a shelter nearby heals through the night.
  p.nearFire = nearestStructure(state, 'campfire', 170) !== null;
  p.sheltered = nearestStructure(state, 'shelter', 200) !== null;
  if (p.nearFire && phase !== 'day') p.health = Math.min(PLAYER.maxHealth, p.health + 1.5 * dt);
  if (p.sheltered && (phase === 'night' || phase === 'dusk')) p.health = Math.min(PLAYER.maxHealth, p.health + 2.5 * dt);

  if (p.swing > 0) p.swing -= dt;
  if (p.hurt > 0) p.hurt -= dt;

  // Particles and floating texts age out.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const node of state.nodes) if (node.shake > 0) node.shake -= dt;

  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

/** Count how many objectives the player has ticked off. */
export function objectivesDone(state) {
  return OBJECTIVES.filter((o) => state.objectives.has(o.id)).length;
}
