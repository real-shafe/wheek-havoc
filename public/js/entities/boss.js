// Dr. Autoclave: picks moves, attacks, and dies with a bang.
import { rand, pick, clamp, lerp, damp, easeOutExpo, wrapAngle, TAU } from '../math.js';
import { _v1 } from '../vectors.js';
import { HALF } from '../config/arena.js';
import { FACE } from '../render/textures.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';
import { floatText, bossBark } from '../ui/callouts.js';
import { Hud } from '../ui/hud.js';
import { Projectiles } from './projectiles.js';
import { Shockwaves } from './shockwaves.js';
import { Player } from '../player/player.js';
import { spawnEnemy, onBossDead } from '../game/waves.js';
import { Game } from '../game/game.js';

export function updateBoss(boss, dt) {
  const P = Player,
    d = boss.def;
  const dx = P.pos.x - boss.pos.x,
    dz = P.pos.z - boss.pos.z,
    dist = Math.hypot(dx, dz),
    toP = Math.atan2(dx, dz);
  const phase2 = boss.hp < boss.maxHp * 0.5;
  if (phase2 && !boss.enraged) {
    boss.enraged = true;
    Sound.bossRoar();
    FX.shake(0.6);
    Hud.announce('PHASE TWO', 'Pressure critical. Watch the steam.', '#ff2e4d');
    boss.setFace(FACE.angry);
    boss.state = 'roar';
    boss.stateT = 0;
  }
  boss.cd -= dt;
  boss.vent -= dt;
  boss.ventGlow.material.color.setRGB(boss.vent > 0 ? 5 + Math.sin(FX.time * 30) * 2 : 1.2, boss.vent > 0 ? 1.2 : 0.4, 0.2);
  boss.parts.wheel.rotation.z += dt * (boss.vent > 0 ? 20 : 1.5);
  if (Math.random() < dt * (boss.vent > 0 ? 30 : 4)) FX.puff(_v1.set(boss.pos.x, boss.pos.y + 6.3, boss.pos.z), 0xffffff, 1, 0.5, 1.5, 1.2);
  let want = 0,
    wantYaw = toP;
  switch (boss.state) {
    case 'drop':
      boss.vel.y -= 30 * dt;
      boss.pos.y += boss.vel.y * dt;
      if (boss.pos.y <= 0) {
        boss.pos.y = 0;
        boss.state = 'roar';
        boss.stateT = 0;
        FX.shake(1);
        Sound.explosion(1.5);
        FX.dust(boss.pos.x, boss.pos.z, 30, 3);
        FX.ring(boss.pos.x, 0.1, boss.pos.z, 0xff2e4d, 12, 0.7);
        Sound.bossRoar();
        boss.setFace(FACE.angry);
      }
      return;
    case 'roar':
      if (boss.stateT > 1.6) {
        boss.state = 'chase';
        boss.cd = 1;
        boss.setFace(boss.enraged ? FACE.angry : FACE.calm);
      }
      break;
    case 'chase':
      want = d.speed * (phase2 ? 1.3 : 1);
      if (dist < 5) want = 0;
      if (boss.cd <= 0) {
        const opts = dist < 6.5 ? ['spin', 'slam'] : ['slam', 'beakers', 'beakers', 'summon'];
        if (phase2 && dist > 7) opts.push('charge');
        if (Game.enemies.length > 9) opts.splice(opts.indexOf('summon'), opts.includes('summon') ? 1 : 0);
        let m = pick(opts);
        if (m === boss.lastMove && Math.random() < 0.6) m = pick(opts);
        boss.lastMove = m;
        boss.state = 'windup';
        boss.mode = m;
        boss.stateT = 0;
        boss.chargeYaw = toP;
        if (m === 'summon') Sound.whistle();
        else Sound.beep();
        if (m === 'slam') bossBark('PRESSURE SLAM!');
        else if (m === 'beakers') bossBark('ACID VOLLEY!');
        else if (m === 'summon') bossBark('DEPLOYING INTERNS!');
        else if (m === 'charge') bossBark('STERILIZE!');
        else bossBark('STEAM VENT!');
      }
      break;
    case 'windup': {
      const wu = { slam: 1.05, beakers: 0.7, summon: 0.8, spin: 0.6, charge: 0.9 }[boss.mode] * (phase2 ? 0.8 : 1);
      if (boss.mode === 'charge' && boss.stateT < wu * 0.7) boss.chargeYaw = toP;
      if (boss.mode === 'charge') wantYaw = boss.chargeYaw;
      if (boss.stateT > wu) {
        boss.state = 'attack';
        boss.stateT = 0;
        boss.hitDone = false;
        boss.shots = 0;
      }
      break;
    }
    case 'attack':
      if (boss.mode === 'slam') {
        if (!boss.hitDone && boss.stateT > 0.1) {
          boss.hitDone = true;
          Sound.explosion(1.2);
          FX.shake(0.7);
          FX.dust(boss.pos.x, boss.pos.z, 24, 3);
          const n = phase2 ? 3 : 2;
          for (let i = 0; i < n; i++) Shockwaves.add(boss.pos.x, boss.pos.z, 13 + i * 2, 26, d.dmg * 0.75, i * 0.45);
        }
        if (boss.stateT > 1.0) {
          boss.state = 'chase';
          boss.cd = 2.6 * (phase2 ? 0.7 : 1);
          boss.vent = 2.6;
          floatText(_v1.set(boss.pos.x, 7.6, boss.pos.z).clone(), 'VENTING! ×2 DMG', 'word', { color: '#ff8a1f', life: 1.4 });
          Sound.hiss();
        }
      } else if (boss.mode === 'beakers') {
        const total = phase2 ? 7 : 4;
        if (boss.stateT > boss.shots * 0.22 && boss.shots < total) {
          boss.shots++;
          const tx = P.pos.x + (boss.shots === 1 ? P.vel.x * 0.6 : rand(-5, 5)),
            tz = P.pos.z + (boss.shots === 1 ? P.vel.z * 0.6 : rand(-5, 5));
          Projectiles.lob(_v1.set(boss.pos.x, 5.5, boss.pos.z), clamp(tx, -HALF + 2, HALF - 2), clamp(tz, -HALF + 2, HALF - 2), 1.1);
          Sound.whoosh(0.5);
        }
        if (boss.shots >= total && boss.stateT > total * 0.22 + 0.4) {
          boss.state = 'chase';
          boss.cd = 2.2 * (phase2 ? 0.7 : 1);
        }
      } else if (boss.mode === 'summon') {
        if (!boss.hitDone) {
          boss.hitDone = true;
          const n = phase2 ? 5 : 4;
          for (let i = 0; i < n; i++) spawnEnemy(i % 2 ? 'intern' : 'tech', true);
        }
        if (boss.stateT > 0.8) {
          boss.state = 'chase';
          boss.cd = 3;
        }
      } else if (boss.mode === 'spin') {
        boss.group.rotation.y += dt * 14;
        wantYaw = boss.group.rotation.y;
        if (Math.random() < dt * 40) {
          const a = rand(0, TAU);
          FX.puff(_v1.set(boss.pos.x + Math.cos(a) * 3, 2, boss.pos.z + Math.sin(a) * 3), 0xffffff, 1, 0.8, 4, 0.6);
        }
        if (dist < 6 && P.pos.y < 3 && (boss.spinHitT = (boss.spinHitT || 0) - dt) <= 0) {
          boss.spinHitT = 0.5;
          P.hurt(10, boss, 14);
        }
        if (boss.stateT > 1.6) {
          boss.state = 'chase';
          boss.cd = 1.8;
          boss.vent = 1.8;
          Sound.hiss();
        }
      } else if (boss.mode === 'charge') {
        wantYaw = boss.chargeYaw;
        want = 17;
        if (!boss.hitDone && dist < d.r + 1.2) {
          boss.hitDone = true;
          P.hurt(d.dmg, boss, 20);
        }
        if (boss.stateT > 1.4 || boss.hitWall) {
          if (boss.hitWall) {
            FX.shake(0.8);
            Sound.clang();
            Sound.explosion(0.8);
            boss.vent = 3.2;
            Sound.hiss();
          }
          boss.state = 'chase';
          boss.cd = 2.2;
        }
      }
      break;
  }
  if (boss.state !== 'attack' || boss.mode !== 'spin') {
    boss.yaw += wrapAngle(wantYaw - boss.yaw) * Math.min(1, (boss.mode === 'charge' && boss.state === 'attack' ? 1.5 : 3) * dt);
    boss.group.rotation.y = boss.yaw;
  }
  const md = boss.state === 'attack' && boss.mode === 'charge' ? boss.chargeYaw : toP;
  boss.vel.x += (Math.sin(md) * want - boss.vel.x) * Math.min(1, 5 * dt);
  boss.vel.z += (Math.cos(md) * want - boss.vel.z) * Math.min(1, 5 * dt);
  boss.integrate(dt);
  // contact push
  if (dist < d.r + 1.2 && P.pos.y < 5) {
    const k = d.r + 1.2 - dist;
    P.pos.x += (dx / (dist || 1)) * k;
    P.pos.z += (dz / (dist || 1)) * k;
  }
  // animation
  const Pt = boss.parts;
  boss.phase += dt * (1.5 + Math.hypot(boss.vel.x, boss.vel.z) * 1.2);
  const sw = Math.min(1, Math.hypot(boss.vel.x, boss.vel.z) / 3) * 0.35;
  Pt.legs.forEach((lg, idx) => {
    lg.rotation.z = Math.sin(boss.phase + (idx * Math.PI) / 2) * sw;
  });
  let arm = Math.sin(boss.phase) * sw * 0.5,
    lean = 0;
  if (boss.state === 'windup') {
    const k = clamp(boss.stateT / 0.8, 0, 1);
    if (boss.mode === 'slam') arm = -2.6 * easeOutExpo(k);
    if (boss.mode === 'beakers') arm = -1.4 * k;
    if (boss.mode === 'charge') lean = 0.4 * k;
    if (boss.mode === 'spin') {
      Pt.arms[0].rotation.z = -1.4 * k;
      Pt.arms[1].rotation.z = 1.4 * k;
    }
    boss.group.position.x += Math.sin(FX.time * 50) * 0.03;
  } else if (boss.state === 'attack' && boss.mode === 'slam') arm = lerp(-2.6, 0.5, easeOutExpo(clamp(boss.stateT / 0.12, 0, 1)));
  else if (boss.state === 'roar') {
    arm = -2.2 + Math.sin(boss.stateT * 20) * 0.2;
    Pt.head.position.y = 3.0 + Math.abs(Math.sin(boss.stateT * 18)) * 0.3;
  }
  if (!(boss.state === 'windup' && boss.mode === 'spin') && !(boss.state === 'attack' && boss.mode === 'spin')) {
    Pt.arms[0].rotation.z = damp(Pt.arms[0].rotation.z, -0.15, 6, dt);
    Pt.arms[1].rotation.z = damp(Pt.arms[1].rotation.z, 0.15, 6, dt);
  }
  Pt.arms[0].rotation.x = arm;
  Pt.arms[1].rotation.x = boss.state === 'attack' && boss.mode === 'beakers' ? -1.4 - Math.sin(boss.stateT * 28) * 0.8 : arm;
  Pt.body.rotation.x = damp(Pt.body.rotation.x, lean, 8, dt);
  if (boss.state !== 'roar')
    Pt.head.position.y = damp(Pt.head.position.y, 3.0 + (boss.vent > 0 ? 0.25 + Math.sin(FX.time * 40) * 0.08 : 0), 10, dt);
  Pt.mono.rotation.z = Math.sin(FX.time * 3) * 0.2;
}

export function updateBossDeath(boss, dt) {
  FX.slowmo(0.35, 0.3);
  boss.group.position.x += Math.sin(FX.time * 70) * 0.05;
  if (Math.random() < dt * 14) {
    const p = _v1.set(boss.pos.x + rand(-2, 2), rand(1, 6), boss.pos.z + rand(-2, 2)).clone();
    FX.blast(p.x, p.y, p.z, 0xffa040, rand(1.5, 3), 0.3);
    FX.sparkBurst(p, 0xffc060, 14, 12);
    Sound.explosion(0.7);
    FX.shake(0.25);
    FX.puff(p, 0x2b2f31, 4, 0.8, 2, 1.2);
  }
  if (boss.stateT > 1.25) {
    boss.explode({ dir: _v1.set(0, 1, 0) });
    const c = boss.center.clone();
    FX.blast(c.x, c.y, c.z, 0xffffff, 9, 0.6);
    FX.light(c, 0xffe0a0, 400, 0.6, 40);
    FX.shake(1.2);
    Sound.explosion(2);
    for (let i = 0; i < 6; i++) FX.ring(c.x, 0.1 + i * 0.02, c.z, i % 2 ? 0xff2e4d : 0xffd23f, 10 + i * 4, 0.6 + i * 0.1);
    onBossDead();
  }
}
