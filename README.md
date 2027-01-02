# Pipsqueak Peril

A glossy miniature toy-diorama 3D brawler. You're Subject 007, a guinea pig escaping a lab across four sectors of security robots.

**Play:** https://pipsqueak-peril.shafe.dev (`ps-peril.shafe.dev` redirects here)

- Switch anytime between **First-Person** and **3rd-Person Diorama** camera (`V` or the HUD toggle)
- Punch combos, a stunning shout, dash, jump, and mid-air belly flop
- Medical syringes grant temporary powers; pills grant XP; amber Rx bottles and IV pouches restore health
- Punch red H₂ flammable cylinders and ice-blue LN₂ cryo canisters into swarms of lab techs, wheeled interns, bio-wasps, and breaching Hazmat Heavies
- Four diorama lab sectors with walk-through cleanroom double doors, mutations between waves, persistent seed upgrades, and Dr. Autoclave in Sector 04

## Controls

- **Desktop** — Move with WASD, aim with the mouse, and click or hold to punch. Right-click or press Q to stun, Shift to dash, Space to jump, C in midair to belly flop, and V to toggle 1st/3rd-person view. Press P or Esc to pause. Choose mutations with 1–3.
- **Touch** — Drag on the left to move and on the right to aim. Hold Punch and slide that thumb to aim while attacking. Tap Jump before Flop.
- The crosshair turns gold when a robot is in reach. Red arrows warn about attacks outside your view. Gold arrows help you find the last few robots in a wave.

## Run it locally

```bash
npm run dev        # http://localhost:8080, or PORT=9000 npm run dev
```

This needs Node.js 22 or later and nothing else. There is no build step: the browser loads the files in `public/` as they are, plus Three.js and the fonts from CDNs. All sound is generated in the browser.

## How it is put together

`public/index.html` starts `js/main.js`, which sets everything up and starts the frame loop in `js/loop.js`. Inside `public/js/`:

- `config/`: sectors, waves, robot stats, syringes, mutations and permanent upgrades, as plain data.
- `game/`: the rules. `game.js` takes a run from screen to screen and sector to sector, `waves.js` decides which robots come and when a sector is over, `rewards.js` decides what a kill earns, `blasts.js` decides what an explosion hits, and `clock.js` moves time.
- `player/`: how the guinea pig moves, attacks, gets hurt and uses syringe powers.
- `entities/`: the robots, and everything that flies, drops or explodes. `enemy.js` is what all robots share, including how they die. How they move and attack is in `walker.js`, `drone.js` (the bio-wasps) and `boss.js`.
- `world/`: the arena with its room, furniture, exit doors and collision.
- `ui/`: everything on the page around the 3D view, such as the HUD, cards, menus, pause and end screen.
- `render/`: textures, materials, effects, paws, cameras and post-processing.
- `title/`: the title screen.
- `input/`: mouse, keyboard and touch.
- `audio/`: sound effects and music.

Two things to keep in mind:

- `game/`, `player/`, `entities/` and `world/` never touch page elements or the WebGL renderer. They ask `ui/` and `render/` instead, and `npm run lint` checks it. That is why the game can be played in tests without a browser.
- `save.js` keeps progress in the browser's localStorage. Players have saves from earlier versions, so its key stays, and new fields need a default there.

## Tests

```bash
npm install
npm test               # everything, in about 20 seconds
npm run test:logic     # only the tests that need no browser, in about 3 seconds
npm run lint           # npm run format fixes what it says about formatting
```

`tests/logic/` plays the game in Node: collision, saves, waves, combat, and a bot that plays whole runs while every frame is checked for robots that nobody can get rid of. `tests/browser/` plays the real page in the installed Chrome, or in the browser that `CHROME_BIN` points to. GitHub runs all of it for every pull request.

In the browser's console, `__wheek` is the running game. For example, `__wheek.sim(10)` plays the next ten seconds at once.

## Deploy

Merging to `main` does not publish anything. From an up-to-date `main`:

```bash
npm run deploy
```

It runs the checks above and then `npx wrangler deploy`. The Cloudflare Worker in `src/worker.js`, configured in `wrangler.jsonc`, serves `public/` and redirects the game's older addresses.
