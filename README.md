# Fernhollow — Survive the Vale

A top-down survival game built for make.fun's "Make the best survival game"
bounty. One survivor, one vale, and a day-night rhythm that decides what is
safe: gather wood, stone, berries and fibre by day, build a campfire before
dusk, craft a spear, raise log walls and a shelter, cook the meat you hunt,
and keep the wolves at bay when the moon rises. Boars charge by day, rabbits
flee, and a blood moon brings more wolves than one fire can hold back.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No network, no build step.

- Move: WASD / arrows · Sprint: Shift
- Gather: click or E · Swing: Space
- Build: 1 campfire · 2 log wall · 3 torch · 5 spear · 6 shelter · Cook: 4 at a fire
- Eat: F · Drink at the pond: Q · Pause: P · Mute: M

## Layout

- `game/src/config.js` — every tuning number and the palette
- `game/src/random.js` — the seeded generator behind the vale
- `game/src/world.js` — the vale, gathering, building, cooking, the clock
- `game/src/creatures.js` — wolves, boars and rabbits, and the player's swing
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — the vale, the firelight and the HUD
- `game/src/shots.js` — the staged scenes behind `?shot=`
- `game/src/audio.js` — small synthesized sounds, no audio files
- `game/src/main.js` — boot and the game loop
- `main.ts` — the entry program: copies the game and writes the dossier
- `screenshots/` — four real renders of the game, the first the cover
