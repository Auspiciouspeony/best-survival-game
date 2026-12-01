// The game's rules and state, with no drawing and no browser in it: the player, the world
// of gatherable resources, the day/night cycle, crafting, wolves, boars, hunger and health,
// plus rain weather and blood-moon nights.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.

import {
  BOAR, COLD_DPS, COUNTS, DAY_LENGTH, DUSK_START, FIRE_REGEN, FOOD, HUNGER_DRAIN_SECONDS,
  NIGHT_START, OBJECTIVES, PLAYER, RABBIT, RECIPES, RESOURCE, SPEAR, STARVE_DPS,
  STAMINA_DRAIN, STAMINA_REGEN, STEP, THIRST_DPS, THIRST_DRAIN_SECONDS, VIEW, WEATHER, WOLF, WORLD,
} from './config.js';

export const EVENT_PICKUP = 1;
export const EVENT_CHOP = 2;
export const EVENT_HURT = 4;
export const EVENT_OVER = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_CRAFT = 32;
export const EVENT_EAT = 64;
export const EVENT_DAWN = 128;
export const EVENT_NIGHT = 256;
export const EVENT_COOK = 512;
export const EVENT_GROWL = 1024;
export const EVENT_DRINK = 2048;
export const EVENT_BOAR_DIE = 4096;
export const EVENT_RAIN = 8192;

const ITEM_KEYS = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'meat', 'meal', 'roast'];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    clock: 20, // seconds into day 1: morning light, world already awake
    day: 1,
    score: 0,
    gathered: 0,
    wolvesSlain: 0,
    rabbitsSlain: 0,
    boarsSlain: 0,
    objectivesDone: 0,
    over: false,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      thirst: PLAYER.maxThirst, stamina: PLAYER.maxStamina,
      hasSpear: false, sprinting: false,
      facing: 0, swingT: 0, invulnerable: 0, moving: false, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, mushroom: 0, meat: 0, meal: 0, roast: 0 },
    stats: { wood: 0, stone: 0, meals: 0, roasts: 0 },
    objectives: OBJECTIVES.map((o) => ({ ...o, done: false })),
    trees: [], rocks: [], bushes: [], mushrooms: [], grassTufts: [], rabbits: [], boars: [],
    blades: [], flowers: [], pond: null,
    fires: [], walls: [], torches: [], shelters: [],
    wolves: [], particles: [], floats: [],
    toasts: [],
    weather: { raining: false, timer: WEATHER.firstRainMin },
    bloodMoon: false,
    nightSpawned: false,
    respawnTimer: 30,
    crackleTimer: 0,
  };

  function scatter(count, minDist, place) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = 120 + random() * (WORLD.width - 240);
      const y = 120 + random() * (WORLD.height - 240);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 220) continue;
      if (placed.some((p) => dist(x, y, p.x, p.y) < minDist)) continue;
      placed.push({ x, y });
      place(x, y);
    }
    return placed;
  }

  function reset() {
    state.clock = 20;
    state.day = 1;
    state.score = 0;
    state.gathered = 0;
    state.wolvesSlain = 0;
    state.rabbitsSlain = 0;
    state.boarsSlain = 0;
    state.objectivesDone = 0;
    state.over = false;
    state.player.x = WORLD.width / 2;
    state.player.y = WORLD.height / 2;
    state.player.hp = PLAYER.maxHp;
    state.player.hunger = PLAYER.maxHunger;
    state.player.thirst = PLAYER.maxThirst;
    state.player.stamina = PLAYER.maxStamina;
    state.player.hasSpear = false;
    state.player.sprinting = false;
    state.player.facing = 0;
    state.player.swingT = 0;
    state.player.invulnerable = 0;
    state.player.moving = false;
    state.player.walkPhase = 0;
    for (const k of ITEM_KEYS) state.inv[k] = 0;
    state.stats.wood = 0;
    state.stats.stone = 0;
    state.stats.meals = 0;
    state.stats.roasts = 0;
    state.objectives = OBJECTIVES.map((o) => ({ ...o, done: false }));
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    state.mushrooms = [];
    state.grassTufts = [];
    state.rabbits = [];
    state.boars = [];
    state.blades = [];
    state.flowers = [];
    state.fires = [];
    state.walls = [];
    state.torches = [];
    state.shelters = [];
    state.wolves = [];
    state.particles = [];
    state.floats = [];
    state.toasts = [];
    state.weather = { raining: false, timer: WEATHER.firstRainMin + random() * 40 };
    state.bloodMoon = false;
    state.nightSpawned = false;
    state.respawnTimer = 30;
    state.crackleTimer = 0;

    state.pond = { x: WORLD.width * 0.24, y: WORLD.height * 0.3, rx: 220, ry: 130 };
    scatter(COUNTS.trees, 90, (x, y) => state.trees.push({ x, y, hits: RESOURCE.tree.hits, sway: random() * Math.PI * 2, size: 0.85 + random() * 0.4 }));
    scatter(COUNTS.rocks, 110, (x, y) => state.rocks.push({ x, y, hits: RESOURCE.rock.hits, size: 0.8 + random() * 0.5, rot: random() * Math.PI }));
    scatter(COUNTS.bushes, 100, (x, y) => state.bushes.push({ x, y, hits: 1, regrow: 0, size: 0.9 + random() * 0.3 }));
    scatter(COUNTS.mushrooms, 110, (x, y) => state.mushrooms.push({ x, y, hits: 1, size: 0.9 + random() * 0.4 }));
    scatter(COUNTS.grassTufts, 100, (x, y) => state.grassTufts.push({ x, y, hits: 1, size: 0.9 + random() * 0.4 }));
    scatter(COUNTS.rabbits, 260, (x, y) => state.rabbits.push({ x, y, hp: RABBIT.hp, dir: random() * Math.PI * 2, dirT: 1 + random() * 3, hop: random() * Math.PI * 2 }));
    scatter(COUNTS.boars, 300, (x, y) => state.boars.push({ x, y, hp: BOAR.hp, dir: random() * Math.PI * 2, dirT: 1 + random() * 3, biteT: 0, phase: random() * Math.PI * 2 }));
    for (let i = 0; i < COUNTS.grassBlades; i += 1) {
      state.blades.push({ x: 40 + random() * (WORLD.width - 80), y: 40 + random() * (WORLD.height - 80), s: 0.6 + random() * 0.9 });
    }
    for (let i = 0; i < COUNTS.flowers; i += 1) {
      state.flowers.push({ x: 40 + random() * (WORLD.width - 80), y: 40 + random() * (WORLD.height - 80), c: random() });
    }
  }

  function isNight() {
    return state.clock >= NIGHT_START;
  }

  /** Every third night the moon runs red and the pack hunts in force. */
  function isBloodMoon() {
    return isNight() && state.day % 3 === 0;
  }

  function isDusk() {
    return state.clock >= DUSK_START && state.clock < NIGHT_START;
  }

  /** 0 in full daylight, 1 in deep night. */
  function darkness() {
    if (state.clock < DUSK_START) return 0;
    if (state.clock < NIGHT_START) return (state.clock - DUSK_START) / (NIGHT_START - DUSK_START) * 0.85;
    return 0.85;
  }

  function phaseName() {
    if (isNight()) return 'Night';
    if (isDusk()) return 'Dusk';
    if (state.clock < 15) return 'Dawn';
    return 'Day';
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color ?? '#fff', life: 1.1 });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * Math.PI * 2;
      const sp = 40 + random() * 120;
      state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.5 + random() * 0.4, color });
    }
  }

  function toast(text) {
    state.toasts.push({ text, life: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function give(item, n, x, y, label) {
    state.inv[item] += n;
    state.gathered += n;
    if (item === 'wood') state.stats.wood += n;
    if (item === 'stone') state.stats.stone += n;
    addFloat(x, y - 24, `+${n} ${label}`, '#ffe9a8');
  }

  /** True when (x, y) is at the pond's edge: close enough to drink. */
  function nearPond(x, y) {
    const pond = state.pond;
    const ex = (x - pond.x) / (pond.rx + 55);
    const ey = (y - pond.y) / (pond.ry + 55);
    return ex * ex + ey * ey < 1;
  }

  function checkObjectives() {
    const holds = {
      wood: state.stats.wood >= 10,
      fire: state.fires.length >= 1,
      spear: state.player.hasSpear,
      shelter: state.shelters.length >= 1,
      meal: state.stats.meals >= 1,
      roast: state.stats.roasts >= 1,
      wolf: state.wolvesSlain >= 1,
      rabbit: state.rabbitsSlain >= 1,
      boar: state.boarsSlain >= 1,
      night: state.day >= 2,
      blood: state.day >= 4,
      day3: state.day >= 3,
      day5: state.day >= 5,
    };
    for (const o of state.objectives) {
      if (!o.done && holds[o.id]) {
        o.done = true;
        state.objectivesDone += 1;
        state.score += o.bonus;
        toast(`Objective done: ${o.text}  +${o.bonus}`);
        burst(state.player.x, state.player.y - 10, '#ffd23f', 12);
      }
    }
  }

  function nearestResource(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    const consider = (list, kind) => {
      for (const r of list) {
        if (r.hits <= 0) continue;
        const d = dist(x, y, r.x, r.y);
        if (d < bestD) { bestD = d; best = { kind, r }; }
      }
    };
    consider(state.trees, 'tree');
    consider(state.rocks, 'rock');
    consider(state.bushes, 'bush');
    consider(state.mushrooms, 'mushroom');
    consider(state.grassTufts, 'grass');
    return best;
  }

  function harvest(found) {
    const { kind, r } = found;
    const spec = RESOURCE[kind];
    r.hits -= 1;
    burst(r.x, r.y - 10, kind === 'tree' ? '#3a7040' : kind === 'rock' ? '#9a9aa2' : kind === 'bush' ? '#d94f5c' : kind === 'mushroom' ? '#c65a3d' : '#c9b458', 8);
    if (r.hits > 0) return EVENT_CHOP;
    const out = kind === 'tree' ? 'wood' : kind === 'rock' ? 'stone' : kind === 'bush' ? 'berry' : kind === 'mushroom' ? 'mushroom' : 'fiber';
    const n = spec.yield[out];
    give(out, n, r.x, r.y, out === 'wood' ? 'wood' : out === 'stone' ? 'stone' : out === 'berry' ? 'berries' : out === 'mushroom' ? 'mushroom' : 'fibre');
    if (kind === 'bush') r.regrow = spec.regrow;
    else if (kind === 'tree') state.trees.splice(state.trees.indexOf(r), 1);
    else if (kind === 'rock') state.rocks.splice(state.rocks.indexOf(r), 1);
    else if (kind === 'mushroom') state.mushrooms.splice(state.mushrooms.indexOf(r), 1);
    else if (kind === 'grass') state.grassTufts.splice(state.grassTufts.indexOf(r), 1);
    return EVENT_PICKUP;
  }

  function nearFire(x, y, range) {
    for (const f of state.fires) if (dist(x, y, f.x, f.y) < range) return true;
    for (const t of state.torches) if (dist(x, y, t.x, t.y) < range * 0.7) return true;
    return false;
  }

  /** True when (x, y) is close enough to a shelter to be out of the wind. */
  function nearShelter(x, y, range) {
    for (const s of state.shelters) if (dist(x, y, s.x, s.y) < range) return true;
    return false;
  }

  function hasCost(cost) {
    return Object.entries(cost).every(([k, v]) => state.inv[k] >= v);
  }

  function payCost(cost) {
    for (const [k, v] of Object.entries(cost)) state.inv[k] -= v;
  }

  function tryCraft(kind, px, py) {
    const recipe = RECIPES[kind];
    if (!recipe || !hasCost(recipe.cost)) return 0;
    if (kind === 'spear' && state.player.hasSpear) {
      toast('You already carry a spear');
      return 0;
    }
    payCost(recipe.cost);
    if (kind === 'campfire') {
      state.fires.push({ x: px + Math.cos(state.player.facing) * 46, y: py + Math.sin(state.player.facing) * 46, t: 0 });
      toast('Campfire built — warmth and light');
    } else if (kind === 'wall') {
      const x = px + Math.cos(state.player.facing) * 52;
      const y = py + Math.sin(state.player.facing) * 52;
      state.walls.push({ x, y });
      toast('Log wall raised');
    } else if (kind === 'torch') {
      state.torches.push({ x: px + Math.cos(state.player.facing) * 40, y: py + Math.sin(state.player.facing) * 40, t: 0 });
      toast('Torch planted');
    } else if (kind === 'spear') {
      state.player.hasSpear = true;
      toast('Spear crafted — longer reach, harder hits');
    } else if (kind === 'shelter') {
      const x = px + Math.cos(state.player.facing) * 56;
      const y = py + Math.sin(state.player.facing) * 56;
      state.shelters.push({ x, y });
      toast('Shelter built — warmth and rest');
    }
    burst(px, py - 10, '#ffd23f', 10);
    return EVENT_CRAFT;
  }

  function tryDrink() {
    const p = state.player;
    if (!nearPond(p.x, p.y)) {
      toast('Drink at the pond (Q)');
      return 0;
    }
    if (p.thirst >= PLAYER.maxThirst) {
      toast('Not thirsty yet');
      return 0;
    }
    p.thirst = Math.min(PLAYER.maxThirst, p.thirst + 45);
    addFloat(p.x, p.y - 30, 'Glug! +45 water', '#8ecae6');
    return EVENT_DRINK;
  }

  function tryCook() {
    const p = state.player;
    if (!nearFire(p.x, p.y, 170)) {
      toast('Cook at a campfire');
      return 0;
    }
    if (state.inv.meat >= 1 && state.inv.berry >= 1) {
      state.inv.meat -= 1;
      state.inv.berry -= 1;
      state.inv.meal += 1;
      state.stats.meals += 1;
      toast('Cooked a hearty stew');
      return EVENT_COOK;
    }
    if (state.inv.mushroom >= 2) {
      state.inv.mushroom -= 2;
      state.inv.meal += 1;
      state.stats.meals += 1;
      toast('Roasted mushrooms — a meal');
      return EVENT_COOK;
    }
    if (state.inv.meat >= 1) {
      state.inv.meat -= 1;
      state.inv.roast += 1;
      state.stats.roasts += 1;
      toast('Roasted meat over the fire');
      return EVENT_COOK;
    }
    toast('Need meat+berry, or 2 mushrooms, or meat');
    return 0;
  }

  function tryEat() {
    const p = state.player;
    const order = ['meal', 'roast', 'berry', 'mushroom'];
    for (const item of order) {
      if (state.inv[item] <= 0) continue;
      state.inv[item] -= 1;
      const f = FOOD[item === 'meal' ? 'stew' : item];
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + f.hunger);
      p.thirst = Math.min(PLAYER.maxThirst, p.thirst + (f.thirst ?? 0));
      p.hp = Math.min(PLAYER.maxHp, Math.max(0, p.hp + f.hp));
      addFloat(p.x, p.y - 30, item === 'meal' ? 'Yum! +60' : item === 'roast' ? 'Roast! +35' : item === 'berry' ? '+22 food' : '+14 food', '#9be37a');
      return EVENT_EAT;
    }
    toast('Nothing to eat — gather berries');
    return 0;
  }

  function spawnWolf() {
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const d = 520 + random() * 260;
    // Blood-moon nights: the pack is faster and hunts in force.
    const speed = (WOLF.speed + WOLF.speedPerNight * (state.day - 1)) * (isBloodMoon() ? 1.15 : 1);
    state.wolves.push({
      x: Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * d)),
      y: Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * d)),
      hp: WOLF.hp, speed, biteT: 0, phase: random() * Math.PI * 2, growled: false,
    });
    return EVENT_GROWL;
  }

  function swingAxe() {
    const p = state.player;
    p.swingT = PLAYER.swingTime;
    const reach = p.hasSpear ? SPEAR.reach : PLAYER.reach;
    const damage = p.hasSpear ? SPEAR.damage : WOLF.axeDamage;
    let events = 0;
    // Wolves first: the threat is the priority.
    let wolf = null;
    let wolfD = reach + WOLF.radius;
    for (const w of state.wolves) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < wolfD) { wolfD = d; wolf = w; }
    }
    if (wolf) {
      wolf.hp -= damage;
      burst(wolf.x, wolf.y, '#c94f4b', 10);
      addFloat(wolf.x, wolf.y - 22, `-${damage}`, '#ff8a7a');
      if (wolf.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(wolf), 1);
        state.wolvesSlain += 1;
        state.score += 25;
        give('meat', 2, wolf.x, wolf.y, 'meat');
        events |= EVENT_WOLF_DIE;
      } else {
        events |= EVENT_CHOP;
      }
      return events;
    }
    // Boars next: daytime game — tough, and they charge when you come close.
    let boar = null;
    let boarD = reach + BOAR.radius;
    for (const b of state.boars) {
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < boarD) { boarD = d; boar = b; }
    }
    if (boar) {
      boar.hp -= damage;
      burst(boar.x, boar.y, '#8a5a3c', 10);
      addFloat(boar.x, boar.y - 22, `-${damage}`, '#ff8a7a');
      if (boar.hp <= 0) {
        state.boars.splice(state.boars.indexOf(boar), 1);
        state.boarsSlain += 1;
        state.score += BOAR.score;
        give('meat', BOAR.meat, boar.x, boar.y, 'meat');
        events |= EVENT_BOAR_DIE;
      } else {
        events |= EVENT_CHOP;
      }
      return events;
    }
    // Rabbits next: daytime prey, one hit with axe or spear.
    let rabbit = null;
    let rabbitD = reach + RABBIT.radius;
    for (const r of state.rabbits) {
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < rabbitD) { rabbitD = d; rabbit = r; }
    }
    if (rabbit) {
      rabbit.hp -= damage;
      burst(rabbit.x, rabbit.y, '#b08968', 8);
      if (rabbit.hp <= 0) {
        state.rabbits.splice(state.rabbits.indexOf(rabbit), 1);
        state.rabbitsSlain += 1;
        state.score += 10;
        give('meat', 1, rabbit.x, rabbit.y, 'meat');
        events |= EVENT_PICKUP;
      } else {
        events |= EVENT_CHOP;
      }
      return events;
    }
    const found = nearestResource(p.x, p.y, reach);
    if (found) {
      // Face what we hit.
      p.facing = Math.atan2(found.r.y - p.y, found.r.x - p.x);
      events |= harvest(found);
    }
    return events;
  }

  function collideCircle(x, y, r) {
    // Trees, rocks, walls, shelters and the pond edge push the player out.
    const solids = [];
    for (const t of state.trees) solids.push({ x: t.x, y: t.y, r: 14 });
    for (const t of state.rocks) solids.push({ x: t.x, y: t.y, r: 20 });
    for (const w of state.walls) solids.push({ x: w.x, y: w.y, r: 26 });
    for (const s of state.shelters) solids.push({ x: s.x, y: s.y, r: 30 });
    for (const s of solids) {
      const d = dist(x, y, s.x, s.y);
      const min = r + s.r;
      if (d < min && d > 0.01) {
        const push = (min - d) / d;
        x += (x - s.x) * push;
        y += (y - s.y) * push;
      }
    }
    // Pond: keep the player on dry land.
    const pond = state.pond;
    const ex = (x - pond.x) / pond.rx;
    const ey = (y - pond.y) / pond.ry;
    if (ex * ex + ey * ey < 1) {
      const a = Math.atan2(ey, ex);
      x = pond.x + Math.cos(a) * pond.rx * 1.02;
      y = pond.y + Math.sin(a) * pond.ry * 1.02;
    }
    return { x: Math.max(30, Math.min(WORLD.width - 30, x)), y: Math.max(30, Math.min(WORLD.height - 30, y)) };
  }

  /**
   * One fixed step. `input` is {mx, my, swing, eat, craft, cook, aimX, aimY}.
   * `audio` is an optional hook the caller uses for fire crackle timing.
   */
  function step(dt, input) {
    let events = 0;
    if (state.over) return events;
    const p = state.player;
    const prevClock = state.clock;

    state.clock += dt;
    if (state.clock >= DAY_LENGTH) {
      state.clock -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = false;
      events |= EVENT_DAWN;
    }
    if (isNight() && prevClock < NIGHT_START) {
      state.bloodMoon = isBloodMoon();
      if (state.bloodMoon) toast('Blood moon — the pack hunts in force');
      events |= EVENT_NIGHT;
    }

    // Weather: dry spells and rain spells alternate on a seeded schedule. Rain
    // quenches thirst and keeps the wolves back; a shelter keeps you dry.
    state.weather.timer -= dt;
    if (state.weather.timer <= 0) {
      state.weather.raining = !state.weather.raining;
      if (state.weather.raining) {
        state.weather.timer = WEATHER.rainMin + random() * (WEATHER.rainMax - WEATHER.rainMin);
        toast('Rain falls — drink it in');
        events |= EVENT_RAIN;
      } else {
        state.weather.timer = WEATHER.dryMin + random() * (WEATHER.dryMax - WEATHER.dryMin);
        toast('The rain passes');
      }
    }
    if (state.weather.raining) {
      p.thirst = Math.min(PLAYER.maxThirst, p.thirst + WEATHER.rainThirstPerSec * dt);
    }

    // Movement: sprinting (Shift) is faster while stamina lasts.
    const mx = input.mx ?? 0;
    const my = input.my ?? 0;
    p.moving = mx !== 0 || my !== 0;
    p.sprinting = p.moving && Boolean(input.sprint) && p.stamina > 0;
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    else p.stamina = Math.min(PLAYER.maxStamina, p.stamina + STAMINA_REGEN * dt);
    if (p.moving) {
      const speed = PLAYER.speed * (p.sprinting ? PLAYER.sprintMultiplier : 1);
      const nx = p.x + mx * speed * dt;
      const ny = p.y + my * speed * dt;
      const fixed = collideCircle(nx, ny, PLAYER.radius);
      p.x = fixed.x;
      p.y = fixed.y;
      p.facing = Math.atan2(my, mx);
      p.walkPhase += dt * (p.sprinting ? 15 : 11);
    }
    if (input.aimX !== undefined && input.aimY !== undefined) {
      // Face the mouse when the player aims with it.
      p.facing = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    }
    if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);

    // Actions.
    if (input.swing && p.swingT === 0) events |= swingAxe();
    if (input.eat) events |= tryEat();
    if (input.drink) events |= tryDrink();
    if (input.craft) events |= tryCraft(input.craft, p.x, p.y);
    if (input.cook) events |= tryCook();

    // Hunger, thirst and health.
    p.hunger = Math.max(0, p.hunger - (PLAYER.maxHunger / HUNGER_DRAIN_SECONDS) * dt);
    p.thirst = Math.max(0, p.thirst - (PLAYER.maxThirst / THIRST_DRAIN_SECONDS) * dt);
    if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
    if (p.thirst <= 0) p.hp -= THIRST_DPS * dt;
    const warm = nearFire(p.x, p.y, 210) || nearShelter(p.x, p.y, 130);
    if (isNight() && !warm) p.hp -= COLD_DPS * dt;
    else if (warm && p.hunger > 25 && p.hp < PLAYER.maxHp) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + (nearFire(p.x, p.y, 210) ? FIRE_REGEN : 2) * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
      return events;
    }

    // Night wolves. A blood moon brings a bigger, faster pack; rain keeps them back.
    if (isNight()) {
      const target = Math.min(1 + state.day + (state.bloodMoon ? 2 : 0), 6);
      if (!state.nightSpawned) {
        state.nightSpawned = true;
        for (let i = 0; i < Math.min(2, target); i += 1) events |= spawnWolf();
      }
      const spawnRate = 0.08 * (state.weather.raining ? WEATHER.rainWolfFactor : 1);
      if (state.wolves.length < target && random() < dt * spawnRate) events |= spawnWolf();
    }

    // Wolves chase and bite.
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      w.phase += dt * 6;
      const d = dist(w.x, w.y, p.x, p.y);
      if (d > 1) {
        const vx = (p.x - w.x) / d;
        const vy = (p.y - w.y) / d;
        // Walls block wolves: slide around them.
        let nx = w.x + vx * w.speed * dt;
        let ny = w.y + vy * w.speed * dt;
        for (const wall of state.walls) {
          const wd = dist(nx, ny, wall.x, wall.y);
          if (wd < 26 + WOLF.radius) {
            const a = Math.atan2(ny - wall.y, nx - wall.x);
            nx = wall.x + Math.cos(a) * (26 + WOLF.radius);
            ny = wall.y + Math.sin(a) * (26 + WOLF.radius);
          }
        }
        w.x = Math.max(30, Math.min(WORLD.width - 30, nx));
        w.y = Math.max(30, Math.min(WORLD.height - 30, ny));
      }
      if (!w.growled && d < 320) { w.growled = true; events |= EVENT_GROWL; }
      if (w.biteT > 0) w.biteT -= dt;
      if (d < PLAYER.radius + WOLF.radius + 6 && w.biteT <= 0 && p.invulnerable === 0) {
        w.biteT = WOLF.biteCooldown;
        p.hp = Math.max(0, p.hp - WOLF.biteDamage);
        p.invulnerable = PLAYER.invulnerable;
        burst(p.x, p.y, '#d94f4b', 12);
        addFloat(p.x, p.y - 30, `-${WOLF.biteDamage}`, '#ff6a5a');
        events |= EVENT_HURT;
        if (p.hp <= 0) {
          state.over = true;
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    // Boars: wander by day, charge when the player comes close; at night they
    // root about and leave you alone.
    for (let i = state.boars.length - 1; i >= 0; i -= 1) {
      const b = state.boars[i];
      b.phase += dt * 6;
      const d = dist(b.x, b.y, p.x, p.y);
      let speed = 0;
      let dir = b.dir;
      if (!isNight() && d < BOAR.aggroRadius) {
        dir = Math.atan2(p.y - b.y, p.x - b.x);
        speed = BOAR.speed;
      } else {
        b.dirT -= dt;
        if (b.dirT <= 0) {
          b.dirT = 1.5 + random() * 3;
          b.dir = random() * Math.PI * 2;
        }
        dir = b.dir;
        speed = BOAR.wanderSpeed;
      }
      const nx = Math.max(40, Math.min(WORLD.width - 40, b.x + Math.cos(dir) * speed * dt));
      const ny = Math.max(40, Math.min(WORLD.height - 40, b.y + Math.sin(dir) * speed * dt));
      const pond = state.pond;
      const ex = (nx - pond.x) / pond.rx;
      const ey = (ny - pond.y) / pond.ry;
      if (ex * ex + ey * ey >= 1) {
        b.x = nx;
        b.y = ny;
        b.dir = dir;
      } else {
        b.dir = dir + Math.PI / 2;
      }
      if (b.biteT > 0) b.biteT -= dt;
      if (d < PLAYER.radius + BOAR.radius + 6 && b.biteT <= 0 && p.invulnerable === 0) {
        b.biteT = BOAR.biteCooldown;
        p.hp = Math.max(0, p.hp - BOAR.biteDamage);
        p.invulnerable = PLAYER.invulnerable;
        burst(p.x, p.y, '#8a5a3c', 12);
        addFloat(p.x, p.y - 30, `-${BOAR.biteDamage}`, '#ff6a5a');
        events |= EVENT_HURT;
        if (p.hp <= 0) {
          state.over = true;
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    // Rabbits: wander by day, bolt when the player comes close.
    for (let i = state.rabbits.length - 1; i >= 0; i -= 1) {
      const r = state.rabbits[i];
      r.hop += dt * 8;
      const pd = dist(r.x, r.y, p.x, p.y);
      let speed = 0;
      let dir = r.dir;
      if (pd < RABBIT.fleeRadius) {
        dir = Math.atan2(r.y - p.y, r.x - p.x);
        speed = RABBIT.fleeSpeed;
      } else {
        r.dirT -= dt;
        if (r.dirT <= 0) {
          r.dirT = 1.5 + random() * 3;
          r.dir = random() * Math.PI * 2;
        }
        dir = r.dir;
        speed = RABBIT.wanderSpeed;
      }
      const nx = Math.max(40, Math.min(WORLD.width - 40, r.x + Math.cos(dir) * speed * dt));
      const ny = Math.max(40, Math.min(WORLD.height - 40, r.y + Math.sin(dir) * speed * dt));
      // Rabbits hop around the pond, never into it.
      const pond = state.pond;
      const ex = (nx - pond.x) / pond.rx;
      const ey = (ny - pond.y) / pond.ry;
      if (ex * ex + ey * ey >= 1) {
        r.x = nx;
        r.y = ny;
        r.dir = dir;
      } else {
        r.dir = dir + Math.PI / 2;
      }
    }

    // Bushes regrow; resources respawn so the world never runs dry.
    for (const b of state.bushes) {
      if (b.hits <= 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.hits = 1;
      }
    }
    state.respawnTimer -= dt;
    if (state.respawnTimer <= 0) {
      state.respawnTimer = 30;
      if (state.trees.length < COUNTS.trees) {
        state.trees.push({ x: 120 + random() * (WORLD.width - 240), y: 120 + random() * (WORLD.height - 240), hits: RESOURCE.tree.hits, sway: random() * Math.PI * 2, size: 0.9 + random() * 0.3 });
      }
      if (state.rocks.length < COUNTS.rocks) {
        state.rocks.push({ x: 120 + random() * (WORLD.width - 240), y: 120 + random() * (WORLD.height - 240), hits: RESOURCE.rock.hits, size: 0.9 + random() * 0.4, rot: random() * Math.PI });
      }
      if (state.rabbits.length < COUNTS.rabbits) {
        state.rabbits.push({ x: 120 + random() * (WORLD.width - 240), y: 120 + random() * (WORLD.height - 240), hp: RABBIT.hp, dir: random() * Math.PI * 2, dirT: 1 + random() * 3, hop: random() * Math.PI * 2 });
      }
      if (state.boars.length < COUNTS.boars) {
        state.boars.push({ x: 120 + random() * (WORLD.width - 240), y: 120 + random() * (WORLD.height - 240), hp: BOAR.hp, dir: random() * Math.PI * 2, dirT: 1 + random() * 3, biteT: 0, phase: random() * Math.PI * 2 });
      }
    }

    // Particles, floating text, toasts, fire flicker.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].life -= dt;
      if (state.toasts[i].life <= 0) state.toasts.splice(i, 1);
    }
    for (const f of state.fires) f.t += dt;
    for (const t of state.torches) t.t += dt;
    state.crackleTimer -= dt;

    state.score = (state.day - 1) * 100 + state.gathered * 2 + state.wolvesSlain * 25
      + state.rabbitsSlain * 10 + state.boarsSlain * BOAR.score + state.objectivesDone * 40;
    checkObjectives();
    return events;
  }

  reset();
  return {
    state, reset, step, isNight, isDusk, isBloodMoon, darkness, phaseName, nearFire, nearShelter,
    // Exposed for the screenshot scenes and the playtest driver.
    _nearestResource: nearestResource,
    _give: give,
  };
}
