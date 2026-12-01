// Drawing only: the world, the player, the wolves, the fires, the night and the HUD.
// Every frame is painted from world state, so the screenshots are real renders of the
// game's own code. The canvas is a fixed 1280x720 logical area scaled to the window.

import { BOAR, DAY_LENGTH, DUSK_START, FONT, NIGHT_START, PALETTE, PLAYER, VIEW, WOLF, WORLD } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const ITEM_LABELS = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fibre', berry: 'Berries',
  mushroom: 'Mushroom', meat: 'Meat', meal: 'Meal', roast: 'Roast',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }

  function camera(state) {
    const p = state.player;
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    return { x, y };
  }

  function drawTree(c, t, time) {
    const sway = Math.sin(time * 1.2 + t.sway) * 2 * t.size;
    c.fillStyle = PALETTE.treeTrunk;
    c.fillRect(t.x - 4 * t.size, t.y - 6, 8 * t.size, 14);
    c.fillStyle = PALETTE.pineDark;
    c.beginPath();
    c.moveTo(t.x - 26 * t.size + sway, t.y - 6);
    c.lineTo(t.x + sway, t.y - 66 * t.size);
    c.lineTo(t.x + 26 * t.size + sway, t.y - 6);
    c.closePath();
    c.fill();
    c.fillStyle = PALETTE.pine;
    c.beginPath();
    c.moveTo(t.x - 21 * t.size + sway, t.y - 16);
    c.lineTo(t.x + sway, t.y - 58 * t.size);
    c.lineTo(t.x + 21 * t.size + sway, t.y - 16);
    c.closePath();
    c.fill();
    c.fillStyle = PALETTE.pineLight;
    c.beginPath();
    c.moveTo(t.x - 13 * t.size + sway, t.y - 26);
    c.lineTo(t.x + sway, t.y - 52 * t.size);
    c.lineTo(t.x + 13 * t.size + sway, t.y - 26);
    c.closePath();
    c.fill();
    // Hits left show as pale chop marks on the trunk.
    if (t.hits < 3) {
      c.fillStyle = 'rgba(232, 220, 200, 0.85)';
      c.fillRect(t.x - 4 * t.size, t.y - 4, 8 * t.size, 2);
    }
  }

  function drawRock(c, r) {
    c.save();
    c.translate(r.x, r.y);
    c.rotate(r.rot);
    c.fillStyle = PALETTE.rockDark;
    c.beginPath();
    c.ellipse(0, 2, 24 * r.size, 16 * r.size, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PALETTE.rock;
    c.beginPath();
    c.ellipse(-3, -3, 20 * r.size, 13 * r.size, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath();
    c.ellipse(-7, -7, 8 * r.size, 4 * r.size, -0.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawBush(c, b) {
    c.fillStyle = PALETTE.bushLeaf;
    c.beginPath();
    c.arc(b.x - 10, b.y, 14 * b.size, 0, Math.PI * 2);
    c.arc(b.x + 10, b.y, 14 * b.size, 0, Math.PI * 2);
    c.arc(b.x, b.y - 10, 15 * b.size, 0, Math.PI * 2);
    c.fill();
    if (b.hits > 0) {
      c.fillStyle = PALETTE.berry;
      for (const [dx, dy] of [[-12, -4], [4, -12], [12, 2], [-2, 6]]) {
        c.beginPath();
        c.arc(b.x + dx * b.size, b.y + dy * b.size, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  function drawMushroom(c, m) {
    c.fillStyle = PALETTE.mushroomStem;
    c.fillRect(m.x - 3 * m.size, m.y - 8 * m.size, 6 * m.size, 10 * m.size);
    c.fillStyle = PALETTE.mushroomCap;
    c.beginPath();
    c.arc(m.x, m.y - 8 * m.size, 11 * m.size, Math.PI, 0);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.arc(m.x - 4 * m.size, m.y - 12 * m.size, 2, 0, Math.PI * 2);
    c.arc(m.x + 4 * m.size, m.y - 10 * m.size, 1.6, 0, Math.PI * 2);
    c.fill();
  }

  function drawGrassTuft(c, g) {
    c.strokeStyle = PALETTE.fiber;
    c.lineWidth = 2;
    c.beginPath();
    for (const [dx, h] of [[-8, 14], [-3, 18], [3, 16], [8, 12]]) {
      c.moveTo(g.x + dx * g.size, g.y);
      c.lineTo(g.x + dx * g.size + 2, g.y - h * g.size);
    }
    c.stroke();
  }

  function drawFire(c, f, big) {
    const flick = Math.sin(f.t * 9) * 3 + Math.sin(f.t * 23) * 1.5;
    c.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      c.beginPath();
      c.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#3a2c1c';
    c.beginPath();
    c.ellipse(f.x, f.y, 16, 9, 0, 0, Math.PI * 2);
    c.fill();
    const h = big ? 34 : 26;
    c.fillStyle = PALETTE.fireEdge;
    c.beginPath();
    c.moveTo(f.x - 12, f.y);
    c.quadraticCurveTo(f.x - 8 + flick, f.y - h, f.x, f.y - h - 8 - flick);
    c.quadraticCurveTo(f.x + 8 - flick, f.y - h, f.x + 12, f.y);
    c.closePath();
    c.fill();
    c.fillStyle = PALETTE.fireMid;
    c.beginPath();
    c.moveTo(f.x - 8, f.y);
    c.quadraticCurveTo(f.x - 5, f.y - h * 0.6, f.x, f.y - h * 0.7);
    c.quadraticCurveTo(f.x + 5, f.y - h * 0.6, f.x + 8, f.y);
    c.closePath();
    c.fill();
    c.fillStyle = PALETTE.fireCore;
    c.beginPath();
    c.ellipse(f.x, f.y - 4, 4.5, 8 + flick * 0.4, 0, 0, Math.PI * 2);
    c.fill();
  }

  function drawRabbit(c, r, time) {
    const hop = Math.abs(Math.sin(r.hop)) * 3;
    // Shadow.
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(r.x, r.y + 8, 10, 4, 0, 0, Math.PI * 2);
    c.fill();
    // Body.
    c.fillStyle = '#a9805a';
    c.beginPath();
    c.ellipse(r.x, r.y - hop, 12, 8, 0, 0, Math.PI * 2);
    c.fill();
    // Head and ears.
    c.fillStyle = '#b8936d';
    c.beginPath();
    c.arc(r.x + 10, r.y - 4 - hop, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#a9805a';
    c.beginPath();
    c.ellipse(r.x + 8, r.y - 14 - hop, 2.5, 6, -0.3, 0, Math.PI * 2);
    c.ellipse(r.x + 12, r.y - 14 - hop, 2.5, 6, 0.3, 0, Math.PI * 2);
    c.fill();
    // Tail.
    c.fillStyle = '#e8dcc8';
    c.beginPath();
    c.arc(r.x - 12, r.y - 2 - hop, 3.5, 0, Math.PI * 2);
    c.fill();
  }

  function drawBoar(c, b, time) {
    const bob = Math.sin(b.phase) * 2;
    // Shadow.
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(b.x, b.y + 9, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    // Body: dark brown, bristled back.
    c.fillStyle = '#6b4a2f';
    c.beginPath();
    c.ellipse(b.x, b.y + bob, 24, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#4a3220';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = -2; i <= 2; i += 1) {
      c.moveTo(b.x + i * 9, b.y - 10 + bob);
      c.lineTo(b.x + i * 9, b.y - 16 + bob);
    }
    c.stroke();
    // Legs.
    c.fillStyle = '#4a3220';
    const legSwing = Math.sin(b.phase * 1.6) * 4;
    for (const [dx, s] of [[-14, 1], [-5, -1], [6, 1], [15, -1]]) {
      c.fillRect(b.x + dx - 2, b.y + 7 + bob, 4, 10 + legSwing * s);
    }
    // Head, snout and tusks.
    c.fillStyle = '#7a5638';
    c.beginPath();
    c.arc(b.x + 22, b.y - 4 + bob, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8a6a42';
    c.beginPath();
    c.ellipse(b.x + 30, b.y - 1 + bob, 6, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f2ede0';
    c.beginPath();
    c.moveTo(b.x + 26, b.y + 2 + bob);
    c.lineTo(b.x + 30, b.y - 4 + bob);
    c.lineTo(b.x + 32, b.y + 2 + bob);
    c.closePath();
    c.fill();
    // Eye.
    c.fillStyle = '#ffb03a';
    c.beginPath();
    c.arc(b.x + 24, b.y - 7 + bob, 2, 0, Math.PI * 2);
    c.fill();
    // Health bar when hurt.
    if (b.hp < BOAR.hp) {
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.fillRect(b.x - 20, b.y - 32 + bob, 40, 5);
      c.fillStyle = '#e5534b';
      c.fillRect(b.x - 20, b.y - 32 + bob, 40 * (b.hp / BOAR.hp), 5);
    }
  }

  function drawShelter(c, s) {
    // Two posts and an A-frame roof of lashed logs; a bedroll inside.
    c.fillStyle = '#5a4226';
    c.fillRect(s.x - 28, s.y - 18, 5, 20);
    c.fillRect(s.x + 23, s.y - 18, 5, 20);
    c.fillStyle = '#8a6a42';
    c.beginPath();
    c.moveTo(s.x - 34, s.y + 2);
    c.lineTo(s.x, s.y - 42);
    c.lineTo(s.x + 34, s.y + 2);
    c.closePath();
    c.fill();
    c.fillStyle = '#6e5232';
    c.beginPath();
    c.moveTo(s.x - 26, s.y + 2);
    c.lineTo(s.x, s.y - 34);
    c.lineTo(s.x + 26, s.y + 2);
    c.closePath();
    c.fill();
    c.fillStyle = '#a9805a';
    c.beginPath();
    c.ellipse(s.x, s.y - 4, 12, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3a2c1c';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(s.x - 34, s.y + 2);
    c.lineTo(s.x, s.y - 42);
    c.lineTo(s.x + 34, s.y + 2);
    c.stroke();
  }

  function drawWolf(c, w, time) {
    const bob = Math.sin(w.phase) * 2;
    c.fillStyle = PALETTE.wolfDark;
    // Tail.
    c.beginPath();
    c.moveTo(w.x - 14, w.y - 2 + bob);
    c.lineTo(w.x - 26, w.y - 10 + bob);
    c.lineTo(w.x - 24, w.y + 2 + bob);
    c.closePath();
    c.fill();
    // Body.
    c.fillStyle = PALETTE.wolf;
    c.beginPath();
    c.ellipse(w.x, w.y + bob, 22, 12, 0, 0, Math.PI * 2);
    c.fill();
    // Legs.
    c.fillStyle = PALETTE.wolfDark;
    const legSwing = Math.sin(w.phase * 1.6) * 4;
    for (const [dx, s] of [[-12, 1], [-4, -1], [6, 1], [13, -1]]) {
      c.fillRect(w.x + dx - 2, w.y + 6 + bob, 4, 10 + legSwing * s);
    }
    // Head.
    const dir = Math.sign(w.x - 0) || 1;
    c.fillStyle = PALETTE.wolf;
    c.beginPath();
    c.arc(w.x + 20 * dir, w.y - 6 + bob, 10, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(w.x + 14 * dir, w.y - 14 + bob);
    c.lineTo(w.x + 18 * dir, w.y - 22 + bob);
    c.lineTo(w.x + 22 * dir, w.y - 13 + bob);
    c.closePath();
    c.fill();
    // Snout and glowing eyes.
    c.fillStyle = PALETTE.wolfDark;
    c.beginPath();
    c.ellipse(w.x + 28 * dir, w.y - 4 + bob, 6, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff4b3e';
    c.beginPath();
    c.arc(w.x + 22 * dir, w.y - 9 + bob, 2.2, 0, Math.PI * 2);
    c.fill();
    // Health bar when hurt.
    if (w.hp < WOLF.hp) {
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.fillRect(w.x - 20, w.y - 34 + bob, 40, 5);
      c.fillStyle = '#e5534b';
      c.fillRect(w.x - 20, w.y - 34 + bob, 40 * (w.hp / WOLF.hp), 5);
    }
  }

  function drawPlayer(c, p, time) {
    const blink = p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) c.globalAlpha = 0.45;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    // Shadow.
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    c.fill();
    // Legs.
    c.fillStyle = '#4a3b2c';
    const legSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
    c.fillRect(p.x - 8, p.y + 4 + legSwing * 0.4, 6, 12);
    c.fillRect(p.x + 2, p.y + 4 - legSwing * 0.4, 6, 12);
    // Tunic.
    c.fillStyle = PALETTE.playerTunic;
    roundRect(c, p.x - 13, p.y - 12 + bob, 26, 20, 8);
    c.fill();
    // Belt.
    c.fillStyle = '#5a3d22';
    c.fillRect(p.x - 13, p.y + 2 + bob, 26, 4);
    // Head.
    c.fillStyle = PALETTE.playerSkin;
    c.beginPath();
    c.arc(p.x, p.y - 20 + bob, 11, 0, Math.PI * 2);
    c.fill();
    // Hat.
    c.fillStyle = PALETTE.playerHat;
    c.beginPath();
    c.ellipse(p.x, p.y - 26 + bob, 15, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(p.x, p.y - 27 + bob, 8, Math.PI, 0);
    c.closePath();
    c.fill();
    // Axe or spear: held out, swinging when swingT is fresh.
    const swing = p.swingT > 0 ? (1 - p.swingT / 0.38) * Math.PI * 0.9 : 0;
    const armAngle = p.facing + swing - 0.6;
    if (p.hasSpear) {
      const sx = p.x + Math.cos(armAngle) * 34;
      const sy = p.y - 4 + bob + Math.sin(armAngle) * 34;
      c.strokeStyle = '#7a5a34';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(p.x - Math.cos(armAngle) * 14, p.y - 4 + bob - Math.sin(armAngle) * 14);
      c.lineTo(sx, sy);
      c.stroke();
      c.fillStyle = '#c8ccd4';
      c.beginPath();
      c.moveTo(sx + Math.cos(armAngle) * 10, sy + Math.sin(armAngle) * 10);
      c.lineTo(sx + Math.cos(armAngle + 2.5) * 6, sy + Math.sin(armAngle + 2.5) * 6);
      c.lineTo(sx + Math.cos(armAngle - 2.5) * 6, sy + Math.sin(armAngle - 2.5) * 6);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
      return;
    }
    const hx = p.x + Math.cos(armAngle) * 22;
    const hy = p.y - 4 + bob + Math.sin(armAngle) * 22;
    c.strokeStyle = '#7a5a34';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(p.x + 8, p.y - 2 + bob);
    c.lineTo(hx, hy);
    c.stroke();
    c.fillStyle = '#c8ccd4';
    c.beginPath();
    c.arc(hx, hy, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#9a9ea8';
    c.beginPath();
    c.arc(hx, hy, 4, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  }

  function drawIcon(c, key, x, y) {
    c.save();
    c.translate(x, y);
    if (key === 'wood') {
      c.fillStyle = '#8a6a42';
      c.fillRect(-8, -3, 16, 6);
      c.fillStyle = '#6e5232';
      c.fillRect(-8, -3, 4, 6);
      c.strokeStyle = '#5a4226';
      c.beginPath();
      c.arc(8, 0, 3, -Math.PI / 2, Math.PI / 2);
      c.stroke();
    } else if (key === 'stone') {
      c.fillStyle = PALETTE.rock;
      c.beginPath();
      c.ellipse(0, 1, 9, 7, 0, 0, Math.PI * 2);
      c.fill();
    } else if (key === 'fiber') {
      c.strokeStyle = PALETTE.fiber;
      c.lineWidth = 2;
      for (const dx of [-5, 0, 5]) {
        c.beginPath();
        c.moveTo(dx, 6);
        c.lineTo(dx + 2, -7);
        c.stroke();
      }
    } else if (key === 'berry') {
      c.fillStyle = PALETTE.berry;
      c.beginPath();
      c.arc(-4, 2, 4.5, 0, Math.PI * 2);
      c.arc(4, -1, 4.5, 0, Math.PI * 2);
      c.fill();
    } else if (key === 'mushroom') {
      c.fillStyle = PALETTE.mushroomCap;
      c.beginPath();
      c.arc(0, -2, 8, Math.PI, 0);
      c.closePath();
      c.fill();
      c.fillStyle = PALETTE.mushroomStem;
      c.fillRect(-2.5, -2, 5, 8);
    } else if (key === 'meat') {
      c.fillStyle = '#b0503c';
      c.beginPath();
      c.ellipse(0, 0, 9, 6, 0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8dcc8';
      c.beginPath();
      c.arc(7, -4, 3, 0, Math.PI * 2);
      c.fill();
    } else if (key === 'meal') {
      c.fillStyle = '#d8b25a';
      c.beginPath();
      c.ellipse(0, 2, 10, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#8a5a2e';
      c.beginPath();
      c.arc(-3, -1, 2.5, 0, Math.PI * 2);
      c.arc(3, 0, 2.5, 0, Math.PI * 2);
      c.fill();
    } else if (key === 'roast') {
      c.fillStyle = '#a3542e';
      c.beginPath();
      c.ellipse(0, 0, 9, 6, 0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8dcc8';
      c.beginPath();
      c.arc(8, -5, 2.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#e8dcc8';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(8, -5);
      c.lineTo(11, -8);
      c.stroke();
    }
    c.restore();
  }

  function drawBar(c, x, y, w, h, frac, color, label, valueText) {
    c.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(c, x, y, w, h, h / 2);
    c.fill();
    c.fillStyle = color;
    if (frac > 0) {
      roundRect(c, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
      c.fill();
    }
    c.fillStyle = PALETTE.hudText;
    c.font = `bold 13px ${FONT}`;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(label, x + 8, y + h / 2 + 0.5);
    c.textAlign = 'right';
    c.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  }

  function drawHUD(c, state, world, screen) {
    const p = state.player;
    // Top-left panel: health, hunger, thirst, stamina, day.
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, 16, 14, 300, 150, 12);
    c.fill();
    drawBar(c, 30, 26, 272, 22, p.hp / PLAYER.maxHp, PALETTE.barHp, '♥ Health', `${Math.ceil(p.hp)}`);
    drawBar(c, 30, 54, 272, 22, p.hunger / PLAYER.maxHunger, PALETTE.barHunger, '🍖 Hunger', `${Math.ceil(p.hunger)}`);
    drawBar(c, 30, 82, 272, 22, p.thirst / PLAYER.maxThirst, '#4aa3df', '💧 Thirst', `${Math.ceil(p.thirst)}`);
    drawBar(c, 30, 110, 272, 22, p.stamina / PLAYER.maxStamina, '#7bc96f', '⚡ Stamina', `${Math.ceil(p.stamina)}`);
    c.fillStyle = PALETTE.hudText;
    c.font = `bold 16px ${FONT}`;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`Day ${state.day} — ${world.phaseName()}`, 30, 142);
    // Day dial: sun/moon arc, tucked into the panel's right end.
    const t = state.clock / DAY_LENGTH;
    const angle = Math.PI * (1 - t);
    const cx = 278;
    const cy = 142;
    c.strokeStyle = 'rgba(242,237,224,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, 13, Math.PI, 0);
    c.stroke();
    const sx = cx + Math.cos(angle) * 13;
    const sy = cy - Math.sin(angle) * 13;
    c.fillStyle = world.isNight() ? '#dfe6ff' : '#ffd23f';
    c.beginPath();
    c.arc(sx, sy, 5, 0, Math.PI * 2);
    c.fill();
    if (world.isNight()) {
      c.fillStyle = 'rgba(16, 20, 16, 0.9)';
      c.beginPath();
      c.arc(sx + 2.5, sy - 1.5, 4, 0, Math.PI * 2);
      c.fill();
    }

    // Score, top right.
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, VIEW.width - 216, 14, 200, 54, 12);
    c.fill();
    c.fillStyle = PALETTE.hudText;
    c.font = `bold 18px ${FONT}`;
    c.textAlign = 'right';
    c.fillText(`Score ${state.score}`, VIEW.width - 30, 34);
    c.font = `13px ${FONT}`;
    c.fillStyle = PALETTE.hudMuted;
    c.fillText(`Gathered ${state.gathered} · Wolves ${state.wolvesSlain}`, VIEW.width - 30, 56);

    // Minimap, under the score: the pond, fires, wolves and you.
    const mmX = VIEW.width - 216;
    const mmY = 78;
    const mmW = 200;
    const mmH = 125;
    const mmSx = mmW / WORLD.width;
    const mmSy = mmH / WORLD.height;
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, mmX, mmY, mmW, mmH, 12);
    c.fill();
    c.save();
    c.beginPath();
    roundRect(c, mmX + 4, mmY + 4, mmW - 8, mmH - 8, 8);
    c.clip();
    c.fillStyle = '#4a6b3a';
    c.fillRect(mmX + 4, mmY + 4, mmW - 8, mmH - 8);
    const pond = state.pond;
    c.fillStyle = '#3f7d8c';
    c.beginPath();
    c.ellipse(mmX + 4 + pond.x * mmSx, mmY + 4 + pond.y * mmSy, pond.rx * mmSx, pond.ry * mmSy, 0, 0, Math.PI * 2);
    c.fill();
    for (const f of state.fires) {
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(mmX + 4 + f.x * mmSx, mmY + 4 + f.y * mmSy, 4, 0, Math.PI * 2);
      c.fill();
    }
    for (const w of state.wolves) {
      c.fillStyle = '#ff4b3e';
      c.beginPath();
      c.arc(mmX + 4 + w.x * mmSx, mmY + 4 + w.y * mmSy, 3, 0, Math.PI * 2);
      c.fill();
    }
    for (const b of state.boars) {
      c.fillStyle = '#e8a13c';
      c.beginPath();
      c.arc(mmX + 4 + b.x * mmSx, mmY + 4 + b.y * mmSy, 3, 0, Math.PI * 2);
      c.fill();
    }
    for (const s of state.shelters) {
      c.fillStyle = '#ffd23f';
      c.fillRect(mmX + 4 + s.x * mmSx - 3, mmY + 4 + s.y * mmSy - 3, 6, 6);
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(mmX + 4 + p.x * mmSx, mmY + 4 + p.y * mmSy, 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(mmX + 4 + p.x * mmSx, mmY + 4 + p.y * mmSy, 6, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Objectives, left under the vitals panel.
    const objH = 30 + state.objectives.length * 20;
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, 16, 176, 300, objH, 12);
    c.fill();
    c.fillStyle = PALETTE.hudText;
    c.font = `bold 13px ${FONT}`;
    c.textAlign = 'left';
    c.fillText(`Objectives — ${state.objectivesDone}/${state.objectives.length} (+40 each)`, 30, 194);
    c.font = `13px ${FONT}`;
    state.objectives.forEach((o, i) => {
      c.fillStyle = o.done ? '#9be37a' : PALETTE.hudMuted;
      c.fillText(`${o.done ? '✓' : '○'} ${o.text}`, 30, 216 + i * 20);
    });

    // Hotbar, bottom centre.
    const keys = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'meat', 'meal', 'roast'];
    const slot = 62;
    const barW = keys.length * slot + 10;
    const bx = (VIEW.width - barW) / 2;
    const by = VIEW.height - 66;
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, bx, by, barW, 54, 12);
    c.fill();
    keys.forEach((key, i) => {
      const x = bx + 5 + i * slot + slot / 2;
      c.fillStyle = PALETTE.hudMuted;
      c.font = `10px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(ITEM_LABELS[key], x, by + 11);
      drawIcon(c, key, x, by + 28);
      c.fillStyle = state.inv[key] > 0 ? PALETTE.hudText : PALETTE.hudMuted;
      c.font = `bold 13px ${FONT}`;
      c.fillText(String(state.inv[key]), x, by + 47);
    });

    // Craft hints, bottom left.
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, 16, VIEW.height - 172, 320, 158, 12);
    c.fill();
    c.fillStyle = PALETTE.hudText;
    c.font = `bold 13px ${FONT}`;
    c.textAlign = 'left';
    c.fillText('Build & cook', 30, VIEW.height - 154);
    c.font = `12px ${FONT}`;
    c.fillStyle = PALETTE.hudMuted;
    const lines = [
      '[1] Campfire — 5 wood, 3 stone',
      '[2] Log wall — 4 wood',
      '[3] Torch — 2 wood, 1 fibre',
      '[5] Spear — 3 wood, 2 fibre' + (state.player.hasSpear ? ' ✓' : ''),
      '[6] Shelter — 8 wood, 2 fibre' + (state.shelters.length > 0 ? ' ✓' : ''),
      '[4] Cook stew / roast at a fire · [F] Eat',
      '[Q] Drink at the pond · [Shift] Sprint · [M] Mute',
    ];
    lines.forEach((line, i) => c.fillText(line, 30, VIEW.height - 134 + i * 18));

    // Rain: a pill at the top, and the cold warning stays off while sheltered.
    const warm = world.nearFire(p.x, p.y, 210) || world.nearShelter(p.x, p.y, 130);
    if (state.weather.raining) {
      c.fillStyle = 'rgba(10,16,36,0.6)';
      roundRect(c, VIEW.width / 2 - 130, 14, 260, 30, 10);
      c.fill();
      c.fillStyle = '#8ecae6';
      c.font = `bold 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('🌧 Rain — thirst is quenching', VIEW.width / 2, 30);
    }

    // Cold warning at night away from fire or shelter.
    if (world.isNight() && !warm) {
      c.fillStyle = 'rgba(10,16,36,0.6)';
      roundRect(c, VIEW.width / 2 - 150, state.weather.raining ? 50 : 14, 300, 30, 10);
      c.fill();
      c.fillStyle = '#9fc4ff';
      c.font = `bold 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('❄ Freezing — get to a campfire or shelter!', VIEW.width / 2, (state.weather.raining ? 50 : 14) + 16);
    }

    // Thirst warning: the pond is the only water.
    if (p.thirst < 25) {
      const wy = (world.isNight() && !warm ? 50 : 14) + (state.weather.raining ? 36 : 0);
      c.fillStyle = 'rgba(10,16,36,0.6)';
      roundRect(c, VIEW.width / 2 - 150, wy, 300, 30, 10);
      c.fill();
      c.fillStyle = '#8ecae6';
      c.font = `bold 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText('💧 Thirsty — drink at the pond (Q)', VIEW.width / 2, wy + 16);
    }

    // Toasts, bottom right above the hotbar.
    c.textAlign = 'right';
    state.toasts.forEach((toast, i) => {
      c.globalAlpha = Math.min(1, toast.life);
      c.fillStyle = PALETTE.hudText;
      c.font = `14px ${FONT}`;
      c.fillText(toast.text, VIEW.width - 20, VIEW.height - 84 - i * 22);
    });
    c.globalAlpha = 1;

    // Low-health vignette.
    if (p.hp < 30 && screen === SCREEN_PLAY) {
      const pulse = 0.12 + 0.08 * Math.sin(Date.now() / 300);
      const grad = c.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75);
      grad.addColorStop(0, 'rgba(180,30,20,0)');
      grad.addColorStop(1, `rgba(180,30,20,${pulse})`);
      c.fillStyle = grad;
      c.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawTitle(c, state, best) {
    c.fillStyle = 'rgba(8, 14, 10, 0.55)';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.fillStyle = PALETTE.hudPanel;
    roundRect(c, VIEW.width / 2 - 330, 110, 660, 460, 18);
    c.fill();
    c.textAlign = 'center';
    c.fillStyle = '#ffd23f';
    c.font = `bold 64px ${FONT}`;
    c.fillText('EMBERFALL', VIEW.width / 2, 190);
    c.fillStyle = PALETTE.hudText;
    c.font = `20px ${FONT}`;
    c.fillText('Survive the wilds — one day at a time', VIEW.width / 2, 226);
    c.fillStyle = PALETTE.hudMuted;
    c.font = `15px ${FONT}`;
    const lines = [
      'Gather wood, stone and berries by day. Build a campfire before dusk.',
      'Hunt rabbits, drink at the pond, and craft a spear for longer reach.',
      'Boars charge by day — slay one for meat. Rain quenches your thirst.',
      'Build a shelter to rest warm through the night; beware the blood moon.',
      'Wolves hunt at night — your axe, your walls and your fire keep you alive.',
      'Eat to stay fed, stay warm, and see how many days you can last.',
      '',
      'Move: WASD / arrows · Chop & gather: click or E · Swing: Space · Sprint: Shift',
      'Build: 1 campfire · 2 wall · 3 torch · 5 spear · 6 shelter · Cook: 4 (at a fire)',
      'Eat: F · Drink at the pond: Q · Pause: P',
    ];
    lines.forEach((line, i) => c.fillText(line, VIEW.width / 2, 268 + i * 24));
    const blink = Math.floor(Date.now() / 600) % 2 === 0;
    if (blink) {
      c.fillStyle = '#ffd23f';
      c.font = `bold 20px ${FONT}`;
      c.fillText('Press Space or click to begin', VIEW.width / 2, 514);
    }
    if (best > 0) {
      c.fillStyle = PALETTE.hudMuted;
      c.font = `14px ${FONT}`;
      c.fillText(`Best score: ${best}`, VIEW.width / 2, 548);
    }
  }

  function drawPaused(c) {
    c.fillStyle = 'rgba(8, 14, 10, 0.6)';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.fillStyle = PALETTE.hudText;
    c.textAlign = 'center';
    c.font = `bold 44px ${FONT}`;
    c.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
    c.font = `17px ${FONT}`;
    c.fillStyle = PALETTE.hudMuted;
    c.fillText('Press P to carry on — the wolves wait for no one', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  function drawOver(c, state, best) {
    c.fillStyle = 'rgba(8, 10, 14, 0.72)';
    c.fillRect(0, 0, VIEW.width, VIEW.height);
    c.textAlign = 'center';
    c.fillStyle = '#ff8a7a';
    c.font = `bold 52px ${FONT}`;
    c.fillText('The wilds claim another', VIEW.width / 2, 250);
    c.fillStyle = PALETTE.hudText;
    c.font = `22px ${FONT}`;
    c.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} — score ${state.score}`, VIEW.width / 2, 300);
    c.font = `16px ${FONT}`;
    c.fillStyle = PALETTE.hudMuted;
    c.fillText(`Gathered ${state.gathered} · Wolves beaten ${state.wolvesSlain} · Boars beaten ${state.boarsSlain} · Rabbits hunted ${state.rabbitsSlain} · Best ${Math.max(best, state.score)}`, VIEW.width / 2, 334);
    c.fillText(`Objectives done ${state.objectivesDone}/${state.objectives.length}`, VIEW.width / 2, 362);
    const blink = Math.floor(Date.now() / 600) % 2 === 0;
    if (blink) {
      c.fillStyle = '#ffd23f';
      c.font = `bold 20px ${FONT}`;
      c.fillText('Press Enter to try again', VIEW.width / 2, 400);
    }
  }

  function draw(state, world, screen, best) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    const cam = camera(state);
    const time = state.clock + state.day * DAY_LENGTH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
    ctx.translate(-cam.x, -cam.y);

    // Ground.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(cam.x - 4, cam.y - 4, VIEW.width + 8, VIEW.height + 8);
    // Dirt patches.
    ctx.fillStyle = 'rgba(79, 122, 62, 0.45)';
    for (let i = 0; i < 26; i += 1) {
      const px = ((i * 733) % WORLD.width);
      const py = ((i * 389) % WORLD.height);
      ctx.beginPath();
      ctx.ellipse(px, py, 46 + (i % 5) * 10, 26 + (i % 3) * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass blades and flowers.
    ctx.strokeStyle = PALETTE.grassLight;
    ctx.lineWidth = 1.5;
    for (const b of state.blades) {
      if (b.x < cam.x - 20 || b.x > cam.x + VIEW.width + 20 || b.y < cam.y - 20 || b.y > cam.y + VIEW.height + 20) continue;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + 2, b.y - 7 * b.s);
      ctx.stroke();
    }
    for (const f of state.flowers) {
      if (f.x < cam.x - 20 || f.x > cam.x + VIEW.width + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW.height + 20) continue;
      ctx.fillStyle = f.c < 0.33 ? '#e8a13c' : f.c < 0.66 ? '#d97ba8' : '#f2ede0';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pond.
    const pond = state.pond;
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - 30, pond.y - 20, 60, 18, -0.3, 0, Math.PI * 2);
    ctx.stroke();

    // Everything that stands on the ground, painted back to front.
    const drawables = [];
    for (const t of state.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, time) });
    for (const r of state.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r) });
    for (const b of state.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b) });
    for (const m of state.mushrooms) drawables.push({ y: m.y, fn: () => drawMushroom(ctx, m) });
    for (const g of state.grassTufts) drawables.push({ y: g.y, fn: () => drawGrassTuft(ctx, g) });
    for (const w of state.walls) {
      drawables.push({
        y: w.y, fn: () => {
          ctx.fillStyle = PALETTE.wallDark;
          ctx.fillRect(w.x - 30, w.y - 22, 60, 30);
          ctx.fillStyle = PALETTE.wall;
          for (let i = 0; i < 3; i += 1) {
            ctx.fillRect(w.x - 28, w.y - 20 + i * 9, 56, 7);
          }
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(w.x - 30, w.y - 22, 60, 3);
        },
      });
    }
    for (const t of state.torches) {
      drawables.push({
        y: t.y, fn: () => {
          ctx.strokeStyle = '#5a4226';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(t.x, t.y - 26);
          ctx.stroke();
          drawFire(ctx, { x: t.x, y: t.y - 26, t: t.t }, false);
        },
      });
    }
    for (const f of state.fires) drawables.push({ y: f.y, fn: () => drawFire(ctx, f, true) });
    for (const s of state.shelters) drawables.push({ y: s.y, fn: () => drawShelter(ctx, s) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, time) });
    for (const b of state.boars) drawables.push({ y: b.y, fn: () => drawBoar(ctx, b, time) });
    for (const r of state.rabbits) drawables.push({ y: r.y, fn: () => drawRabbit(ctx, r, time) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    // Particles and floating text.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = `bold 14px ${FONT}`;
    for (const f of state.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Night: darkness, then warm light pools around the player, fires and torches.
    const dark = world.darkness();
    if (dark > 0) {
      ctx.fillStyle = `rgba(10, 16, 36, ${dark * 0.62})`;
      ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
      // Stars.
      if (dark > 0.5) {
        ctx.fillStyle = `rgba(255,255,255,${(dark - 0.5) * 1.4})`;
        for (let i = 0; i < 60; i += 1) {
          const sx = ((i * 977) % WORLD.width);
          const sy = ((i * 571) % WORLD.height);
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
      // Moon, clear of the HUD panels (score above, minimap to its right).
      // A blood moon runs red.
      ctx.fillStyle = state.bloodMoon ? '#e0533d' : '#e8ecff';
      ctx.beginPath();
      ctx.arc(cam.x + VIEW.width - 330, cam.y + 90, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(10,16,36,${dark})`;
      ctx.beginPath();
      ctx.arc(cam.x + VIEW.width - 320, cam.y + 82, 22, 0, Math.PI * 2);
      ctx.fill();
      // Light pools, cut out of the dark with destination-out on a scratch pass is
      // expensive; instead paint additive glows over the dark.
      ctx.globalCompositeOperation = 'lighter';
      const glow = (x, y, r, a) => {
        const g = ctx.createRadialGradient(x, y, 4, x, y, r);
        g.addColorStop(0, `rgba(255, 170, 60, ${a})`);
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      glow(state.player.x, state.player.y, 130, 0.28);
      for (const f of state.fires) glow(f.x, f.y - 10, 240, 0.5);
      for (const t of state.torches) glow(t.x, t.y - 20, 150, 0.4);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Dusk tint.
    if (world.isDusk()) {
      ctx.fillStyle = 'rgba(255, 120, 40, 0.07)';
      ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
    }

    // Rain: a grey wash and slanted streaks that fall with the clock.
    if (state.weather.raining) {
      ctx.fillStyle = 'rgba(120, 130, 150, 0.10)';
      ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
      ctx.strokeStyle = 'rgba(200, 220, 240, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 90; i += 1) {
        const rx = cam.x + ((i * 137 + time * 700) % (VIEW.width + 40)) - 20;
        const ry = cam.y + ((i * 251 + time * 1150) % (VIEW.height + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
      }
      ctx.stroke();
    }

    ctx.restore();

    // Screen-space overlays.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(ctx, state, world, screen);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best);

    // Screen-reader status line is updated by main.js; nothing to draw here.
  }

  return { draw, resize };
}
