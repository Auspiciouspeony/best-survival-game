// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window. The world is bigger than the screen and the
// camera follows the player, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 3200, height: 2000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one full day/night cycle. Day 0-90, dusk 90-105, night 105-150. */
export const DAY_LENGTH = 150;
export const DUSK_START = 90;
export const NIGHT_START = 105;

export const PLAYER = {
  radius: 16,
  speed: 235,
  /** Reach of the axe swing, in world units. */
  reach: 88,
  /** Seconds between axe swings. */
  swingTime: 0.38,
  /** Seconds of mercy after a wolf bite. */
  invulnerable: 0.9,
  maxHp: 100,
  maxHunger: 100,
  maxThirst: 100,
  maxStamina: 100,
  /** Sprint (Shift) speed multiplier while stamina lasts. */
  sprintMultiplier: 1.45,
};

/** Hunger drains 100 points over this many seconds; a day is 150 s. */
export const HUNGER_DRAIN_SECONDS = 260;
/** Thirst drains 100 points over this many seconds; drink at the pond (Q). */
export const THIRST_DRAIN_SECONDS = 300;
/** Health lost per second while starving, while thirsty, and while freezing at night away from fire. */
export const STARVE_DPS = 2.5;
export const THIRST_DPS = 2;
export const COLD_DPS = 1.2;
/** Stamina: drained per second while sprinting, regained per second otherwise. */
export const STAMINA_DRAIN = 28;
export const STAMINA_REGEN = 16;
/** Health regained per second near a campfire while fed. */
export const FIRE_REGEN = 3;

export const WOLF = {
  radius: 15,
  hp: 60,
  speed: 185,
  speedPerNight: 12,
  biteDamage: 10,
  biteCooldown: 1.1,
  axeDamage: 34,
};

/** Rabbits: daytime prey. One axe hit kills one; it drops meat. */
export const RABBIT = {
  radius: 10,
  hp: 20,
  wanderSpeed: 55,
  fleeSpeed: 205,
  /** Player distance that makes a rabbit bolt. */
  fleeRadius: 140,
};

/** Boars: daytime game. They wander, charge when you come close, and drop meat. */
export const BOAR = {
  radius: 16,
  hp: 80,
  /** Chase speed when charging; wander speed the rest of the time. */
  speed: 195,
  wanderSpeed: 45,
  /** Player distance that makes a boar charge (day and dusk only). */
  aggroRadius: 190,
  biteDamage: 12,
  biteCooldown: 1.3,
  /** Score for slaying one. */
  score: 35,
  /** Meat a slain boar drops. */
  meat: 3,
};

/** Rain: while it falls, thirst is quenched and wolves hunt less. */
export const WEATHER = {
  /** Thirst restored per second of rain. */
  rainThirstPerSec: 4,
  /** Wolf spawn rate is multiplied by this while it rains. */
  rainWolfFactor: 0.5,
  /** Seconds before the first rain can start; each dry spell lasts 40–110 s. */
  firstRainMin: 45,
  dryMin: 40,
  dryMax: 110,
  /** A rain spell lasts 18–40 s. */
  rainMin: 18,
  rainMax: 40,
};

/** A crafted spear: longer reach and harder hits than the bare axe. */
export const SPEAR = {
  reach: 132,
  damage: 50,
};

/** What each resource gives, and how many axe hits / gathers it takes. */
export const RESOURCE = {
  tree: { hits: 3, yield: { wood: 3 } },
  rock: { hits: 3, yield: { stone: 2 } },
  bush: { hits: 1, yield: { berry: 2 }, regrow: 75 },
  mushroom: { hits: 1, yield: { mushroom: 1 } },
  grass: { hits: 1, yield: { fiber: 1 } },
};

/** Crafting recipes: key, name, cost, and what it makes. */
export const RECIPES = {
  campfire: { key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 } },
  wall: { key: '2', name: 'Log wall', cost: { wood: 4 } },
  torch: { key: '3', name: 'Torch', cost: { wood: 2, fiber: 1 } },
  spear: { key: '5', name: 'Spear', cost: { wood: 3, fiber: 2 } },
  shelter: { key: '6', name: 'Lean-to shelter', cost: { wood: 8, fiber: 2 } },
};

/** Food: what eating it does. Cooked at a campfire with key 4. */
export const FOOD = {
  berry: { hunger: 22, hp: 0, thirst: 8 },
  mushroom: { hunger: 14, hp: -3, thirst: 4 },
  stew: { hunger: 60, hp: 15, thirst: 10 },
  roast: { hunger: 35, hp: 5, thirst: 0 },
};

export const COUNTS = {
  trees: 46,
  rocks: 26,
  bushes: 22,
  mushrooms: 18,
  grassTufts: 26,
  rabbits: 5,
  boars: 3,
  flowers: 90,
  grassBlades: 260,
};

/** Milestone objectives: each pays a score bonus once, when its test first holds. */
export const OBJECTIVES = [
  { id: 'wood', text: 'Gather 10 wood', bonus: 40 },
  { id: 'fire', text: 'Build a campfire', bonus: 40 },
  { id: 'spear', text: 'Craft a spear', bonus: 40 },
  { id: 'shelter', text: 'Build a shelter', bonus: 40 },
  { id: 'meal', text: 'Cook a meal', bonus: 40 },
  { id: 'roast', text: 'Roast meat at a fire', bonus: 40 },
  { id: 'wolf', text: 'Slay a wolf', bonus: 40 },
  { id: 'rabbit', text: 'Hunt a rabbit', bonus: 40 },
  { id: 'boar', text: 'Slay a boar', bonus: 40 },
  { id: 'night', text: 'Survive your first night', bonus: 40 },
  { id: 'blood', text: 'Live through a blood moon', bonus: 40 },
  { id: 'day3', text: 'Reach Day 3', bonus: 40 },
  { id: 'day5', text: 'Reach Day 5', bonus: 40 },
];

export const PALETTE = {
  grass: '#5d8a4a',
  grassDark: '#4f7a3e',
  grassLight: '#6d9a58',
  dirt: '#8a6f4d',
  pond: '#3f7d8c',
  pondDeep: '#2f6a7a',
  treeTrunk: '#6b4a2f',
  pine: '#2e5d33',
  pineDark: '#24492a',
  pineLight: '#3a7040',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#d94f5c',
  bushLeaf: '#3f7038',
  mushroomCap: '#c65a3d',
  mushroomStem: '#e8dcc8',
  fiber: '#c9b458',
  playerTunic: '#c96f2e',
  playerSkin: '#e8b98a',
  playerHat: '#7a5a34',
  wolf: '#7a7d88',
  wolfDark: '#5b5e68',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2f',
  fireEdge: '#e63e1f',
  wall: '#8a6a42',
  wallDark: '#6e5232',
  hudPanel: 'rgba(16, 20, 16, 0.72)',
  hudText: '#f2ede0',
  hudMuted: '#c9c2ae',
  barHp: '#d94f4b',
  barHunger: '#e8a13c',
  night: '#0a1024',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
