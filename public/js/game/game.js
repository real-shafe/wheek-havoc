// The run: which screen we are on, the order things update in, and moving between sectors.
import { clamp, smooth, dist2, fmtTime } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { reducedMotion, isTouch } from '../device.js';
import { SAVE, persist } from '../save.js';
import { HALF, SECTORS } from '../config/arena.js';
import { $ } from '../ui/dom.js';
import { scene, camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { Music } from '../audio/music.js';
import { clearInput } from '../input/state.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Paws } from '../render/paws.js';
import { Lasers } from '../render/lasers.js';
import { animatePig } from '../render/pig.js';
import { CameraRig } from '../render/camera-rig.js';
import { floatText } from '../ui/callouts.js';
import { Hud } from '../ui/hud.js';
import { Gibs } from '../entities/gibs.js';
import { Projectiles } from '../entities/projectiles.js';
import { Shockwaves } from '../entities/shockwaves.js';
import { Hazards } from '../entities/hazards.js';
import { Pickups } from '../entities/pickups.js';
import { Tank } from '../entities/tank.js';
import { Player } from '../player/player.js';
import { updateWaves } from './waves.js';
import { lightSet } from '../title/chamber.js';
import { Title } from '../title/title-screen.js';
import { requestLock, exitLock } from '../input/pointer-lock.js';

export const Game = {
  state: 'boot', // then title, intro, play, pause, cards, transition, dying or end
  enemies: [],
  tanks: [],
  boss: null,
  pig: null, // the model of Subject 007, for the title screen and the third-person view

  // this run
  sector: 0,
  wave: 0,
  time: 0,
  stats: {},
  runSeeds: 0,
  diffDmg: 1, // robots hit harder in later sectors
  xp: 0,
  level: 1,
  xpNext: 14,
  pending: 0, // mutations earned but not picked yet
  combo: 0,
  comboT: 0,

  // this wave, see waves.js
  phase: 'idle',
  phaseT: 0,
  queue: [],
  spawnT: 0, // robots still to drop in
  vialT: 0,
  hazmatBreached: false,
  breachBangs: 0,
  alarm: true, // red beacons on
  vacuum: false, // pills fly to the player between waves

  // timers
  introT: 0,
  transT: 0,
  nextSectorIdx: 0,
  endT: 0,
  barkT: 0,

  startRun() {
    Sound.init();
    Sound.uiClick();
    if (this.state !== 'title') return;
    this.state = 'intro';
    this.introT = 0;
    Title.startFov = camera.fov;
    Title.startOffset = camera.projectionMatrix.elements.slice(8, 10);
    // A quick lens push and shutter cut avoids rotating through the hero mesh.
    Title.startPos = camera.position.clone();
    document.body.style.cursor = '';
    $('title').classList.add('hidden');
    requestLock();
    SAVE.runs++;
    persist();
  },
  beginPlay() {
    this.sector = 0;
    this.wave = 0;
    this.xp = 0;
    this.level = 1;
    this.xpNext = 14;
    this.pending = 0;
    this.hazmatBreached = false;
    this.breachBangs = 0;
    this.combo = 0;
    this.comboT = 0;
    this.runSeeds = 0;
    this.time = 0;
    this.stats = { kills: 0, vials: 0, bestCombo: 0, damage: 0 };
    Player.reset();
    Player.pos.set(0, 0, HALF - 6);
    Player.yaw = 0;
    Player.pitch = 0;
    Title.chamber.visible = false;
    CameraRig.apply();
    World.group.visible = true;
    lightSet(false);
    this.alarm = true;
    // Only the three ground units count toward wave one. The drone debuts in wave three.
    const marks = [
      [-3.6, 6],
      [3.8, 4],
      [0, 7],
    ];
    for (const e of Title.bots) {
      if (e.def.fly) {
        e.remove();
        continue;
      }
      const [x, z] = marks[this.enemies.length];
      e.group.visible = true;
      e.pos.set(x, 0, z);
      e.yaw = e.group.rotation.y = Math.atan2(-x, Player.pos.z - z);
      e.state = 'chase';
      e.stateT = 0;
      e.cd = 2;
      this.enemies.push(e);
    }
    Title.bots = [];
    this.spawnTanks();
    CameraRig.apply();
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    if (isTouch) $('touch').classList.remove('hidden');
    this.state = 'play';
    this.phase = 'intro';
    this.phaseT = 0;
    this.vialT = 7;
    this.diffDmg = 1;
    if (SAVE.perks.headstart) this.pending++;
    Hud.announce('BREAK OUT!', SECTORS[0].sub, '#ffd23f', 1.25);
    Music.setIntensity(1);
    Sound.alarm();
    Hud.buildPips();
    Hud.refresh(true);
  },
  clearEntities() {
    this.enemies.forEach((e) => e.remove());
    this.enemies = [];
    Title.bots.forEach((e) => e.remove());
    Title.bots = [];
    this.tanks.forEach((t) => scene.remove(t.m));
    this.tanks = [];
    Projectiles.clear();
    Shockwaves.clear();
    Hazards.clear();
    Pickups.clear();
    Gibs.clear();
    FX.reset();
    Lasers.hide();
    this.boss = null;
    $('bossUi').classList.add('hidden');
  },
  spawnTanks() {
    this.tanks = this.tanks.filter((t) => {
      if (t.exploded) {
        scene.remove(t.m);
        return false;
      }
      return true;
    });
    (World.tankSpots || []).forEach(([x, z], idx) => {
      if (!this.tanks.some((t) => dist2(t.pos.x, t.pos.z, x, z) < 1.5)) {
        this.tanks.push(new Tank(x, z, idx % 2 === 1 ? 'cryo' : 'h2'));
      }
    });
  },
  goNextSector() {
    if (this.sector === 3) {
      this.win();
      return;
    }
    this.state = 'transition';
    this.transT = 0;
    this.nextSectorIdx = this.sector + 1;
    $('fade').classList.remove('intro');
    $('fade').classList.add('on');
    Sound.whoosh(1.5);
    $('objective').classList.add('hidden');
  },
  finishTransition() {
    this.clearEntities();
    Hud.hints.length = 0;
    Hud.hintT = 0;
    this.sector = this.nextSectorIdx;
    this.wave = 0;
    World.build(this.sector);
    Player.pos.set(0, 0, HALF - 6);
    Player.vel.set(0, 0, 0);
    Player.yaw = 0;
    Player.pitch = 0;
    const heal = Math.round(Player.maxHp * 0.35);
    Player.heal(heal);
    this.spawnTanks();
    $('fade').classList.remove('on');
    this.state = 'play';
    this.phase = 'intro';
    this.phaseT = 0;
    this.vialT = 8;
    this.diffDmg = 1 + 0.2 * this.sector;
    const S = SECTORS[this.sector];
    Hud.announce(S.name, S.sub, this.sector === 3 ? '#ff3d55' : '#ffd23f', 1.4);
    floatText(
      _v1
        .copy(Player.pos)
        .add(_v2.set(0, 1.5, -3))
        .clone(),
      `SNACK BREAK +${heal}`,
      'heal',
    );
    Sound.alarm();
    Music.setIntensity(this.sector === 3 ? 2 : 1);
    SAVE.bestSector = Math.max(SAVE.bestSector, this.sector + 1);
    persist();
  },
  win() {
    if (this.state === 'end') return;
    SAVE.wins++;
    this.runSeeds += 40;
    this.endRun(true);
  },
  onPlayerDeath() {
    this.endT = 0;
    this.state = 'dying';
    Sound.laserOn(false);
    Music.setIntensity(-1);
  },
  endRun(won) {
    this.state = 'end';
    exitLock();
    clearInput();
    const seeds = this.runSeeds;
    SAVE.seeds += seeds;
    SAVE.bestKills = Math.max(SAVE.bestKills, this.stats.kills);
    SAVE.bestSector = Math.max(SAVE.bestSector, this.sector + (won ? 1 : 0));
    persist();
    $('endKick').textContent = won ? 'ESCAPE COMPLETE' : 'RUN ENDED';
    $('endTitle').innerHTML = won ? 'ESCAPED THE <span>LAB.</span>' : 'BACK TO THE <span>CAGE.</span>';
    $('endCopy').textContent = won ? 'All four sectors cleared. Seeds banked.' : 'Recaptured. Your collected seeds have been banked.';
    $('runStats').innerHTML = [
      [fmtTime(this.time), 'TIME AT LARGE'],
      [this.stats.kills, 'ROBOTS RETIRED'],
      [this.stats.bestCombo, 'BEST COMBO'],
      [`+${seeds}`, 'SEEDS BANKED'],
    ]
      .map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`)
      .join('');
    $('end').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    Music.setIntensity(0);
    Sound.muffle(true);
    if (won) Sound.levelUp();
  },
  /* ---------- per frame */
  update(dt, wdt, rdt) {
    this.barkT -= rdt;
    Hud.hintT -= rdt;
    if (this.state === 'title') {
      Title.update(rdt);
      FX.update(rdt, rdt);
      World.update(rdt, FX.time);
      return;
    }
    if (this.state === 'intro') {
      this.introT += rdt;
      const k = reducedMotion.matches ? 1 : smooth(clamp(this.introT / 0.44, 0, 1));
      animatePig(this.pig, rdt, (Title.t += rdt));
      camera.position.copy(Title.startPos);
      camera.position.z += 1.15 * k;
      camera.fov = Title.startFov * (1 - 0.19 * k);
      Title.offsetLens(-Title.startOffset[0] * (1 - k), -Title.startOffset[1] * (1 - k));
      const curtain = $('fade');
      curtain.style.transition = 'none';
      curtain.style.opacity = smooth(clamp((k - 0.38) / 0.48, 0, 1));
      if (k >= 1) {
        camera.rotation.set(0, 0, 0);
        camera.fov = SAVE.settings.fov;
        camera.updateProjectionMatrix();
        this.beginPlay();
        CameraRig.update(0);
        Paws.update(0, Player);
        curtain.classList.add('intro');
        curtain.style.opacity = '';
        curtain.style.transition = '';
      }
      return;
    }
    if (this.state === 'transition') {
      this.transT += rdt;
      if (this.transT > 0.34 && this.nextSectorIdx !== this.sector) this.finishTransition();
      return;
    }
    if (this.state === 'pause' || this.state === 'cards' || this.state === 'end') {
      CameraRig.update(0);
      return;
    }
    if (this.state === 'dying') {
      this.endT += rdt;
      if (this.endT > 1.8) this.endRun(false);
    }

    if (this.state === 'play') this.time += rdt;
    Player.update(dt, rdt);
    // enemies
    for (const e of this.enemies) e.update(e.dead ? dt : wdt);
    this.enemies = this.enemies.filter((e) => !e.removed);
    this.separate();
    for (const t of this.tanks) t.update(wdt);
    Projectiles.update(wdt);
    Shockwaves.update(wdt);
    Hazards.update(wdt);
    Pickups.update(dt);
    Gibs.update(wdt);
    FX.update(wdt, rdt);
    Lasers.update(rdt);
    World.update(rdt, FX.time);
    if (this.state === 'play') updateWaves(dt);
    this.comboT -= dt;
    if (this.comboT <= 0 && this.combo) this.combo = 0;
    CameraRig.update(rdt);
    Paws.update(dt, Player);
  },
  separate() {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.def.fly || a.state === 'drop') continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.def.fly || b.state === 'drop') continue;
        const dx = a.pos.x - b.pos.x,
          dz = a.pos.z - b.pos.z,
          m = a.def.r + b.def.r;
        if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
        const d = Math.hypot(dx, dz);
        if (d >= m || d < 1e-4) continue;
        const push = m - d,
          wa = b.def.mass / (a.def.mass + b.def.mass);
        a.pos.x += (dx / d) * push * wa;
        a.pos.z += (dz / d) * push * wa;
        b.pos.x -= (dx / d) * push * (1 - wa);
        b.pos.z -= (dz / d) * push * (1 - wa);
      }
    }
  },
};
