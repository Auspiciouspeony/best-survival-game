// The game's rules and state, with no drawing and no browser in it: the player, the world
// of gatherable resources, the day/night cycle, crafting, wolves, hunger and health.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.

import {
  COLD_DPS, COUNTS, DAY_LENGTH, DUSK_START, FIRE_REGEN, FOOD, HUNGER_DRAIN_SECONDS,
  NIGHT_START, PLAYER, RECIPES, RESOURCE, STARVE_DPS, STEP, VIEW, WOLF, WORLD,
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

const ITEM_KEYS = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'meat', 'meal'];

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
    over: false,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      facing: 0, swingT: 0, invulnerable: 0, moving: false, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, mushroom: 0, meat: 0, meal: 0 },
    trees: [], rocks: [], bushes: [], mushrooms: [], grassTufts: [],
    blades: [], flowers: [], pond: null,
    fires: [], walls: [], torches: [],
    wolves: [], particles: [], floats: [],
    toasts: [],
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
    state.over = false;
    state.player.x = WORLD.width / 2;
    state.player.y = WORLD.height / 2;
    state.player.hp = PLAYER.maxHp;
    state.player.hunger = PLAYER.maxHunger;
    state.player.facing = 0;
    state.player.swingT = 0;
    state.player.invulnerable = 0;
    state.player.moving = false;
    state.player.walkPhase = 0;
    for (const k of ITEM_KEYS) state.inv[k] = 0;
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    state.mushrooms = [];
    state.grassTufts = [];
    state.blades = [];
    state.flowers = [];
    state.fires = [];
    state.walls = [];
    state.torches = [];
    state.wolves = [];
    state.particles = [];
    state.floats = [];
    state.toasts = [];
    state.nightSpawned = false;
    state.respawnTimer = 30;
    state.crackleTimer = 0;

    state.pond = { x: WORLD.width * 0.24, y: WORLD.height * 0.3, rx: 220, ry: 130 };
    scatter(COUNTS.trees, 90, (x, y) => state.trees.push({ x, y, hits: RESOURCE.tree.hits, sway: random() * Math.PI * 2, size: 0.85 + random() * 0.4 }));
    scatter(COUNTS.rocks, 110, (x, y) => state.rocks.push({ x, y, hits: RESOURCE.rock.hits, size: 0.8 + random() * 0.5, rot: random() * Math.PI }));
    scatter(COUNTS.bushes, 100, (x, y) => state.bushes.push({ x, y, hits: 1, regrow: 0, size: 0.9 + random() * 0.3 }));
    scatter(COUNTS.mushrooms, 110, (x, y) => state.mushrooms.push({ x, y, hits: 1, size: 0.9 + random() * 0.4 }));
    scatter(COUNTS.grassTufts, 100, (x, y) => state.grassTufts.push({ x, y, hits: 1, size: 0.9 + random() * 0.4 }));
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
    addFloat(x, y - 24, `+${n} ${label}`, '#ffe9a8');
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

  function hasCost(cost) {
    return Object.entries(cost).every(([k, v]) => state.inv[k] >= v);
  }

  function payCost(cost) {
    for (const [k, v] of Object.entries(cost)) state.inv[k] -= v;
  }

  function tryCraft(kind, px, py) {
    const recipe = RECIPES[kind];
    if (!recipe || !hasCost(recipe.cost)) return 0;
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
    }
    burst(px, py - 10, '#ffd23f', 10);
    return EVENT_CRAFT;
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
      toast('Cooked a hearty stew');
      return EVENT_COOK;
    }
    if (state.inv.mushroom >= 2) {
      state.inv.mushroom -= 2;
      state.inv.meal += 1;
      toast('Roasted mushrooms — a meal');
      return EVENT_COOK;
    }
    toast('Need meat+berry, or 2 mushrooms');
    return 0;
  }

  function tryEat() {
    const p = state.player;
    const order = ['meal', 'berry', 'mushroom'];
    for (const item of order) {
      if (state.inv[item] <= 0) continue;
      state.inv[item] -= 1;
      const f = FOOD[item === 'meal' ? 'stew' : item];
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + f.hunger);
      p.hp = Math.min(PLAYER.maxHp, Math.max(0, p.hp + f.hp));
      addFloat(p.x, p.y - 30, item === 'meal' ? 'Yum! +60' : item === 'berry' ? '+22 food' : '+14 food', '#9be37a');
      return EVENT_EAT;
    }
    toast('Nothing to eat — gather berries');
    return 0;
  }

  function spawnWolf() {
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const d = 520 + random() * 260;
    const speed = WOLF.speed + WOLF.speedPerNight * (state.day - 1);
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
    let events = 0;
    // Wolves first: the threat is the priority.
    let wolf = null;
    let wolfD = PLAYER.reach + WOLF.radius;
    for (const w of state.wolves) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < wolfD) { wolfD = d; wolf = w; }
    }
    if (wolf) {
      wolf.hp -= WOLF.axeDamage;
      burst(wolf.x, wolf.y, '#c94f4b', 10);
      addFloat(wolf.x, wolf.y - 22, `-${WOLF.axeDamage}`, '#ff8a7a');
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
    const found = nearestResource(p.x, p.y, PLAYER.reach);
    if (found) {
      // Face what we hit.
      p.facing = Math.atan2(found.r.y - p.y, found.r.x - p.x);
      events |= harvest(found);
    }
    return events;
  }

  function collideCircle(x, y, r) {
    // Trees, rocks, walls and the pond edge push the player out.
    const solids = [];
    for (const t of state.trees) solids.push({ x: t.x, y: t.y, r: 14 });
    for (const t of state.rocks) solids.push({ x: t.x, y: t.y, r: 20 });
    for (const w of state.walls) solids.push({ x: w.x, y: w.y, r: 26 });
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
    if (isNight() && prevClock < NIGHT_START) events |= EVENT_NIGHT;

    // Movement.
    const mx = input.mx ?? 0;
    const my = input.my ?? 0;
    p.moving = mx !== 0 || my !== 0;
    if (p.moving) {
      const nx = p.x + mx * PLAYER.speed * dt;
      const ny = p.y + my * PLAYER.speed * dt;
      const fixed = collideCircle(nx, ny, PLAYER.radius);
      p.x = fixed.x;
      p.y = fixed.y;
      p.facing = Math.atan2(my, mx);
      p.walkPhase += dt * 11;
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
    if (input.craft) events |= tryCraft(input.craft, p.x, p.y);
    if (input.cook) events |= tryCook();

    // Hunger and health.
    p.hunger = Math.max(0, p.hunger - (PLAYER.maxHunger / HUNGER_DRAIN_SECONDS) * dt);
    if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
    if (isNight() && !nearFire(p.x, p.y, 210)) p.hp -= COLD_DPS * dt;
    else if (nearFire(p.x, p.y, 210) && p.hunger > 25 && p.hp < PLAYER.maxHp) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + FIRE_REGEN * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
      return events;
    }

    // Night wolves.
    if (isNight()) {
      const target = Math.min(1 + state.day, 4);
      if (!state.nightSpawned) {
        state.nightSpawned = true;
        for (let i = 0; i < Math.min(2, target); i += 1) events |= spawnWolf();
      }
      if (state.wolves.length < target && random() < dt * 0.08) events |= spawnWolf();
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

    state.score = (state.day - 1) * 100 + state.gathered * 2 + state.wolvesSlain * 25;
    return events;
  }

  reset();
  return {
    state, reset, step, isNight, isDusk, darkness, phaseName, nearFire,
    // Exposed for the screenshot scenes and the playtest driver.
    _nearestResource: nearestResource,
    _give: give,
  };
}
