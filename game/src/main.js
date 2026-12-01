// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=start|day|build|night (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOAR_DIE, EVENT_CHOP, EVENT_COOK, EVENT_CRAFT, EVENT_DAWN, EVENT_DRINK, EVENT_EAT, EVENT_GROWL, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_RAIN, EVENT_WOLF_DIE } from './world.js';
import {
  ACTION_CONFIRM, ACTION_COOK, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_CRAFT_SPEAR, ACTION_CRAFT_TORCH, ACTION_CRAFT_WALL,
  ACTION_DRINK, ACTION_EAT, ACTION_MUTE, ACTION_PAUSE, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dusk.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.gameOver();
    announce(`Game over. You survived ${world.state.day} day${world.state.day === 1 ? '' : 's'}. Score ${world.state.score}. Best ${best}.`);
  }

  function react(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_WOLF_DIE) audio.wolfDie();
    if (events & EVENT_BOAR_DIE) audio.boarDie();
    if (events & EVENT_RAIN) audio.rain();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_COOK) audio.cook();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_DRINK) audio.drink();
    if (events & EVENT_GROWL) audio.growl();
    if (events & EVENT_DAWN) {
      audio.chime();
      announce(`Day ${world.state.day} dawns.`);
    }
    if (events & EVENT_NIGHT) {
      audio.nightfall();
      announce(world.isBloodMoon() ? 'Blood moon rises. The pack hunts in force.' : 'Night falls. Wolves are hunting.');
    }
    if (events & EVENT_OVER) endGame();
  }

  function step() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;

    const move = input.move();
    const swing = input.takeSwing() || input.swingIsHeld();
    const cam = { x: 0, y: 0 };
    // Mouse aim in world coordinates: the camera centres on the player.
    const px = world.state.player.x;
    const py = world.state.player.y;
    cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, px - VIEW.width / 2));
    cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, py - VIEW.height / 2));
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW.width / rect.width;
    const scaleY = VIEW.height / rect.height;
    const aimX = input.mouse.inside ? cam.x + input.mouse.x * scaleX : undefined;
    const aimY = input.mouse.inside ? cam.y + input.mouse.y * scaleY : undefined;

    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      swing,
      sprint: input.sprint(),
      eat: Boolean(actions & ACTION_EAT),
      drink: Boolean(actions & ACTION_DRINK),
      craft: actions & ACTION_CRAFT_FIRE ? 'campfire' : actions & ACTION_CRAFT_WALL ? 'wall' : actions & ACTION_CRAFT_TORCH ? 'torch' : actions & ACTION_CRAFT_SPEAR ? 'spear' : actions & ACTION_CRAFT_SHELTER ? 'shelter' : null,
      cook: Boolean(actions & ACTION_COOK),
      aimX,
      aimY,
    });
    // Fire crackle near a campfire.
    if (world.nearFire(px, py, 220) && world.state.crackleTimer <= 0) {
      world.state.crackleTimer = 0.4 + Math.random() * 0.8;
      audio.crackle();
    }
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
      // Title, pause and game-over screens need only one step per frame: the step
      // consumes the queued actions, and the world does not advance there.
      if (screen === SCREEN_TITLE || screen === SCREEN_PAUSED || screen === SCREEN_OVER) break;
    }
    renderer.draw(world.state, world, screen, best);
  }

  // Clicking the title screen starts the game too.
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
