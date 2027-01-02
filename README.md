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

## Run locally

Serve `public/` with a static server, for example `python3 -m http.server 8080 --directory public`. Open [localhost:8080](http://localhost:8080) in a WebGL browser. The game loads Three.js and fonts from CDNs. All sound is generated in the browser.

## Gameplay checks

With Node.js, Playwright and Chromium installed, run `node tests/playability.cjs`. Optionally set `CHROME_BIN` to your Chromium executable. The tests load the same CDN modules as the game.

## Deploy

Served by a Cloudflare Worker with static assets (`wrangler.jsonc` + `src/worker.js`). Deploy with:

```bash
npx wrangler deploy
```
