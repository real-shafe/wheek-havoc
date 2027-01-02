// How a sector plays out. Game.phase goes:
//   intro > fight > cleared > countdown > fight ... > cleared > exit
// Sector 01 ends with pre_breach > breach_rattle > exit, and sector 04 has the phase boss instead of fight.
import { rand, randi, pick, clamp, dist2, TAU } from '../math.js';
import { _v1 } from '../vectors.js';
import { isTouch } from '../device.js';
import { SAVE } from '../save.js';
import { HALF } from '../config/arena.js';
import { ENEMY_TYPES, ENEMY_NAMES } from '../config/enemies.js';
import { WAVES } from '../config/waves.js';
import { VIALS } from '../config/upgrades.js';
import { $ } from '../ui/dom.js';
import { Sound } from '../audio/sound.js';
import { Music } from '../audio/music.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Hud } from '../ui/hud.js';
import { Enemy } from '../entities/enemy.js';
import { Pickups } from '../entities/pickups.js';
import { Player } from '../player/player.js';
import { Game } from './game.js';
import { openCards } from '../ui/cards.js';

export function updateWaves(dt) {
  Game.phaseT += dt;
  const alive = Game.enemies.filter((e) => !e.dead).length;
  switch (Game.phase) {
    case 'intro':
      if (Game.phaseT > 1.6) startWave(0);
      break;
    case 'countdown':
      if (Game.phaseT > 1.4) startWave(Game.wave + 1);
      break;
    case 'fight': {
      Game.spawnT -= dt;
      const maxAlive = 11 + Game.sector * 3 + Game.wave * 2;
      if (Game.spawnT <= 0 && Game.queue.length && alive < maxAlive) {
        const n = Math.min(Game.queue.length, randi(1, 3));
        for (let i = 0; i < n; i++) spawnEnemy(Game.queue.shift());
        Game.spawnT = rand(0.7, 1.4) - Game.sector * 0.1;
      }
      tickVialDrops(dt);
      if (!Game.queue.length && alive === 0 && Game.phaseT > 1) waveCleared();
      break;
    }
    case 'boss':
      tickVialDrops(dt);
      break;
    case 'cleared':
      if (Game.phaseT > 2.3) afterCleared();
      break;
    case 'pre_breach':
      if (Player.pos.z < -HALF + 12 || Game.phaseT > 5.5) triggerHazmatBreach();
      break;
    case 'breach_rattle':
      if (Game.phaseT > 0.3 && Game.breachBangs < 1) {
        Game.breachBangs = 1;
        Sound.stomp();
        FX.shake(0.32);
        FX.sparkBurst(_v1.set(0, 3.2, -HALF + 0.6), 0xffc81e, 14, 10);
      }
      if (Game.phaseT > 0.62 && Game.breachBangs < 2) {
        Game.breachBangs = 2;
        Sound.stomp();
        FX.shake(0.42);
        FX.sparkBurst(_v1.set(0, 3.2, -HALF + 0.6), 0x8ef7ff, 18, 12);
      }
      if (Game.phaseT >= 0.88) finishHazmatBreach();
      break;
    case 'exit':
      if (World.exitOpen && Player.pos.z < -HALF - 3.6 && Math.abs(Player.pos.x) < 3.1) Game.goNextSector();
      break;
  }
}

export function startWave(i) {
  Game.wave = i;
  Game.phase = 'fight';
  Game.phaseT = 0;
  Game.alarm = true;
  const def = WAVES[Game.sector][i];
  const q = [];
  for (const k in def) for (let n = 0; n < def[k]; n++) q.push(k);
  for (let n = q.length - 1; n > 0; n--) {
    const j = randi(0, n);
    [q[n], q[j]] = [q[j], q[n]];
  }
  // brutes arrive mid-wave, not first
  q.sort((a, b) => (a === 'brute') - (b === 'brute') || 0);
  const firstBrute = q.indexOf('brute');
  if (firstBrute >= 0) {
    const bs = q.filter((x) => x === 'brute');
    const rest = q.filter((x) => x !== 'brute');
    bs.forEach((b, k) => rest.splice(Math.floor(rest.length * (0.3 + k * 0.25)), 0, b));
    q.length = 0;
    q.push(...rest);
  }
  if (Game.sector === 0 && i === 0) {
    for (let k = 0; k < 2; k++) {
      const ix = q.indexOf('tech');
      if (ix >= 0) q.splice(ix, 1);
    }
    const ix = q.indexOf('intern');
    if (ix >= 0) q.splice(ix, 1);
  }
  Game.queue = q;
  Game.spawnT = 0.4;
  Game.spawnTanks();
  if (def.boss) {
    Game.queue = [];
    spawnBoss();
  } else {
    const kinds = Object.keys(def).map((k) => ENEMY_NAMES[k]);
    if (Game.sector || i) Hud.announce(`WAVE ${i + 1}`, 'Incoming: ' + kinds.join(', '), '#fff3d6', 1.55);
    Music.setIntensity(1);
  }
  if (Game.sector === 0 && i === 0) {
    Hud.hint(isTouch ? 'HOLD PUNCH AND DRAG TO AIM' : 'HOLD CLICK TO COMBO  ·  GOLD CROSSHAIR MEANS IN REACH', 4, 'punch');
    Hud.hint(isTouch ? 'WHEEK TO STUN ROBOTS' : 'Q  /  RIGHT CLICK    STUN ROBOTS WITH A WHEEK', 4, 'wheek');
    Hud.hint(isTouch ? 'TAP FLOP IN MID-AIR' : 'SHIFT  DASH    ·    SPACE  JUMP    ·    C  BELLY FLOP IN AIR', 4, 'move');
  }
}

export function spawnBoss() {
  const b = new Enemy('boss', 0, -6, { y: 22 });
  b.vel.y = -5;
  Game.enemies.push(b);
  Game.boss = b;
  Game.phase = 'boss';
  $('bossUi').classList.remove('hidden');
  Hud.announce('DR. AUTOCLAVE', 'Sector 04 · Sterilization Unit', '#ff3d55', 3);
  Music.setIntensity(2);
  Sound.alarm();
}

export function spawnEnemy(type, nearPlayer = false) {
  const d = ENEMY_TYPES[type],
    P = Player;
  let x = 0,
    z = 0;
  for (let i = 0; i < 40; i++) {
    x = rand(-HALF + 3, HALF - 3);
    z = rand(-HALF + 3, HALF - 3);
    const dp = dist2(x, z, P.pos.x, P.pos.z);
    if (nearPlayer ? dp < 4 || dp > 11 : dp < 8) continue;
    if (World.blocked(x, z, d.r + 0.3, 0) && !d.fly) continue;
    if (World.colliders.some((c) => c.y0 < 6 && c.y0 > 3 && World.overlapXZ(c, x, z, d.r))) continue; // not under benches
    if (Game.enemies.some((e) => !e.dead && dist2(e.pos.x, e.pos.z, x, z) < 1.6)) continue;
    break;
  }
  const hpMul = (1 + 0.32 * Game.sector + 0.07 * Game.wave) * (type === 'brute' ? 1 + 0.15 * Game.sector : 1);
  const e = new Enemy(type, x, z, { hpMul, speedMul: 1 + Game.sector * 0.05 });
  Game.enemies.push(e);
  if (type === 'drone') Hud.hint('DRONES: JUMP AND LOOK UP TO PUNCH THEM. PUNCH THEIR DARTS TO SEND THEM BACK', 6, 'drone');
  if (type === 'brute') Hud.hint('HAZMAT BRUTES CHARGE. DASH ASIDE AND LET THEM HIT A WALL, THEN PUNISH', 6, 'brute');
  return e;
}

export function waveCleared() {
  Game.phase = 'cleared';
  Game.phaseT = 0;
  Game.vacuum = true;
  Game.alarm = false;
  FX.slowmo(0.3, 0.8);
  Sound.waveClear();
  const last = Game.wave === WAVES[Game.sector].length - 1;
  Game.runSeeds += 3;
  if (Player.hp < Player.maxHp * 0.65) Pickups.addIvPouch(_v1.set(rand(-4, 4), 1.5, rand(-4, 4)).clone());
  const lastSub = Game.sector === 0 ? 'Head north to the exit doors.' : 'The cleanroom doors are opening. Head north.';
  Hud.announce(
    last ? 'SECTOR CLEARED' : 'WAVE CLEARED',
    last ? lastSub : `+3 seeds · ${Game.pending ? 'Mutations ready' : 'Catch your breath'}`,
    '#8dff4a',
    2.2,
  );
  Music.setIntensity(0);
}

export function afterCleared() {
  if (Game.pending > 0) {
    openCards();
    return;
  }
  Game.vacuum = false;
  if (Game.wave + 1 < WAVES[Game.sector].length) {
    Game.phase = 'countdown';
    Game.phaseT = 0;
  } else if (Game.sector === 0 && !Game.hazmatBreached) {
    // Sector 01 → 02 set-piece: approach the north double doors and the Hazmat Heavy smashes right through!
    Game.phase = 'pre_breach';
    Game.phaseT = 0;
    Game.breachBangs = 0;
    Game.runSeeds += 10;
    $('objective').classList.remove('hidden');
    $('objTxt').textContent = 'APPROACH THE NORTH EXIT DOORS';
  } else {
    Game.phase = 'exit';
    Game.phaseT = 0;
    World.exitOpen = true;
    Sound.whoosh(0.9);
    Sound.clang();
    Game.runSeeds += 10;
    $('objective').classList.remove('hidden');
    $('objTxt').textContent = Game.sector === 3 ? 'DOORS OPEN. WALK NORTH TO ESCAPE.' : 'DOORS OPEN. WALK INTO NEXT SECTOR.';
    Hud.hint('WALK THROUGH THE OPEN CLEANROOM DOORS INTO THE NEXT ROOM', 5, 'door');
  }
}

export function triggerHazmatBreach() {
  Game.phase = 'breach_rattle';
  Game.phaseT = 0;
  Game.breachBangs = 0;
  Game.alarm = true;
  if (World.exitDoor) World.exitDoor.shaking = 1;
  Sound.clang();
  FX.shake(0.26);
  Hud.announce('DOOR BREACH!', 'Something heavy is breaking through...', '#ff8a1f', 1.6);
}

export function finishHazmatBreach() {
  Game.hazmatBreached = true;
  World.breachDoors();
  const brute = new Enemy('brute', 0, -HALF - 2.6, { walkIn: true, hpMul: 1.05, speedMul: 1.05 });
  brute.breaching = true;
  brute.yaw = brute.group.rotation.y = 0;
  brute.vel.set(0, 0, 12.5);
  brute.state = 'chase';
  brute.stateT = 0;
  brute.cd = 0.85;
  Game.enemies.push(brute);
  Game.phase = 'exit';
  Game.phaseT = 0;
  Music.setIntensity(2);
  Hud.announce('HAZMAT HEAVY', 'Doors smashed open — fight or break through!', '#ff3d55', 2.6);
  $('objective').classList.remove('hidden');
  $('objTxt').textContent = 'EXIT BREACHED OPEN · HEAD NORTH';
  Hud.hint('HAZMAT BRUTES CHARGE. DASH ASIDE AND LET THEM HIT A WALL, THEN PUNISH', 6, 'brute');
}

export function onBossDead() {
  Game.boss = null;
  $('bossUi').classList.add('hidden');
  Game.runSeeds += 60;
  for (const e of Game.enemies)
    if (!e.dead) e.damage(9999, { dir: _v1.set(e.pos.x, 0, e.pos.z).normalize(), knock: 10, up: 8, heavy: true });
  Hud.announce('SECTOR CLEARED', 'Dr. Autoclave defeated. Head north to the exit.', '#8dff4a', 3.4);
  Game.phase = 'cleared';
  Game.phaseT = -0.5;
  Game.wave = 0;
  Game.vacuum = true;
  Game.alarm = false;
  Music.setIntensity(0);
  Sound.waveClear();
}

export function tickVialDrops(dt) {
  Game.vialT -= dt;
  if (Game.vialT > 0) return;
  Game.vialT = rand(15, 21) / (1 + 0.15 * SAVE.perks.whiskers + 0.25 * (Player.mut.addict || 0));
  const P = Player;
  let x = 0,
    z = 0;
  for (let i = 0; i < 30; i++) {
    const a = rand(0, TAU),
      d = rand(5, 11);
    x = clamp(P.pos.x + Math.cos(a) * d, -HALF + 3, HALF - 3);
    z = clamp(P.pos.z + Math.sin(a) * d, -HALF + 3, HALF - 3);
    if (!World.blocked(x, z, 1, 0) && !World.colliders.some((c) => c.y0 > 3 && World.overlapXZ(c, x, z, 1))) break;
  }
  const types = Object.keys(VIALS).filter((k) => !(P.vials[k] > 0));
  Pickups.addVial(pick(types.length ? types : Object.keys(VIALS)), x, z, true);
  Hud.hint('DRINK GLOWING VIALS FOR TEMPORARY POWERS', 5, 'vial');
}
