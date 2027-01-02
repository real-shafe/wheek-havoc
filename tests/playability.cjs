// Run with Node and Playwright. Uses an isolated browser profile and the game's 60 Hz simulation.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const PUBLIC = path.join(__dirname, '../public');

async function boot(browser, touch = false) {
  const page = await browser.newPage({
    hasTouch: touch,
    viewport: touch ? {width: 390, height: 844} : {width: 1024, height: 640},
  });
  page.on('pageerror', error => { throw error; });
  await page.route('http://localhost/**', route => {
    const file = path.join(PUBLIC, new URL(route.request().url()).pathname.replace(/\/$/, '/index.html'));
    return fs.existsSync(file) ? route.fulfill({path: file}) : route.fulfill({status: 404});
  });
  await page.addInitScript(() => {
    let seed = 2;
    Math.random = () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem('wheek-havoc-3d-v1',JSON.stringify({settings:{quality:'low',vol:0,music:0}}));
    // Keep the simulation separate from GPU speed and real mouse capture.
    window.requestAnimationFrame = () => 1;
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('test fallback'));
  });
  await page.goto('http://localhost/');
  await page.evaluate(async () => {
    const [waves, cards, hud, attacks] = await Promise.all(
      ['game/waves.js', 'ui/cards.js', 'ui/hud.js', 'player/attacks.js'].map(file => import('/js/' + file)));
    Object.assign(window.__wheek, {...waves, ...cards, ...hud, ...attacks});
    const { Game,sim } = window.__wheek;
    sim(1.4);
    document.querySelector('#startBtn').click();
    sim(1);
    if (Game.state !== 'play') throw new Error('Could not start run');
  });
  return page;
}

async function inputs(browser) {
  const page = await boot(browser);
  await page.mouse.click(420,310);
  await page.evaluate(() => {
    const { Player:P, input:I, Game:G, spawnEnemy, sim } = window.__wheek;
    const check = (ok, msg) => { if (!ok) throw new Error(msg); };
    sim(0.04);
    check(P.combo === 1, 'Lost a quick click between frames');
    sim(0.14);
    I.mousePressed[0] = true;
    sim(0.15);
    check(P.combo === 2, 'Early tap failed to chain on recovery');
    P.mut.springs = 1;
    I.pressed.add('Space'); sim(0.1);
    I.pressed.add('Space'); sim(0.05);
    check(P.airJumps === 0 && P.vel.y > 0, 'Air jump did not consume a charge');
    I.pressed.add('KeyC'); sim(1/60);
    check(P.flopping, 'Flop did not start');
    sim(0.3);
    check(P.onGround && !P.flopping, 'Flop did not land');
    I.pressed.add('ShiftLeft'); sim(0.05);
    check(P.dashCharges === 1 && P.dashing > 0, 'Dash did not spend a charge');
    I.pressed.add('KeyQ'); sim(0.1);
    check(P.wheekCd > 0, 'Shout did not go on cooldown');
    const drone = spawnEnemy('drone');
    sim(1);
    check(drone.pos.toArray().every(Number.isFinite), 'Invalid drone position');
  });
  await page.keyboard.press('p');
  assert.equal(await page.evaluate(() => window.__wheek.Game.state), 'pause');
  await page.keyboard.press('p');
  assert.equal(await page.evaluate(() => window.__wheek.Game.state), 'play');
  await page.close();
}

async function touchInputs(browser) {
  const page = await boot(browser,true);
  const cdp = await page.context().newCDPSession(page);
  const point = async selector => {
    const r = await page.locator(selector).boundingBox();
    return {x: r.x+r.width/2, y: r.y+r.height/2};
  };
  const punch = await point('#tPunch');
  const dispatch = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await dispatch('touchStart',[punch]);
  await dispatch('touchMove',[{x:punch.x-42,y:punch.y-20}]);
  await page.evaluate(() => window.__wheek.sim(0.06));
  await dispatch('touchEnd',[]);
  const state = await page.evaluate(() => {
    const {Player:P,input:I} = window.__wheek;
    return [P.combo,P.yaw>0,P.pitch>0,I.touch.punch];
  });
  assert.deepEqual(state,[1,true,true,false]);
  await page.close();
}

async function combatFeedback(browser) {
  const page = await boot(browser);
  const result = await page.evaluate(() => {
    const {Game:G,Player:P,input:I,Hud,punch} = window.__wheek;
    const enemy = G.enemies[0], cross = document.getElementById('cross');
    const ready = () => { Hud.refresh(); return cross.classList.contains('in-reach'); };
    const x = P.pos.x, z = P.pos.z;
    for (const e of G.enemies) e.pos.set(x,0,z+5);
    enemy.pos.set(x,0,z-2.5);
    const inReach = ready();
    I.keys.add('KeyS');
    punch();
    const retreat = P.vel.z;
    enemy.pos.z = z-6;
    const far = ready();
    enemy.pos.z = z+2;
    enemy.state = 'windup';
    const behind = ready();
    const warning = !!document.querySelector('#bearing .danger:not([hidden])');
    return {inReach,far,behind,warning,retreat};
  });
  assert.deepEqual(result,{inReach:true,far:false,behind:false,warning:true,retreat:0});
  await page.close();
}

// Reactive Spines can kill an enemy in the middle of its own attack. It has to stay dead,
// and the fight has to go on.
async function deathIsFinal(browser) {
  const page = await boot(browser);
  const result = await page.evaluate(() => {
    const {Game:G,Player:P,World,spawnEnemy,spawnBoss,sim} = window.__wheek;
    World.colliders = [];
    const ready = () => {
      G.clearEntities(); G.state = 'play'; G.phase = 'idle'; G.pending = 0;
      P.mut = {thorns:1}; P.hp = P.maxHp = 1000; P.iframes = P.dashing = 0;
      P.pos.set(0,0,0); P.vel.set(0,0,0);
    };
    const attack = (e,z,state,more) => Object.assign(e,{hp:20,state,stateT:0,hitDone:false,stun:0,hitstun:0},more) && e.pos.set(0,e.def.fly ? 1.9 : 0,z);

    ready();
    const wasp = spawnEnemy('drone');
    attack(wasp,-2.5,'dive');
    sim(4);
    const hp = P.hp;
    sim(10);
    const waspResult = {dead:wasp.dead,gone:!!wasp.removed,stillHurts:P.hp<hp};

    // The charge connects in the same frame that it runs out.
    let brutes = 0;
    for (let i=0;i<12;i++) {
      ready();
      const brute = spawnEnemy('brute');
      attack(brute,-1.8,'charge',{mode:'charge',stateT:1.3,chargeYaw:0});
      sim(4);
      if (brute.dead && brute.removed) brutes++;
    }

    // The boss reaches the player in the same frame that it hits a wall.
    ready();
    spawnBoss();
    const boss = G.boss;
    attack(boss,-3.2,'attack',{mode:'charge',stateT:0.2,chargeYaw:0,enraged:true,hitWall:true});
    sim(10);
    return {wasp:waspResult,brutes,boss:{dead:boss.dead,gone:!!boss.removed,fightOver:G.phase!=='boss'}};
  });
  assert.deepEqual(result,{
    wasp:{dead:true,gone:true,stillHurts:false},
    brutes:12,
    boss:{dead:true,gone:true,fightOver:true},
  });
  await page.close();
}

async function progression(browser) {
  const page = await boot(browser);
  const opening = await page.evaluate(() => {
    const {Game:G,Player:P,input:I,sim} = window.__wheek;
    // Fight the first wave with movement and punches alone.
    let target = null, chasing = 0;
    sim(35, (_,i) => {
      if (G.state !== 'play' || G.phase === 'cleared' || G.wave > 0) return;
      const t = G.enemies.filter(e=>!e.dead && e.state !== 'drop')
        .sort((a,b)=>P.pos.distanceTo(a.pos)-P.pos.distanceTo(b.pos))[0];
      I.keys.clear(); I.mouseDown[0] = false;
      if (!t) return;
      const dx = t.pos.x-P.pos.x, dz = t.pos.z-P.pos.z, distance = Math.hypot(dx,dz);
      P.yaw = Math.atan2(-dx,-dz);
      chasing = t === target ? chasing+1 : 0; target = t;
      if (chasing>180 && i%120<38) I.keys.add('KeyA');
      if (distance>2.35) I.keys.add('KeyW');
      I.mouseDown[0] = distance<3.4;
    });
    return [G.stats.kills,G.state,G.pending];
  });
  assert.deepEqual(opening,[8,'cards',1]);

  // Fast-forward the remaining waves with explicit damage to test only the progression rules.
  const summary = await page.evaluate(async () => {
    const {Game:G,Player:P,SAVE,pickCard,sim} = window.__wheek;
    const sectors = new Set(), waves = new Set();
    let boss = false;
    for (let i=0;i<1400 && G.state !== 'end';i++) {
      sectors.add(G.sector);
      if (G.state === 'cards') {
        if (!G.choices) { await new Promise(resolve => setTimeout(resolve,210)); continue; }
        pickCard(0);
      }
      if (G.phase === 'pre_breach') P.pos.set(0,0,-14);
      if (G.phase === 'exit') P.pos.set(0,0,-26);
      if (G.phase === 'fight' || G.phase === 'boss') waves.add(G.sector*10+G.wave);
      for (const e of G.enemies) {
        if (!e.pos.toArray().every(Number.isFinite)) throw new Error('Non-finite '+e.type);
        if (e.type === 'boss') boss = true;
        if (!e.dead && e.state !== 'drop') e.damage(99999);
      }
      sim(0.2);
    }
    return [sectors.size,waves.size,boss,G.state,SAVE.wins,SAVE.seeds>0];
  });
  assert.deepEqual(summary,[4,9,true,'end',1,true]);
  await page.evaluate(() => {
    document.querySelector('#againBtn').click();
    window.__wheek.sim(0.6);
  });
  assert.deepEqual(await page.evaluate(() => {
    const {Player:P,Game:G} = window.__wheek;
    return [G.state,G.sector,G.stats.kills,P.hp===P.maxHp,G.vacuum];
  }),['play',0,0,true,false]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.CHROME_BIN,
    args:['--enable-unsafe-swiftshader']
  });
  try {
    for (const test of [inputs,touchInputs,combatFeedback,deathIsFinal,progression]) {
      await test(browser);
      console.log(test.name,'passed');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
