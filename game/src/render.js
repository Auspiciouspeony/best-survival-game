// Fernhollow — everything the eye sees: the vale, its creatures, the firelight
// at night, and the HUD that tells the player how the run is going.
import { OBJECTIVES, PALETTE, PHASE, PLAYER, RECIPES, VIEW, WORLD } from './config.js';
import { darknessOf, objectivesDone, phaseOf } from './world.js';
import { wobble } from './random.js';

const TAU = Math.PI * 2;

/** The world is drawn a little larger than the screen, so the survivor and
 *  the creatures read at a glance when the screenshots are shrunk. */
export const ZOOM = 1.18;

/** The camera: centred on the player, clamped inside the vale. */
export function cameraFor(state, width, height) {
  const p = state.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - width, p.x - width / 2)),
    y: Math.max(0, Math.min(WORLD.height - height, p.y - height / 2)),
  };
}

/** Draw one frame: world, creatures, player, light, then the HUD. */
export function drawFrame(ctx, state, screen, width, height) {
  ctx.clearRect(0, 0, width, height);
  const ew = width / ZOOM;
  const eh = height / ZOOM;
  const cam = cameraFor(state, ew, eh);
  ctx.save();
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, state, cam, ew, eh);
  drawStructures(ctx, state);
  drawNodes(ctx, state, cam);
  drawCreatures(ctx, state);
  drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();
  drawLighting(ctx, state, cam, width, height);
  drawHud(ctx, state, screen, width, height);
}

/** Grass with patches, the dirt clearing, the pond, flowers and tufts. */
function drawTerrain(ctx, state, cam, width, height) {
  const worldWidth = WORLD.width;
  const worldHeight = WORLD.height;
  ctx.fillStyle = PALETTE.grassB;
  ctx.fillRect(cam.x - 20, cam.y - 20, width + 40, height + 40);
  // Soft two-tone grass patches, placed by a cheap hash so they never move.
  for (let gx = 0; gx < worldWidth / 130; gx += 1) {
    for (let gy = 0; gy < worldHeight / 130; gy += 1) {
      const h = hash(gx, gy);
      if (h < 0.4) continue;
      const x = gx * 130 + h * 60;
      const y = gy * 130 + ((h * 7919) % 60);
      if (x < cam.x - 140 || x > cam.x + width + 140 || y < cam.y - 140 || y > cam.y + height + 140) continue;
      ctx.fillStyle = h < 0.7 ? PALETTE.grassA : PALETTE.grassC;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 46 + h * 40, 30 + h * 22, h * 2, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // The dirt clearing where the player woke up.
  const c = state.clearing;
  ctx.fillStyle = PALETTE.dirt;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, c.r, c.r * 0.72, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.dirtDark;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 8, c.r * 0.72, c.r * 0.5, 0, 0, TAU);
  ctx.fill();
  // The pond, with a shimmer that moves with the clock.
  const pond = state.pond;
  ctx.fillStyle = PALETTE.pondDeep;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y - 4, pond.rx - 12, pond.ry - 10, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yy = pond.y - 30 + i * 28 + wobble(state.time, 0.8, i * 2) * 3;
    ctx.beginPath();
    ctx.ellipse(pond.x - 20 + i * 22, yy, 34 - i * 6, 5, 0, 0, Math.PI);
    ctx.stroke();
  }
  // Reeds at the pond's edge.
  ctx.strokeStyle = '#3e7a2e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 1.4 + 0.4;
    const x = pond.x + Math.cos(a) * (pond.rx + 6);
    const y = pond.y + Math.sin(a) * (pond.ry + 4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - 18, x + 10, y - 26);
    ctx.stroke();
  }
  // Flowers and grass tufts, scattered by the same hash.
  for (let gx = 0; gx < worldWidth / 90; gx += 1) {
    for (let gy = 0; gy < worldHeight / 90; gy += 1) {
      const h = hash(gx + 500, gy + 900);
      const x = gx * 90 + h * 70;
      const y = gy * 90 + ((h * 3313) % 70);
      if (x < cam.x - 20 || x > cam.x + width + 20 || y < cam.y - 20 || y > cam.y + height + 20) continue;
      if (h > 0.86) {
        drawFlower(ctx, x, y, h > 0.94 ? '#f2c14e' : '#f4ead2');
      } else if (h > 0.62) {
        drawTuft(ctx, x, y);
      }
    }
  }
}

/** A deterministic 0..1 hash for a grid cell. */
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967295;
}

function drawFlower(ctx, x, y, color) {
  ctx.strokeStyle = '#3e7a2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 10);
  ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 3.4, y - 12 + Math.sin(a) * 3.4, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.arc(x, y - 12, 2.2, 0, TAU);
  ctx.fill();
}

function drawTuft(ctx, x, y) {
  ctx.strokeStyle = '#4c7a33';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * 4, y);
    ctx.quadraticCurveTo(x + i * 5, y - 8, x + i * 7, y - 12);
    ctx.stroke();
  }
}

/** Campfires, walls, torches, shelters and stumps. */
function drawStructures(ctx, state) {
  for (const s of state.structures) {
    if (s.id === 'campfire') drawCampfire(ctx, s, state.time);
    else if (s.id === 'wall') drawWall(ctx, s);
    else if (s.id === 'torch') drawTorch(ctx, s, state.time);
    else if (s.id === 'shelter') drawShelter(ctx, s);
    else if (s.id === 'stump') drawStump(ctx, s);
  }
}

function drawCampfire(ctx, s, time) {
  // Stone ring.
  ctx.fillStyle = '#8b8f96';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 0, TAU);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 13, s.y - 6);
  ctx.lineTo(s.x + 13, s.y + 6);
  ctx.moveTo(s.x + 13, s.y - 6);
  ctx.lineTo(s.x - 13, s.y + 6);
  ctx.stroke();
  drawFlame(ctx, s.x, s.y - 8, 1 + wobble(time, 9, 1) * 0.14, time);
}

function drawFlame(ctx, x, y, scale, time) {
  const flick = 1 + wobble(time, 11, 3) * 0.12;
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.ellipse(x, y - 8 * scale * flick, 11 * scale, 17 * scale * flick, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.ellipse(x, y - 5 * scale * flick, 7 * scale, 11 * scale * flick, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(x, y - 2 * scale, 3.4 * scale, 6 * scale, 0, 0, TAU);
  ctx.fill();
}

function drawWall(ctx, s) {
  ctx.fillStyle = PALETTE.wood;
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row += 1) {
    const y = s.y - 18 + row * 13;
    ctx.beginPath();
    ctx.roundRect(s.x - 34, y, 68, 11, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.woodLight;
  ctx.beginPath();
  ctx.arc(s.x - 34, s.y - 12, 5.5, 0, TAU);
  ctx.arc(s.x + 34, s.y - 12, 5.5, 0, TAU);
  ctx.arc(s.x - 34, s.y + 1, 5.5, 0, TAU);
  ctx.arc(s.x + 34, s.y + 1, 5.5, 0, TAU);
  ctx.fill();
}

function drawTorch(ctx, s, time) {
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y + 12);
  ctx.lineTo(s.x, s.y - 16);
  ctx.stroke();
  drawFlame(ctx, s.x, s.y - 16, 0.55, time);
}

function drawShelter(ctx, s) {
  // A-frame tent: canvas over crossed poles, warm inside.
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(s.x - 46, s.y + 18);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x + 46, s.y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8844e';
  ctx.beginPath();
  ctx.moveTo(s.x - 46, s.y + 18);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x - 8, s.y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath();
  ctx.moveTo(s.x - 16, s.y + 18);
  ctx.lineTo(s.x, s.y - 8);
  ctx.lineTo(s.x + 16, s.y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - 8, s.y - 34);
  ctx.lineTo(s.x + 10, s.y + 20);
  ctx.moveTo(s.x + 8, s.y - 34);
  ctx.lineTo(s.x - 10, s.y + 20);
  ctx.stroke();
}

function drawStump(ctx, s) {
  ctx.fillStyle = PALETTE.wood;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 16 * s.size, 10 * s.size, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y - 3, 12 * s.size, 7 * s.size, 0, 0, TAU);
  ctx.fill();
}

/** Trees, rocks, berry bushes, mushrooms and fibre grass. */
function drawNodes(ctx, state, cam) {
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    if (node.x < cam.x - 120 || node.x > cam.x + VIEW.width + 120 || node.y < cam.y - 160 || node.y > cam.y + VIEW.height + 120) continue;
    const sway = Math.sin(state.time * 0.9 + node.sway) * 2 * (node.shake > 0 ? 3 : 1);
    const shakeX = node.shake > 0 ? Math.sin(state.time * 40) * 3 : 0;
    ctx.save();
    ctx.translate(node.x + shakeX, node.y);
    if (node.kind === 'tree') drawTree(ctx, node, sway);
    else if (node.kind === 'rock') drawRock(ctx, node);
    else if (node.kind === 'bush') drawBush(ctx, node);
    else if (node.kind === 'mushroom') drawMushroomNode(ctx, node);
    else if (node.kind === 'fibre') drawFibreNode(ctx, node, sway);
    ctx.restore();
    if (node.hits < node.maxHits) {
      // A small hit marker so the player sees the node is wearing down.
      ctx.fillStyle = 'rgba(244,234,210,0.85)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${'▮'.repeat(node.hits)}${'▯'.repeat(node.maxHits - node.hits)}`, node.x, node.y - 64 * node.size);
    }
  }
}

function drawTree(ctx, node, sway) {
  const s = node.size;
  // Soft ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26 * s, 9 * s, 0, 0, TAU);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.roundRect(-5 * s, -26 * s, 10 * s, 28 * s, 4 * s);
  ctx.fill();
  if (node.tree === 'pine') {
    ctx.fillStyle = PALETTE.pine;
    for (let i = 0; i < 3; i += 1) {
      const w = (44 - i * 11) * s;
      const y = (-18 - i * 22) * s;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + sway * (i + 1) * 0.3, y + 16 * s);
      ctx.lineTo(sway * (i + 1) * 0.3, y - 14 * s);
      ctx.lineTo(w / 2 + sway * (i + 1) * 0.3, y + 16 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (node.tree === 'birch') {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.roundRect(-4 * s, -30 * s, 8 * s, 32 * s, 3 * s);
    ctx.fill();
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(-4 * s, -18 * s, 8 * s, 3 * s);
    ctx.fillRect(-4 * s, -8 * s, 8 * s, 2 * s);
    ctx.fillStyle = '#8fbf5a';
    ctx.beginPath();
    ctx.arc(sway, -44 * s, 20 * s, 0, TAU);
    ctx.arc(-14 * s + sway, -34 * s, 14 * s, 0, TAU);
    ctx.arc(14 * s + sway, -34 * s, 14 * s, 0, TAU);
    ctx.fill();
  } else {
    // Oak: a round, layered canopy.
    ctx.fillStyle = PALETTE.leafDark;
    ctx.beginPath();
    ctx.arc(sway, -48 * s, 26 * s, 0, TAU);
    ctx.arc(-18 * s + sway, -36 * s, 18 * s, 0, TAU);
    ctx.arc(18 * s + sway, -36 * s, 18 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.leaf;
    ctx.beginPath();
    ctx.arc(sway, -52 * s, 20 * s, 0, TAU);
    ctx.arc(-14 * s + sway, -40 * s, 14 * s, 0, TAU);
    ctx.arc(14 * s + sway, -40 * s, 14 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.leafLight;
    ctx.beginPath();
    ctx.arc(-6 * s + sway, -56 * s, 9 * s, 0, TAU);
    ctx.arc(8 * s + sway, -48 * s, 7 * s, 0, TAU);
    ctx.fill();
  }
}

function drawRock(ctx, node) {
  const s = node.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24 * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8b8f96';
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 22 * s, 15 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a8adb5';
  ctx.beginPath();
  ctx.ellipse(-5 * s, -10 * s, 12 * s, 8 * s, -0.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6f747c';
  ctx.beginPath();
  ctx.ellipse(6 * s, -2 * s, 9 * s, 5 * s, 0.2, 0, TAU);
  ctx.fill();
}

function drawBush(ctx, node) {
  const s = node.size;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22 * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.leafDark;
  ctx.beginPath();
  ctx.arc(0, -10 * s, 17 * s, 0, TAU);
  ctx.arc(-13 * s, -4 * s, 12 * s, 0, TAU);
  ctx.arc(13 * s, -4 * s, 12 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (const [bx, by] of [[-8, -14], [4, -18], [10, -8], [-2, -6], [14, -16]]) {
    ctx.beginPath();
    ctx.arc(bx * s, by * s, 3.2 * s, 0, TAU);
    ctx.fill();
  }
}

function drawMushroomNode(ctx, node) {
  const s = node.size;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14 * s, 5 * s, 0, 0, TAU);
  ctx.fill();
  for (const [ox, oy, ms] of [[-8, 0, 1], [6, 2, 0.8], [0, -4, 1.15]]) {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.roundRect((ox - 3 * ms) * s, (oy - 10 * ms) * s, 6 * ms * s, 11 * ms * s, 2 * s);
    ctx.fill();
    ctx.fillStyle = '#c23b4e';
    ctx.beginPath();
    ctx.arc(ox * s, (oy - 10 * ms) * s, 9 * ms * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.arc((ox - 3 * ms) * s, (oy - 13 * ms) * s, 1.8 * s, 0, TAU);
    ctx.arc((ox + 3 * ms) * s, (oy - 14 * ms) * s, 1.5 * s, 0, TAU);
    ctx.fill();
  }
}

function drawFibreNode(ctx, node, sway) {
  const s = node.size;
  ctx.strokeStyle = '#c9b458';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 5 * s, 0);
    ctx.quadraticCurveTo(i * 6 * s + sway, -14 * s, i * 9 * s + sway * 1.5, -22 * s);
    ctx.stroke();
  }
}

/** Wolves, boars and rabbits, each easy to tell apart. */
function drawCreatures(ctx, state) {
  for (const c of state.creatures) {
    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.hitFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(c.hitFlash * 40);
    if (c.kind === 'wolf') drawWolf(ctx, c, state);
    else if (c.kind === 'boar') drawBoar(ctx, c);
    else drawRabbit(ctx, c);
    ctx.restore();
    if (c.hp < c.maxHp) {
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(c.x - w / 2, c.y - 52, w, 5);
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(c.x - w / 2, c.y - 52, w * (c.hp / c.maxHp), 5);
    }
  }
}

function drawWolf(ctx, c, state) {
  const dark = darknessOf(state.dayT) > 0.4;
  const hop = Math.sin(state.time * 7 + c.hop) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 26, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6f7680';
  ctx.beginPath();
  ctx.ellipse(0, -8 + hop * 0.3, 26, 13, 0, 0, TAU);
  ctx.fill();
  // Head, facing the way it walks.
  const fx = Math.cos(c.face);
  const fy = Math.sin(c.face);
  const hx = fx * 24;
  const hy = -10 + fy * 8 + hop * 0.3;
  ctx.fillStyle = '#7d848e';
  ctx.beginPath();
  ctx.arc(hx, hy, 11, 0, TAU);
  ctx.fill();
  // Ears and snout.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 8);
  ctx.lineTo(hx - 9, hy - 18);
  ctx.lineTo(hx - 1, hy - 10);
  ctx.moveTo(hx + 6, hy - 8);
  ctx.lineTo(hx + 9, hy - 18);
  ctx.lineTo(hx + 1, hy - 10);
  ctx.fill();
  ctx.fillStyle = '#5a616b';
  ctx.beginPath();
  ctx.ellipse(hx + fx * 9, hy + fy * 4 + 2, 6, 4.5, c.face, 0, TAU);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#6f7680';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, -10);
  ctx.quadraticCurveTo(-34, -16, -38, -6 + Math.sin(state.time * 5 + c.hop) * 4);
  ctx.stroke();
  // Eyes: amber, and glowing at night.
  const eye = dark ? '#ffb62e' : '#2b2118';
  ctx.fillStyle = eye;
  if (dark) {
    ctx.shadowColor = '#ffb62e';
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.arc(hx + fx * 4 - fy * 4, hy + fy * 3 - 2, 2.2, 0, TAU);
  ctx.arc(hx + fx * 4 + fy * 4, hy + fy * 3 - 2, 2.2, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Legs.
  ctx.strokeStyle = '#5a616b';
  ctx.lineWidth = 4;
  for (const lx of [-14, -4, 6, 16]) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx + Math.sin(state.time * 9 + lx) * 3, 8);
    ctx.stroke();
  }
}

function drawBoar(ctx, c) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.ellipse(0, -8, 28, 14, 0, 0, TAU);
  ctx.fill();
  const fx = Math.cos(c.face);
  const fy = Math.sin(c.face);
  const hx = fx * 26;
  const hy = -10 + fy * 8;
  ctx.fillStyle = '#7a5638';
  ctx.beginPath();
  ctx.arc(hx, hy, 12, 0, TAU);
  ctx.fill();
  // Snout and tusks.
  ctx.fillStyle = '#9c6b3f';
  ctx.beginPath();
  ctx.ellipse(hx + fx * 9, hy + fy * 3 + 2, 6, 5, c.face, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f4ead2';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(hx + fx * 10 - fy * 4, hy + 6);
  ctx.quadraticCurveTo(hx + fx * 14 - fy * 6, hy + 2, hx + fx * 13 - fy * 5, hy - 3);
  ctx.stroke();
  // Bristly back.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 9, -20);
    ctx.lineTo(i * 9 + 2, -26);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(hx + fx * 4 - fy * 4, hy - 3, 2, 0, TAU);
  ctx.arc(hx + fx * 4 + fy * 4, hy - 3, 2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 4;
  for (const lx of [-16, -5, 6, 17]) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 8);
    ctx.stroke();
  }
}

function drawRabbit(ctx, c) {
  const hopY = -Math.abs(Math.sin(c.hop)) * 8;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 12, 4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d8cbb2';
  ctx.beginPath();
  ctx.ellipse(0, -6 + hopY, 12, 9, 0, 0, TAU);
  ctx.fill();
  const fx = Math.cos(c.face);
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.arc(fx * 11, -12 + hopY, 6.5, 0, TAU);
  ctx.fill();
  // Long ears.
  ctx.strokeStyle = '#d8cbb2';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx * 9 - 2, -16 + hopY);
  ctx.lineTo(fx * 9 - 4, -26 + hopY);
  ctx.moveTo(fx * 9 + 2, -16 + hopY);
  ctx.lineTo(fx * 9 + 4, -26 + hopY);
  ctx.stroke();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(fx * 13, -13 + hopY, 1.6, 0, TAU);
  ctx.fill();
}

/** The survivor: hooded, axe in hand, bigger than everything else it faces. */
function drawPlayer(ctx, state) {
  const p = state.player;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(state.time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 20, 7, 0, 0, TAU);
  ctx.fill();
  const flip = Math.cos(p.face) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  // Legs.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const step = p.moving ? Math.sin(p.walkPhase) * 7 : 0;
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.lineTo(-4 + step, 8);
  ctx.moveTo(4, -2);
  ctx.lineTo(4 - step, 8);
  ctx.stroke();
  // Cloak body.
  ctx.fillStyle = '#2e6b4f';
  ctx.beginPath();
  ctx.moveTo(-13, 8);
  ctx.quadraticCurveTo(-16, -14, -8, -20);
  ctx.lineTo(8, -20);
  ctx.quadraticCurveTo(16, -14, 13, 8);
  ctx.quadraticCurveTo(0, 12, -13, 8);
  ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-12, -4, 24, 4);
  ctx.fillStyle = '#9c6b3f';
  ctx.beginPath();
  ctx.roundRect(6, -8, 9, 11, 2);
  ctx.fill();
  // Head and hood.
  ctx.fillStyle = '#2e6b4f';
  ctx.beginPath();
  ctx.arc(0, -26 - bob, 11, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(3, -26 - bob, 7.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(6, -27 - bob, 1.6, 0, TAU);
  ctx.fill();
  // The axe (or spear) in the leading hand, swinging when the player swings.
  const swing = p.swing > 0 ? (1 - p.swing / PLAYER.swingTime) : 0;
  const swingAngle = swing > 0 ? -1.5 + swing * 2.6 : -0.5;
  ctx.save();
  ctx.translate(10, -12 - bob);
  ctx.rotate(swingAngle);
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(0, -34);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(-4, -32);
    ctx.lineTo(4, -32);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6b42';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.fillStyle = '#a8adb5';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-9, -12);
    ctx.lineTo(-4, -8);
    ctx.lineTo(0, -12);
    ctx.lineTo(4, -8);
    ctx.lineTo(9, -12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Swing arc flash.
  if (swing > 0 && swing < 0.7) {
    ctx.strokeStyle = `rgba(255, 240, 180, ${0.7 * (1 - swing)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(10, -12, 44, -1.6 + swing * 2.6 - 0.9, -1.6 + swing * 2.6 + 0.9);
    ctx.stroke();
  }
  ctx.restore();
  // Hurt flash ring.
  if (p.hurt > 0) {
    ctx.strokeStyle = `rgba(229, 72, 77, ${p.hurt * 1.2})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10, 34, 0, TAU);
    ctx.stroke();
  }
}

/** Embers, chips and sparks. */
function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating "+2 Wood" labels. */
function drawFloats(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** Night darkens the vale; fires, torches and the moon punch holes in it. */
function drawLighting(ctx, state, cam, width, height) {
  const dark = darknessOf(state.dayT);
  if (dark <= 0.02) {
    // Even in daylight, dusk tints the world warm.
    if (phaseOf(state.dayT) === 'dusk') {
      ctx.fillStyle = 'rgba(242, 140, 40, 0.10)';
      ctx.fillRect(0, 0, width, height);
    }
    return;
  }
  const light = document.createElement('canvas');
  light.width = width;
  light.height = height;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(10, 20, 40, ${0.7 * dark})`;
  lctx.fillRect(0, 0, width, height);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, r, strength) => {
    const x = (wx - cam.x) * ZOOM;
    const y = (wy - cam.y) * ZOOM;
    const rr = r * ZOOM;
    if (x < -rr || x > width + rr || y < -rr || y > height + rr) return;
    const g = lctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, rr, 0, TAU);
    lctx.fill();
  };
  for (const s of state.structures) {
    if (s.id === 'campfire') hole(s.x, s.y - 10, 240 + wobble(state.time, 7, 1) * 18, 0.95);
    if (s.id === 'torch') hole(s.x, s.y - 14, 130 + wobble(state.time, 9, 2) * 10, 0.9);
  }
  // The player's own lantern light.
  hole(state.player.x, state.player.y - 10, 150, 0.75);
  // The moon, high and cold.
  hole(width * 0.82, 86, 90, 0.5);
  ctx.drawImage(light, 0, 0);
  // The moon itself, high and cold, with a pale halo.
  if (dark > 0.35) {
    const mx = width * 0.82;
    const my = 86;
    const halo = ctx.createRadialGradient(mx, my, 0, mx, my, 70);
    halo.addColorStop(0, 'rgba(232, 226, 212, 0.25)');
    halo.addColorStop(1, 'rgba(232, 226, 212, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 70, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c9c2ae';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 6, 0, TAU);
    ctx.arc(mx + 7, my + 8, 4, 0, TAU);
    ctx.fill();
  }
  // Stars prick through the dark.
  if (dark > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${(dark - 0.5) * 1.2})`;
    for (let i = 0; i < 60; i += 1) {
      const x = hash(i, 7) * width;
      const y = hash(i, 13) * height * 0.55;
      const tw = 0.5 + 0.5 * Math.sin(state.time * 2 + i);
      ctx.globalAlpha = tw * (dark - 0.4);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

/** The HUD: vitals, objectives, score, minimap, build menu, inventory, toast. */
function drawHud(ctx, state, screen, width, height) {
  const p = state.player;
  if (screen === 'title') {
    drawTitle(ctx, state, width, height);
    return;
  }
  if (screen === 'over') {
    drawGameOver(ctx, state, width, height);
    return;
  }
  drawVitals(ctx, state, width);
  drawObjectives(ctx, state);
  drawScore(ctx, state, width);
  drawMinimap(ctx, state, width);
  drawBuildMenu(ctx, state, height);
  drawInventory(ctx, state, width, height);
  drawToast(ctx, state, width);
  // The prompt for the nearest thing the player can do.
  const hint = contextHint(state);
  if (hint) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(12, 20, 12, 0.7)';
    const w = ctx.measureText(hint).width + 24;
    ctx.beginPath();
    ctx.roundRect(width / 2 - w / 2, height - 108, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(hint, width / 2, height - 88);
  }
  // Low-health warning.
  if (p.health < 30) {
    ctx.fillStyle = `rgba(229, 72, 77, ${0.12 + 0.08 * Math.sin(state.time * 5)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

/** One short line telling the player what is in reach right now. */
function contextHint(state) {
  const p = state.player;
  if (state.nearestNode) {
    const names = { tree: 'Chop the tree', rock: 'Mine the rock', bush: 'Pick the berries', mushroom: 'Pick the mushrooms', fibre: 'Cut the fibre grass' };
    return `${names[state.nearestNode.kind] ?? 'Gather'} — click or press E`;
  }
  if (state.nearFire) return 'Near the fire — press 4 to cook meat';
  const pond = state.pond;
  const dx = (p.x - pond.x) / (pond.rx + 40);
  const dy = (p.y - pond.y) / (pond.ry + 40);
  if (dx * dx + dy * dy <= 1) return 'At the pond — press Q to drink';
  const wolf = state.creatures.find((c) => c.kind === 'wolf' && Math.hypot(c.x - p.x, c.y - p.y) < 260);
  if (wolf) return 'Wolf! Press Space to swing — fire keeps it back';
  return null;
}

/** Health, hunger and stamina bars, plus the day and its clock. */
function drawVitals(ctx, state, width) {
  const p = state.player;
  const x = 16;
  const y = 14;
  const w = 250;
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 108, 12);
  ctx.fill();
  ctx.stroke();
  const bar = (by, label, value, max, color, icon) => {
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`${icon} ${label}`, x + 12, by + 13);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x + 96, by, 128, 14, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 96, by, 128 * Math.max(0, value / max), 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(value)), x + 238, by + 13);
    ctx.textAlign = 'left';
  };
  bar(y + 8, 'Health', p.health, PLAYER.maxHealth, PALETTE.hp, '♥');
  bar(y + 30, 'Hunger', p.hunger, PLAYER.maxHunger, PALETTE.hunger, '🍖');
  bar(y + 52, 'Stamina', p.stamina, PLAYER.maxStamina, PALETTE.stamina, '⚡');
  // Day and phase, with a little sun/moon dial.
  const phase = phaseOf(state.dayT);
  const phaseName = phase === 'day' ? 'Day' : phase === 'dusk' ? 'Dusk' : phase === 'night' ? 'Night' : 'Dawn';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`Day ${state.day} — ${phaseName}${state.bloodMoon && phase === 'night' ? ' · Blood moon' : ''}`, x + 12, y + 96);
  const cx = x + w - 26;
  const cy = y + 88;
  ctx.strokeStyle = PALETTE.inkDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, TAU);
  ctx.stroke();
  const a = -Math.PI / 2 + state.dayT * TAU;
  ctx.fillStyle = phase === 'night' || phase === 'dusk' ? '#e8e2d4' : PALETTE.gold;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 5, 0, TAU);
  ctx.fill();
}

/** The objectives checklist, small and ticked off as they happen. */
function drawObjectives(ctx, state) {
  const x = 16;
  const y = 134;
  const done = objectivesDone(state);
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  const h = 30 + OBJECTIVES.length * 19;
  ctx.beginPath();
  ctx.roundRect(x, y, 250, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Objectives — ${done}/${OBJECTIVES.length} (+40 each)`, x + 12, y + 20);
  ctx.font = '13px system-ui, sans-serif';
  OBJECTIVES.forEach((o, i) => {
    const got = state.objectives.has(o.id);
    ctx.fillStyle = got ? '#8fd07a' : PALETTE.inkDim;
    ctx.fillText(`${got ? '✓' : '○'} ${o.text}`, x + 12, y + 42 + i * 19);
  });
}

/** Score, gathered count and wolves driven off, top right. */
function drawScore(ctx, state, width) {
  const x = width - 206;
  const y = 14;
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, 190, 56, 12);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Score ${state.score}`, x + 178, y + 26);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(`Gathered ${state.gathered} · Wolves ${state.wolvesSlain}`, x + 178, y + 46);
}

/** A small map of the vale: pond, fires, player and wolves. */
function drawMinimap(ctx, state, width) {
  const x = width - 206;
  const y = 82;
  const w = 190;
  const h = 138;
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 8);
  ctx.clip();
  ctx.fillStyle = PALETTE.grassB;
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
  ctx.fillStyle = PALETTE.dirt;
  ctx.beginPath();
  ctx.ellipse(x + 8 + (state.clearing.x / WORLD.width) * (w - 16), y + 8 + (state.clearing.y / WORLD.height) * (h - 16), 12, 8, 0, 0, TAU);
  ctx.fill();
  const sx = (wx) => x + 8 + (wx / WORLD.width) * (w - 16);
  const sy = (wy) => y + 8 + (wy / WORLD.height) * (h - 16);
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(sx(state.pond.x), sy(state.pond.y), 12, 8, 0, 0, TAU);
  ctx.fill();
  for (const s of state.structures) {
    ctx.fillStyle = s.id === 'campfire' ? '#f2c14e' : s.id === 'shelter' ? '#c9a86a' : '#a8adb5';
    ctx.fillRect(sx(s.x) - 3, sy(s.y) - 3, 6, 6);
  }
  for (const c of state.creatures) {
    if (c.kind !== 'wolf') continue;
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.arc(sx(c.x), sy(c.y), 3.5, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#2e6b4f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx(state.player.x), sy(state.player.y), 5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The build menu: recipes, costs, and which are already built. */
function drawBuildMenu(ctx, state, height) {
  const x = 16;
  const w = 250;
  const h = 30 + RECIPES.length * 20;
  const y = height - h - 16;
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Build & cook', x + 12, y + 20);
  ctx.font = '13px system-ui, sans-serif';
  RECIPES.forEach((r, i) => {
    const afford = r.id === 'cook'
      ? state.player.inv.meat > 0 && state.structures.some((s) => s.id === 'campfire')
      : r.id === 'spear'
        ? !state.player.hasSpear && (state.player.inv.wood >= 3 && state.player.inv.fibre >= 2)
        : Object.entries(r.cost).every(([item, n]) => state.player.inv[item] >= n);
    const done = r.id === 'spear' ? state.player.hasSpear : state.built.has(r.id);
    const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${item}`).join(', ');
    ctx.fillStyle = done ? '#8fd07a' : afford ? PALETTE.ink : PALETTE.inkDim;
    ctx.fillText(`[${r.key}] ${r.name} — ${cost}${done ? ' ✓' : ''}`, x + 12, y + 42 + i * 20);
  });
}

/** The inventory hotbar along the bottom. */
function drawInventory(ctx, state, width, height) {
  const items = [
    ['wood', '🪵', 'Wood'],
    ['stone', '🪨', 'Stone'],
    ['fibre', '🌾', 'Fibre'],
    ['berries', '🫐', 'Berries'],
    ['mushroom', '🍄', 'Shroom'],
    ['meat', '🥩', 'Meat'],
    ['roast', '🍗', 'Roast'],
  ];
  const cell = 74;
  const w = items.length * cell + 16;
  const x = width / 2 - w / 2;
  const y = height - 70;
  ctx.fillStyle = PALETTE.hud;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 58, 12);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  items.forEach(([id, icon, label], i) => {
    const cx = x + 8 + i * cell + cell / 2;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(icon, cx, y + 22);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(String(state.player.inv[id] ?? 0), cx, y + 40);
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(label, cx, y + 53);
  });
}

/** A toast line at the top centre. */
function drawToast(ctx, state, width) {
  if (!state.toast || state.time > state.toastUntil) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  const w = ctx.measureText(state.toast).width + 32;
  ctx.fillStyle = 'rgba(12, 20, 12, 0.8)';
  ctx.beginPath();
  ctx.roundRect(width / 2 - w / 2, 16, w, 34, 17);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(state.toast, width / 2, 38);
}

/** The title screen over the living vale. */
function drawTitle(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(8, 16, 10, 0.55)';
  ctx.fillRect(0, 0, width, height);
  const w = 640;
  const h = 420;
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  ctx.fillStyle = 'rgba(12, 20, 12, 0.88)';
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FERNHOLLOW', width / 2, y + 92);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Survive the vale — one day at a time', width / 2, y + 128);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  const lines = [
    'Gather wood, stone and berries by day. Build a campfire before dusk.',
    'Craft a spear, raise log walls, and cook the meat you hunt.',
    'Boars charge by day — slay one for meat. Wolves hunt at night,',
    'and hate the fire. Rest in your shelter to heal through the dark.',
    'Eat to stay fed, drink at the pond, and see how many days you last.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, y + 172 + i * 24));
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows · Gather: click or E · Swing: Space · Sprint: Shift', width / 2, y + 316);
  ctx.fillText('Build: 1 campfire · 2 wall · 3 torch · 5 spear · 6 shelter · Cook: 4 at a fire', width / 2, y + 340);
  ctx.fillText('Eat: F · Drink at the pond: Q · Pause: P', width / 2, y + 364);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press Space or click to begin', width / 2, y + 398);
}

/** The game-over screen: days survived and the score. */
function drawGameOver(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(20, 6, 6, 0.6)';
  ctx.fillRect(0, 0, width, height);
  const w = 520;
  const h = 300;
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  ctx.fillStyle = 'rgba(12, 20, 12, 0.9)';
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5484d';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('The vale claims you', width / 2, y + 72);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} — score ${state.score}`, width / 2, y + 116);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Gathered ${state.gathered} · Wolves driven off ${state.wolvesSlain} · Objectives ${objectivesDone(state)}/${OBJECTIVES.length}`, width / 2, y + 148);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to try again', width / 2, y + 196);
}
