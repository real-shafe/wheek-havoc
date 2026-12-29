# Wheek Havoc

A campy first-person 3D roguelite. You're a guinea pig escaping a lab, punching your way through robot scientists.

**Play:** https://wheek-havoc.shafe.dev

- Punch combos, a stunning "Wheek" shout, dash, jump and belly flop
- Science vials grant temporary powers: angel wings, eye lasers, chain lightning, giant mode, popcorn hops, super speed, slow time
- Four sectors, mutations between waves, seeds that carry over between runs, and a boss: Dr. Autoclave

## Controls

- **Desktop** — Move with WASD, aim with the mouse and click or hold to punch. Right-click or press Q to shout, Shift to dash, Space to jump and C in midair to belly flop. Press P to pause or resume. Choose mutations with 1–3.
- **Touch** — Drag on the left to move and on the right to aim. Hold Punch and slide that thumb to aim while attacking. Tap Jump before Flop.
- The crosshair turns gold when a robot is in reach. Red arrows warn about attacks outside your view. Gold arrows help you find the last few robots in a wave.

## Run locally

Serve `public/` with a static server, for example `python3 -m http.server 8080 --directory public`. Open [localhost:8080](http://localhost:8080) in a WebGL browser. The game loads Three.js and fonts from CDNs. All sound is generated in the browser.

## Gameplay checks

With Node.js, Playwright and Chromium installed, run `node tests/playability.cjs`. Optionally set `CHROME_BIN` to your Chromium executable. The tests load the same CDN modules as the game.

The checks simulate quick taps, combos, movement, aerial abilities and touchscreen input. A scripted player clears the first wave by aiming, moving and punching. Later waves use accelerated damage and direct positioning at exits to check progression, the boss, seed banking and restart. Those checks do not measure difficulty.

## Deploy

Served by a Cloudflare Worker with static assets (`wrangler.jsonc`). Deploy with:

```bash
npx wrangler deploy
```
