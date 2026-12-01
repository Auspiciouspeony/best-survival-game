// Fernhollow — every number that tunes the game, in one place.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1900 };

// A full day is 150 seconds: long bright day, short dusk, long dangerous night.
export const DAY_LENGTH = 150;
export const PHASE = {
  dayEnd: 0.58, // fraction of the day that stays bright
  duskEnd: 0.68, // dusk runs dayEnd..duskEnd
  nightEnd: 0.96, // night runs duskEnd..nightEnd, then dawn
};

export const PLAYER = {
  radius: 20,
  speed: 205,
  sprintSpeed: 300,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrain: 100 / 240, // per second: about 4 minutes to empty
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 16, // per second while resting
  swingArc: 1.9, // radians of the axe/spear swing
  swingTime: 0.32, // seconds a swing lasts
  axeDamage: 14,
  spearDamage: 26,
  axeReach: 62,
  spearReach: 92,
};

// What a gather action yields, and how many hits a node takes.
export const GATHER = {
  tree: { hits: 3, yield: { wood: 2 }, name: 'Wood' },
  rock: { hits: 3, yield: { stone: 2 }, name: 'Stone' },
  bush: { hits: 1, yield: { berries: 3 }, name: 'Berries' },
  mushroom: { hits: 1, yield: { mushroom: 2 }, name: 'Mushroom' },
  fibre: { hits: 1, yield: { fibre: 2 }, name: 'Fibre' },
};

// Build recipes: key, name, cost, and what the build gives the player.
export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, hint: 'light + cook' },
  { key: '2', id: 'wall', name: 'Log wall', cost: { wood: 4 }, hint: 'blocks wolves' },
  { key: '3', id: 'torch', name: 'Torch', cost: { wood: 2, fibre: 1 }, hint: 'light that follows' },
  { key: '4', id: 'cook', name: 'Cook at fire', cost: { meat: 1 }, hint: 'roast +35 food' },
  { key: '5', id: 'spear', name: 'Spear', cost: { wood: 3, fibre: 2 }, hint: 'longer, harder swing' },
  { key: '6', id: 'shelter', name: 'Shelter', cost: { wood: 8, fibre: 2 }, hint: 'rest: heals at night' },
];

// Creatures: health, speed, damage, and what they drop.
export const CREATURES = {
  wolf: { hp: 34, speed: 132, damage: 9, meat: 2, score: 40, nightOnly: true },
  boar: { hp: 55, speed: 108, damage: 13, meat: 3, score: 50, nightOnly: false },
  rabbit: { hp: 10, speed: 168, damage: 0, meat: 1, score: 15, nightOnly: false },
};

// The objectives the HUD ticks off, in the order a player meets them.
export const OBJECTIVES = [
  { id: 'wood', text: 'Gather 10 wood' },
  { id: 'fire', text: 'Build a campfire' },
  { id: 'spear', text: 'Craft a spear' },
  { id: 'shelter', text: 'Build a shelter' },
  { id: 'roast', text: 'Cook a roast' },
  { id: 'wolf', text: 'Drive off a wolf' },
  { id: 'night', text: 'Survive your first night' },
  { id: 'day3', text: 'Reach Day 3' },
];

// Palette: warm painterly greens, amber firelight, cold night blues.
export const PALETTE = {
  grassA: '#5d8a3c',
  grassB: '#527f35',
  grassC: '#6b9a45',
  dirt: '#8a6b42',
  dirtDark: '#77592f',
  pond: '#3f7fa8',
  pondDeep: '#2f6488',
  wood: '#7a5230',
  woodLight: '#9c6b3f',
  leafDark: '#2f5d23',
  leaf: '#3e7a2e',
  leafLight: '#5a9a3a',
  pine: '#27522a',
  berry: '#c23b4e',
  hud: 'rgba(12, 20, 12, 0.78)',
  hudEdge: 'rgba(255, 235, 180, 0.25)',
  ink: '#f4ead2',
  inkDim: '#cfc4a4',
  gold: '#f2c14e',
  hp: '#e5484d',
  hunger: '#f08c1e',
  stamina: '#7ec850',
  night: '#0a1428',
};
