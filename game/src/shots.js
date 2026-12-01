// The screenshot scenes behind ?shot=start|day|build|night. Each one plays the real rules
// forward from a fresh world with a simple autopilot (walk to the nearest resource it
// still needs, chop it, craft when the recipe is affordable, fight wolves that come
// close, eat when hungry), so the frame is what a short game really looks like and the
// same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DAY_SECONDS = 32;
const BUILD_SECONDS = 150;
const NIGHT_SECONDS_AFTER = 2.8;

function nearestIn(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const r of list) {
    if (r.hits <= 0) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function moveToward(input, p, tx, ty) {
  const d = Math.hypot(tx - p.x, ty - p.y);
  if (d < 1) return;
  input.mx = (tx - p.x) / d;
  input.my = (ty - p.y) / d;
}

function autopilotInput(world, want) {
  const s = world.state;
  const p = s.player;
  const input = { mx: 0, my: 0, swing: false, sprint: false, eat: false, drink: false, craft: null, cook: false };

  // Fight first: hold ground and swing when a wolf comes into reach; chase only one
  // that is already close, so the other cannot bite from behind.
  let wolf = null;
  let wolfD = 130;
  for (const w of s.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf) {
    if (wolfD > 70) moveToward(input, p, wolf.x, wolf.y);
    else input.swing = true;
    return input;
  }

  // Boars charge by day: meet one head-on and swing when it is in reach.
  let boar = null;
  let boarD = 130;
  for (const b of s.boars) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < boarD) { boarD = d; boar = b; }
  }
  if (boar) {
    if (boarD > 70) moveToward(input, p, boar.x, boar.y);
    else input.swing = true;
    return input;
  }

  // Drink when thirsty: walk to the pond and drink there. The pond is an ellipse,
  // so closeness is measured against its edge, not a circle around its centre.
  if (p.thirst < 55) {
    const pond = s.pond;
    const ex = (pond.x - p.x) / (pond.rx + 55);
    const ey = (pond.y - p.y) / (pond.ry + 55);
    if (ex * ex + ey * ey >= 1) {
      moveToward(input, p, pond.x, pond.y);
      const d = Math.hypot(pond.x - p.x, pond.y - p.y);
      if (d > 300 && p.stamina > 30) input.sprint = true;
    } else {
      input.drink = true;
    }
    return input;
  }

  // At night, stand by the fire (warmth, light, health).
  if (world.isNight() && s.fires.length > 0) {
    const f = s.fires[0];
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (d > 70) moveToward(input, p, f.x, f.y);
    return input;
  }

  // Craft in priority order, once each.
  if (want.fire && !want.fireDone && s.inv.wood >= 5 && s.inv.stone >= 3) {
    input.craft = 'campfire';
    want.fireDone = true;
    return input;
  }
  if (want.spear && !want.spearDone && !p.hasSpear && s.inv.wood >= 3 && s.inv.fiber >= 2) {
    input.craft = 'spear';
    want.spearDone = true;
    return input;
  }
  if (want.shelter && !want.shelterDone && s.inv.wood >= 8 && s.inv.fiber >= 2) {
    input.craft = 'shelter';
    want.shelterDone = true;
    return input;
  }
  if (want.wall && !want.wallDone && s.fires.length > 0 && s.inv.wood >= 4) {
    input.craft = 'wall';
    want.wallDone = true;
    return input;
  }
  if (want.torch && !want.torchDone && s.fires.length > 0 && s.inv.wood >= 2 && s.inv.fiber >= 1) {
    input.craft = 'torch';
    want.torchDone = true;
    return input;
  }

  // Eat when hungry or hurt and there is food.
  if ((p.hunger < 45 || p.hp < 70) && (s.inv.meal > 0 || s.inv.berry > 0 || s.inv.mushroom > 0)) {
    input.eat = true;
    return input;
  }

  // Hunt a rabbit once the fire is stocked, for meat to cook with.
  if (want.fire && s.inv.wood >= 12 && s.inv.stone >= 6 && !want.rabbitDone && s.rabbits.length > 0) {
    let rabbit = null;
    let rabbitD = 260;
    for (const r of s.rabbits) {
      const d = Math.hypot(r.x - p.x, r.y - p.y);
      if (d < rabbitD) { rabbitD = d; rabbit = r; }
    }
    if (rabbit) {
      if (rabbitD > 60) {
        moveToward(input, p, rabbit.x, rabbit.y);
        if (p.stamina > 30) input.sprint = true;
      } else input.swing = true;
      if (s.inv.meat > 0) want.rabbitDone = true;
      return input;
    }
  }

  // Gather what is still needed, in order: wood, stone, fibre, berries, mushrooms.
  let target = null;
  if (want.fire && s.inv.wood < 12) target = nearestIn(s.trees, p.x, p.y);
  else if (want.fire && s.inv.stone < 6) target = nearestIn(s.rocks, p.x, p.y);
  else if (want.torch && s.inv.fiber < 3) target = nearestIn(s.grassTufts, p.x, p.y);
  else if (s.inv.berry < 4) target = nearestIn(s.bushes, p.x, p.y);
  else if (s.inv.mushroom < 2) target = nearestIn(s.mushrooms, p.x, p.y);
  else if (s.inv.wood < 40) target = nearestIn(s.trees, p.x, p.y) ?? nearestIn(s.rocks, p.x, p.y);
  else target = null; // Stocked: hold position instead of farming forever.
  if (!target) return input;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  if (d > 70) {
    moveToward(input, p, target.x, target.y);
    if (d > 300 && p.stamina > 30) input.sprint = true;
  }
  else input.swing = true;
  return input;
}

function runFor(world, seconds, want) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, autopilotInput(world, want));
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, day, build or night; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'day') {
    runFor(world, DAY_SECONDS, { fire: true, spear: true, shelter: true, wall: false, torch: true });
    // Stage a rain spell: the day frame shows the weather system at work.
    s.weather.raining = true;
    s.weather.timer = 25;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    runFor(world, BUILD_SECONDS, { fire: true, spear: true, shelter: true, wall: true, torch: true });
    s.clock = 95; // dusk: the fire glows, the day is ending
    for (let i = 0; i < 2 / STEP; i += 1) world.step(STEP, { mx: 0, my: 0 });
    return { screen: SCREEN_PLAY, best: s.score };
  }
  if (name === 'night') {
    runFor(world, BUILD_SECONDS, { fire: true, spear: true, shelter: true, wall: false, torch: true });
    s.clock = 112; // deep night: wolves are out
    const want = { fire: true, spear: true, wall: false, torch: true };
    for (let i = 0; i < NIGHT_SECONDS_AFTER / STEP; i += 1) {
      world.step(STEP, autopilotInput(world, want));
    }
    return { screen: SCREEN_PLAY, best: s.score };
  }
  // start: title over a dawn world with the player at its centre.
  s.clock = 8;
  return { screen: SCREEN_TITLE, best: 0 };
}
