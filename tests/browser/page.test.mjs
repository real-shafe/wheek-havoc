// Plays the real page in Chrome: mouse, keyboard and touch, and every screen of a run.
// Nothing comes from the network. Set CHROME_BIN to use another browser than the installed Chrome.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const { CHROME_BIN } = process.env;
let browser;

before(async () => {
  browser = await chromium.launch({
    ...(CHROME_BIN ? { executablePath: CHROME_BIN } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'], // for computers without a graphics card
  });
});
after(() => browser?.close());

// Opens the game, lets the test play, and fails on any error in the page or file that is missing.
async function visit(play, { width = 1024, height = 640, touch = false, realTime = false } = {}) {
  const page = await browser.newPage({ hasTouch: touch, viewport: { width, height } });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.stack));
  page.on('response', (response) => response.ok() || problems.push(`${response.status()} ${response.url()}`));
  const serve = (route, path) => route.fulfill(existsSync(ROOT + path) ? { path: ROOT + path } : { status: 404 });
  await page.route('http://localhost/**', (route) => {
    const { pathname } = new URL(route.request().url());
    return serve(route, `public${pathname === '/' ? '/index.html' : pathname}`);
  });
  await page.route('https://cdn.jsdelivr.net/npm/three@*/**', (route) =>
    serve(route, new URL(route.request().url()).pathname.replace(/^\/npm\/three@[^/]+/, 'node_modules/three')),
  );
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript((drawFrames) => {
    let seed = 2;
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    localStorage.setItem('wheek-havoc-3d-v1', JSON.stringify({ settings: { quality: 'low', vol: 0, music: 0 } }));
    // Without the frame loop, sim() decides how much time passes, however slow the computer is.
    if (!drawFrames) window.requestAnimationFrame = () => 1;
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('no mouse capture in tests'));
  }, realTime);
  try {
    await page.goto('http://localhost/');
    await page.evaluate(async () => {
      const files = ['game/waves.js', 'ui/cards.js', 'ui/hud.js', 'player/attacks.js'];
      const modules = await Promise.all(files.map((file) => import(`/js/${file}`)));
      window.game = Object.assign({}, window.__wheek, ...modules);
    });
    await play(page);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
}

const state = (page) => page.evaluate(() => window.game.Game.state);

async function startRun(page) {
  await page.evaluate(() => window.game.sim(1.4));
  await page.click('#startBtn');
  await page.evaluate(() => window.game.sim(1));
  assert.equal(await state(page), 'play');
}

test('the page draws, and a click starts a run', () =>
  visit(
    async (page) => {
      await page.click('#startBtn');
      await page.waitForFunction(() => window.game.Game.time > 0, null, { timeout: 60000 });
      assert.equal(await page.locator('#title').isVisible(), false);
      assert.equal(await page.locator('#hud').isVisible(), true);
      const colours = await page.evaluate(async () => {
        const copy = document.createElement('canvas').getContext('2d');
        await new Promise((done) => requestAnimationFrame(done));
        copy.drawImage(document.querySelector('#game'), 0, 0);
        return new Set(new Uint32Array(copy.getImageData(0, 0, 300, 150).data.buffer)).size;
      });
      assert.ok(colours > 100, `only ${colours} colours on screen`);
    },
    { width: 640, height: 360, realTime: true }, // small, because software rendering is slow
  ));

test('mouse and keyboard', () =>
  visit(async (page) => {
    await startRun(page);
    await page.mouse.click(420, 310);
    await page.evaluate(() => {
      const { Player, input, spawnEnemy, sim } = window.game;
      const check = (ok, problem) => {
        if (!ok) throw new Error(problem);
      };
      sim(0.04);
      check(Player.combo === 1, 'Lost a quick click between frames');
      sim(0.14);
      input.mousePressed[0] = true;
      sim(0.15);
      check(Player.combo === 2, 'Early tap failed to chain on recovery');
      Player.mut.springs = 1;
      input.pressed.add('Space');
      sim(0.1);
      input.pressed.add('Space');
      sim(0.05);
      check(Player.airJumps === 0 && Player.vel.y > 0, 'Air jump did not consume a charge');
      input.pressed.add('KeyC');
      sim(1 / 60);
      check(Player.flopping, 'Flop did not start');
      sim(0.3);
      check(Player.onGround && !Player.flopping, 'Flop did not land');
      input.pressed.add('ShiftLeft');
      sim(0.05);
      check(Player.dashCharges === 1 && Player.dashing > 0, 'Dash did not spend a charge');
      input.pressed.add('KeyQ');
      sim(0.1);
      check(Player.wheekCd > 0, 'Shout did not go on cooldown');
      const drone = spawnEnemy('drone');
      sim(1);
      check(drone.pos.toArray().every(Number.isFinite), 'Invalid drone position');
    });
    await page.keyboard.press('p');
    assert.equal(await state(page), 'pause');
    await page.keyboard.press('p');
    assert.equal(await state(page), 'play');
  }));

test('touch: one thumb punches and aims', () =>
  visit(
    async (page) => {
      await startRun(page);
      const cdp = await page.context().newCDPSession(page);
      const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      const button = await page.locator('#tPunch').boundingBox();
      const x = button.x + button.width / 2;
      const y = button.y + button.height / 2;
      await send('touchStart', [{ x, y }]);
      await send('touchMove', [{ x: x - 42, y: y - 20 }]);
      await page.evaluate(() => window.game.sim(0.06));
      await send('touchEnd', []);
      const result = await page.evaluate(() => {
        const { Player, input } = window.game;
        return [Player.combo, Player.yaw > 0, Player.pitch > 0, input.touch.punch];
      });
      assert.deepEqual(result, [1, true, true, false]);
    },
    { width: 390, height: 844, touch: true },
  ));

test('the crosshair and arrows show who is in reach and who is about to attack', () =>
  visit(async (page) => {
    await startRun(page);
    const result = await page.evaluate(() => {
      const { Game, Player, input, Hud, punch } = window.game;
      const enemy = Game.enemies[0];
      const ready = () => {
        Hud.refresh();
        return document.getElementById('cross').classList.contains('in-reach');
      };
      const { x, z } = Player.pos;
      for (const e of Game.enemies) e.pos.set(x, 0, z + 5);
      enemy.pos.set(x, 0, z - 2.5);
      const inReach = ready();
      input.keys.add('KeyS');
      punch();
      const retreat = Player.vel.z;
      enemy.pos.z = z - 6;
      const far = ready();
      enemy.pos.z = z + 2;
      enemy.state = 'windup';
      const behind = ready();
      const warning = !!document.querySelector('#bearing .danger:not([hidden])');
      return { inReach, far, behind, warning, retreat };
    });
    assert.deepEqual(result, { inReach: true, far: false, behind: false, warning: true, retreat: 0 });
  }));

test('a run from the first punch to the end screen and into the next run', () =>
  visit(async (page) => {
    await startRun(page);
    const opening = await page.evaluate(() => {
      const { Game, Player, input, sim } = window.game;
      // Fight the first wave with movement and punches alone.
      let target = null;
      let chasing = 0;
      sim(35, (i) => {
        if (Game.state !== 'play' || Game.phase === 'cleared' || Game.wave > 0) return;
        const nearest = Game.enemies
          .filter((e) => !e.dead && e.state !== 'drop')
          .sort((a, b) => Player.pos.distanceTo(a.pos) - Player.pos.distanceTo(b.pos))[0];
        input.keys.clear();
        input.mouseDown[0] = false;
        if (!nearest) return;
        const dx = nearest.pos.x - Player.pos.x;
        const dz = nearest.pos.z - Player.pos.z;
        const distance = Math.hypot(dx, dz);
        Player.yaw = Math.atan2(-dx, -dz);
        chasing = nearest === target ? chasing + 1 : 0;
        target = nearest;
        if (chasing > 180 && i % 120 < 38) input.keys.add('KeyA');
        if (distance > 2.35) input.keys.add('KeyW');
        input.mouseDown[0] = distance < 3.4;
      });
      return [Game.stats.kills, Game.state, Game.pending];
    });
    assert.deepEqual(opening, [8, 'cards', 1]);
    await page.click('#mutGrid .mut >> nth=1');
    assert.equal(await state(page), 'play');

    // Skip the rest of the fighting. tests/logic covers it.
    await page.evaluate(async () => {
      const { Game, Player, pickCard, sim } = window.game;
      for (let i = 0; i < 1400 && Game.state !== 'end'; i++) {
        if (Game.state === 'cards') {
          if (!Game.choices) await new Promise((resolve) => setTimeout(resolve, 210));
          pickCard(0);
        }
        if (Game.phase === 'pre_breach') Player.pos.set(0, 0, -14);
        if (Game.phase === 'exit') Player.pos.set(0, 0, -26);
        for (const e of Game.enemies) if (!e.dead && e.state !== 'drop') e.damage(99999);
        sim(0.2);
      }
    });
    assert.equal(await state(page), 'end');
    assert.match(await page.locator('#end').innerText(), /ESCAPED THE LAB/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('wheek-havoc-3d-v1')));
    assert.deepEqual([saved.runs, saved.wins, saved.bestSector, saved.seeds > 0], [1, 1, 4, true]);

    await page.click('#againBtn');
    await page.evaluate(() => window.game.sim(0.6));
    const again = await page.evaluate(() => {
      const { Game, Player } = window.game;
      return [Game.state, Game.sector, Game.stats.kills, Player.hp === Player.maxHp, Game.vacuum];
    });
    assert.deepEqual(again, ['play', 0, 0, true, false]);
  }));
