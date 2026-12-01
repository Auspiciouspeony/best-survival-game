// Fernhollow — the creatures: wolves that hunt at night, boars that charge
// when cornered, rabbits that flee, and the player's swing that answers them.
import { CREATURES, PLAYER, WORLD } from './config.js';
import { completeObjective } from './world.js';

/** How far a wolf can smell the player, and how close it must get to bite. */
const WOLF_SMELL = 520;
const WOLF_BITE = 46;
const BOAR_CHARGE = 300;
const BOAR_BITE = 52;

/** A small burst of red hit sparks where a blow lands. */
function hitBurst(state, x, y) {
  for (let i = 0; i < 8; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 140;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.35 + Math.random() * 0.3, color: '#e5484d', size: 2 + Math.random() * 3 });
  }
}

/** The player's swing: anything in the arc and in reach takes a hit. */
export function resolveSwing(state) {
  const p = state.player;
  if (p.swing <= 0 || p.swingHit) return;
  const reach = p.hasSpear ? PLAYER.spearReach : PLAYER.axeReach;
  const damage = p.hasSpear ? PLAYER.spearDamage : PLAYER.axeDamage;
  for (const c of state.creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d > reach + 18) continue;
    const angle = Math.atan2(c.y - p.y, c.x - p.x);
    let diff = Math.abs(angle - p.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.swingArc / 2 + 0.4) continue;
    c.hp -= damage;
    c.hitFlash = 0.25;
    hitBurst(state, c.x, c.y - 10);
    p.swingHit = true;
    if (c.hp <= 0) killCreature(state, c);
    break;
  }
}

/** A creature dies: meat for the pack, score, and a note in the log. */
function killCreature(state, c) {
  c.dead = true;
  const spec = CREATURES[c.kind];
  const p = state.player;
  p.inv.meat += spec.meat;
  state.score += spec.score;
  if (c.kind === 'wolf') {
    state.wolvesSlain += 1;
    completeObjective(state, 'wolf');
  }
  if (c.kind === 'boar') state.boarsSlain += 1;
  if (c.kind === 'rabbit') state.rabbitsHunted += 1;
  state.floats.push({ x: c.x, y: c.y - 40, text: `+${spec.meat} Meat`, color: '#f2c14e', life: 1.4 });
}

/** Move every creature one step: wander, graze, hunt, charge or flee. */
export function stepCreatures(state, dt) {
  const p = state.player;
  for (const c of state.creatures) {
    if (c.dead) continue;
    if (c.hitFlash > 0) c.hitFlash -= dt;
    c.stateT -= dt;
    const dPlayer = Math.hypot(p.x - c.x, p.y - c.y);

    if (c.kind === 'wolf') {
      stepWolf(state, c, dt, dPlayer);
    } else if (c.kind === 'boar') {
      stepBoar(state, c, dt, dPlayer);
    } else {
      stepRabbit(state, c, dt, dPlayer);
    }

    // A creature never walks through a log wall or a shelter.
    for (const s of state.structures) {
      if (s.id !== 'wall' && s.id !== 'shelter') continue;
      const d = Math.hypot(c.x - s.x, c.y - s.y);
      const min = s.id === 'wall' ? 52 : 66;
      if (d < min && d > 0.01) {
        c.x = s.x + ((c.x - s.x) / d) * min;
        c.y = s.y + ((c.y - s.y) / d) * min;
      }
    }
    c.x = Math.max(30, Math.min(WORLD.width - 30, c.x));
    c.y = Math.max(30, Math.min(WORLD.height - 30, c.y));
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
}

/** A wolf circles the firelight, then lunges when it is close. */
function stepWolf(state, c, dt, dPlayer) {
  const p = state.player;
  const fire = state.structures.find((s) => s.id === 'campfire');
  const fireD = fire ? Math.hypot(fire.x - c.x, fire.y - c.y) : Infinity;
  // Wolves hate fire: they keep their distance from a lit campfire.
  if (fire && fireD < 170) {
    const a = Math.atan2(c.y - fire.y, c.x - fire.x);
    moveToward(c, a, c.speed * 0.8, dt);
    c.face = a;
    return;
  }
  if (dPlayer < WOLF_SMELL) {
    const a = Math.atan2(p.y - c.y, p.x - c.x);
    c.face = a;
    if (dPlayer > WOLF_BITE) {
      moveToward(c, a, c.speed, dt);
    } else {
      c.attackT -= dt;
      if (c.attackT <= 0) {
        c.attackT = 1.1;
        p.health -= CREATURES.wolf.damage;
        p.hurt = 0.5;
        state.floats.push({ x: p.x, y: p.y - 52, text: `-${CREATURES.wolf.damage} HP`, color: '#e5484d', life: 1.2 });
      }
    }
    return;
  }
  wander(state, c, dt, 0.6);
}

/** A boar grazes until the player comes close, then charges. */
function stepBoar(state, c, dt, dPlayer) {
  const p = state.player;
  if (dPlayer < BOAR_CHARGE && c.hp > 0) {
    const a = Math.atan2(p.y - c.y, p.x - c.x);
    c.face = a;
    if (dPlayer > BOAR_BITE) {
      moveToward(c, a, c.speed * 1.25, dt);
    } else {
      c.attackT -= dt;
      if (c.attackT <= 0) {
        c.attackT = 1.4;
        p.health -= CREATURES.boar.damage;
        p.hurt = 0.5;
        state.floats.push({ x: p.x, y: p.y - 52, text: `-${CREATURES.boar.damage} HP`, color: '#e5484d', life: 1.2 });
      }
    }
    return;
  }
  wander(state, c, dt, 0.45);
}

/** A rabbit grazes, hops away from anything close, and never fights. */
function stepRabbit(state, c, dt, dPlayer) {
  const p = state.player;
  c.hop += dt * 6;
  if (dPlayer < 130) {
    const a = Math.atan2(c.y - p.y, c.x - p.x);
    c.face = a;
    moveToward(c, a, c.speed, dt);
    return;
  }
  wander(state, c, dt, 0.35);
}

/** Drift toward a wander target; pick a new one when it is reached. */
function wander(state, c, dt, speedScale) {
  if (c.stateT <= 0 || Math.hypot(c.tx - c.x, c.ty - c.y) < 24) {
    c.stateT = 2 + Math.random() * 4;
    const a = Math.random() * Math.PI * 2;
    const r = 120 + Math.random() * 220;
    c.tx = Math.max(60, Math.min(WORLD.width - 60, c.x + Math.cos(a) * r));
    c.ty = Math.max(60, Math.min(WORLD.height - 60, c.y + Math.sin(a) * r));
  }
  const a = Math.atan2(c.ty - c.y, c.tx - c.x);
  c.face = a;
  moveToward(c, a, c.speed * speedScale, dt);
}

/** Step a creature along a heading. */
function moveToward(c, angle, speed, dt) {
  c.x += Math.cos(angle) * speed * dt;
  c.y += Math.sin(angle) * speed * dt;
}
