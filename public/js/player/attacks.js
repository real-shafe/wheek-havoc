// The player's attacks: punches, shout, laser, lightning, ramming and stomping.
import * as THREE from 'three';
import { rand, pick, clamp, dist2 } from '../math.js';
import { V3, _v1, _v2, _v3 } from '../vectors.js';
import { camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { input, keyHeld } from '../input/state.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Paws } from '../render/paws.js';
import { Lasers } from '../render/lasers.js';
import { Screen } from '../render/screen-effects.js';
import { floatText, damageNumber } from '../ui/callouts.js';
import { Hud } from '../ui/hud.js';
import { Projectiles } from '../entities/projectiles.js';
import { Player } from './player.js';
import { addCombo } from '../game/rewards.js';
import { Game } from '../game/game.js';

export function punch() {
  Player.combo = Player.comboT > 0 ? Player.combo + 1 : 1;
  Player.comboT = 0.75;
  const heavy = Player.combo % (Player.mut.haymaker ? 2 : 3) === 0;
  const dur = heavy ? 0.4 : Math.max(0.19, Player.atk * 0.95);
  Player.punchCd = heavy ? Player.atk * 1.55 : Player.atk;
  const side = heavy ? 0 : Player.punchSide;
  if (!heavy) Player.punchSide ^= 1;
  Paws.startPunch(side, dur, heavy);
  Player.hitT = dur * (heavy ? 0.35 : 0.29);
  Player.hitHeavy = heavy;
  Sound.whoosh(heavy ? 1.5 : 1);
  // Close a small gap against the target under the reticle. Never drag a retreating player forward.
  if (Player.onGround && Player.dashing <= 0 && !keyHeld('KeyS', 'ArrowDown') && input.touch.my < 0.1) {
    const target = punchTargets(heavy, 0.65)[0];
    if (target && target.d > 1.45 && target.dot > 0.78) {
      const step = clamp((target.d - 1.45) * 6, 0, 10);
      const dir = target.tp.sub(Player.pos).setY(0).normalize();
      Player.vel.addScaledVector(dir, step);
    }
  }
}

export function punchTargets(heavy = false, buffer = 0) {
  const eye = Player.eyePos(),
    dir = Player.forward(V3());
  const reach = Player.reach + (heavy ? 0.6 : 0) + buffer;
  const cone = heavy ? 0.55 : 0.66,
    cands = [];
  for (const e of Game.enemies) {
    if (e.dead || e.removed || (e.state === 'drop' && e.pos.y > 2)) continue;
    const eReach = reach + (e.def.fly ? 0.95 : 0);
    const eR = e.def.r + (e.def.fly ? 0.35 : 0);
    const hd = dist2(e.pos.x, e.pos.z, eye.x, eye.z);
    if (hd > eReach + eR) continue;
    const aimY = eye.y + (dir.y * hd) / Math.max(0.2, Math.hypot(dir.x, dir.z));
    const tp = e.def.fly ? e.center.clone() : V3(e.pos.x, clamp(aimY, e.pos.y + 0.2, e.pos.y + e.def.h - 0.1), e.pos.z);
    const v = tp.clone().sub(eye),
      d = v.length() - eR;
    if (d > eReach) continue;
    const dot = v.normalize().dot(dir);
    const eCone = e.def.fly ? Math.min(cone, 0.44) : cone;
    if (dot < (d < 0.8 ? 0.18 : eCone)) continue;
    if (!(e.def.fly && d < 2.2) && World.raycast(eye, v, d + 0.01) < d) continue;
    cands.push({ e, d, tp, dot, score: d + (1 - dot) * 2.5 });
  }
  return cands.sort((a, b) => a.score - b.score);
}

export function resolvePunch(heavy) {
  const eye = Player.eyePos(),
    dir = Player.forward(V3());
  const reach = Player.reach + (heavy ? 0.6 : 0),
    cone = heavy ? 0.55 : 0.66;
  const cands = punchTargets(heavy);
  // hydrogen tanks
  for (const t of Game.tanks) {
    if (t.exploded) continue;
    const v = t.center.clone().sub(eye);
    const d = v.length() - 0.5;
    if (d < reach && v.normalize().dot(dir) > cone - 0.1) {
      t.ignite(_v2.set(dir.x, 0, dir.z).normalize(), heavy ? 26 : 18);
      FX.sparkBurst(t.center, 0xffd23f, 10, 8);
      floatText(t.center.clone(), 'IGNITED!', 'word', { color: '#ff6a2a' });
      FX.hitstop(0.05);
    }
  }
  // parry projectiles
  for (const p of Projectiles.list) {
    if (p.friendly || p.kind !== 'dart') continue;
    const v = p.pos.clone().sub(eye);
    const d = v.length();
    if (d < reach + 0.8 && v.normalize().dot(dir) > 0.45) Projectiles.reflect(p, dir);
  }
  if (!cands.length) {
    if (heavy) {
      FX.shake(0.05);
    }
    return;
  }
  const maxT = heavy ? 6 : 3;
  let anyCrit = false,
    killed = 0;
  cands.slice(0, maxT).forEach((c, i) => {
    const e = c.e,
      primary = i === 0;
    const crit = Math.random() < Player.crit + (heavy ? 0.08 : 0);
    anyCrit = anyCrit || crit;
    const dmg = Player.dmg * (heavy ? 2.1 : 1) * (crit ? 2.5 : 1) * (primary ? 1 : 0.65) * rand(0.9, 1.1);
    const hdir = new THREE.Vector3(e.pos.x - Player.pos.x, 0, e.pos.z - Player.pos.z)
      .normalize()
      .lerp(_v2.set(dir.x, 0, dir.z).normalize(), 0.5)
      .normalize();
    if (e.def.fly) hdir.y = dir.y;
    const up = (heavy ? 6.5 : 2) + Math.max(0, Player.pitch) * 9;
    const wasAlive = !e.dead;
    const dealt = e.damage(dmg, {
      dir: hdir,
      knock: Player.knock * (heavy ? 1.9 : 0.4) * (crit ? 1.5 : 1),
      up,
      crit,
      heavy,
      source: 'punch',
      overkill: dmg - e.hp,
    });
    if (wasAlive) damageNumber(e, dealt, crit);
    if (wasAlive && e.dead) killed++;
    // contact fx
    const cp = c.tp.clone().addScaledVector(dir, -Math.min(e.def.r * 0.8, c.d + e.def.r - 0.3));
    const side = _v1.set(-dir.z, 0, dir.x).normalize().clone();
    FX.sparkDir(cp, side, crit ? 0xffd23f : 0xffe7a8, crit ? 9 : 5, 9, 0.5, 0.035);
    FX.sparkDir(cp, side.negate(), crit ? 0xffd23f : 0xffe7a8, crit ? 9 : 5, 9, 0.5, 0.035);
    FX.sparkDir(cp, dir, 0x6ff7ff, 6, 10, 0.5, 0.03);
    if (primary) {
      const rp = cp.clone().addScaledVector(dir, 0.35);
      FX.ring(rp.x, rp.y, rp.z, crit ? 0xffd23f : 0xfff1c4, heavy ? 0.85 : 0.5, 0.14, 0.1, dir);
      // At point-blank range the flash can sit directly against the next robot.
      const power = (heavy ? 19 : 11) * clamp(c.d / 2.25, 0.25, 1);
      FX.light(cp, crit ? 0xffc040 : 0xbfefff, power, 0.1, 6);
    }
    if (Player.vials.tesla > 0 && primary) chainLightning(e, 3, Player.dmg * 0.6);
    else if (Player.mut.static && primary && Math.random() < 0.2 * Player.mut.static)
      chainLightning(e, 2 + Player.mut.static, Player.dmg * 0.5);
    if (heavy && Player.giant > 0.5) {
      FX.ring(e.pos.x, 0.1, e.pos.z, 0xffa65c, 4, 0.4);
    }
    addCombo();
  });
  const big = heavy || anyCrit;
  FX.hitstop(big ? (heavy ? 0.062 : 0.045) : 0.019 + Math.min(0.016, cands.length * 0.003 + killed * 0.006));
  FX.shake(heavy ? 0.32 : anyCrit ? 0.24 : 0.14);
  FX.kick.pitch += heavy ? 0.035 : 0.015;
  FX.kick.yaw += rand(-0.012, 0.012);
  FX.kick.roll += (Player.punchSide ? 1 : -1) * (heavy ? 0.03 : 0.015);
  FX.fovKick -= heavy ? 4 : 2;
  Screen.chroma = Math.max(Screen.chroma, big ? 1 : 0.4);
  Sound.punch(heavy ? 1.7 : 1, anyCrit);
  if (anyCrit && !heavy) floatText(cands[0].tp.clone().add(_v1.set(0, 0.6, 0)), 'CRIT!', 'crit-word', { color: '#ffd23f' });
}

export function chainLightning(from, n, dmg) {
  let src = from.center.clone();
  const hit = new Set([from]);
  for (let k = 0; k < n; k++) {
    let best = null,
      bd = 7.5;
    for (const e of Game.enemies) {
      if (e.dead || hit.has(e) || e.state === 'drop') continue;
      const d = e.center.distanceTo(src);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) break;
    hit.add(best);
    const to = best.center.clone();
    FX.lightning(src, to, 0xd4ff4a, 8, 0.45, 0.06);
    const d = best.damage(dmg, { dir: to.clone().sub(src).setY(0).normalize(), knock: 4, stun: 0.35 });
    damageNumber(best, d, false, '#d4ff4a');
    FX.sparkBurst(to, 0xd4ff4a, 8, 6);
    src = to;
  }
  if (hit.size > 1) {
    Sound.zap();
    FX.light(from.center, 0xd4ff4a, 50, 0.12);
  }
}

export function zap(fromPos, e, dmg) {
  const to = e.center.clone();
  FX.lightning(fromPos, to, 0xd4ff4a, 9, 0.5, 0.05);
  const d = e.damage(dmg, { dir: to.clone().sub(Player.pos).setY(0).normalize(), knock: 3, stun: 0.25 });
  damageNumber(e, d, false, '#d4ff4a');
  FX.sparkBurst(to, 0xd4ff4a, 6, 6);
  Sound.zap();
}

export function wheek() {
  if (Player.wheekCd > 0) return;
  Player.wheekCd = Player.wheekMax;
  const amp = Player.mut.amp || 0,
    range = 8.5 * (1 + 0.5 * amp) * (1 + Player.giant),
    dir = Player.forward(new THREE.Vector3());
  Paws.wheekT = 0;
  Sound.wheek(true);
  FX.shake(0.32);
  Screen.chroma = 1.4;
  FX.fovKick += 6;
  const eye = Player.eyePos();
  for (let i = 0; i < 4; i++)
    setTimeout(() => {
      const p = eye.clone().addScaledVector(dir, 3 + i * 2);
      FX.ring(p.x, p.y, p.z, 0xfff4c4, 1.1 + i * 0.9, 0.3, 0.4, dir, 0.55);
    }, i * 60);
  Hud.shout('WHEEEEK!');
  let n = 0;
  for (const e of Game.enemies) {
    if (e.removed || e.state === 'drop') continue;
    const v = e.center.clone().sub(eye),
      d = v.length() - e.def.r;
    if (d > range) continue;
    if (v.normalize().dot(dir) < 0.3 && d > 1.5) continue;
    const hd = _v2.set(v.x, 0, v.z).normalize().clone();
    const dmg = 8 * (1 + amp) * (Player.giant > 0.5 ? 2 : 1);
    const dealt = e.damage(dmg, { dir: hd, knock: 18, up: 6, stun: 1.4, source: 'wheek', launch: true });
    if (!e.dead || dealt) damageNumber(e, dealt, false, '#fff4c4');
    if (e.stun > 0) e.ensureStars && e.ensureStars();
    n++;
  }
  for (const p of Projectiles.list) if (!p.friendly && p.kind === 'dart' && p.pos.distanceTo(eye) < range) Projectiles.reflect(p, dir);
  if (n) FX.hitstop(0.06);
}

export function fireLaser(dt) {
  const dir = Player.forward(new THREE.Vector3());
  const eye = Player.eyePos();
  const tWorld = World.raycast(eye, dir, 45);
  const end = eye.clone().addScaledVector(dir, tWorld);
  const dps = 78 * (Player.dmg / 12);
  Player.laserTick -= dt;
  const tick = Player.laserTick <= 0;
  if (tick) Player.laserTick = 0.12;
  for (const e of Game.enemies) {
    if (e.removed || e.state === 'drop') continue;
    const c =
      e.def.fly || e.state === 'ragdoll'
        ? e.center.clone()
        : new THREE.Vector3(
            e.pos.x,
            clamp(
              eye.y + (dir.y * dist2(e.pos.x, e.pos.z, eye.x, eye.z)) / Math.max(0.2, Math.hypot(dir.x, dir.z)),
              e.pos.y + 0.2,
              e.pos.y + e.def.h,
            ),
            e.pos.z,
          );
    const v = c.clone().sub(eye),
      along = v.dot(dir);
    if (along < 0 || along > tWorld + e.def.r) continue;
    const perp = v.addScaledVector(dir, -along).length();
    if (perp < e.def.r + 0.35) {
      e.accLaser = (e.accLaser || 0) + dps * dt;
      if (tick) {
        const d = e.damage(e.accLaser, { dir: _v2.set(dir.x, 0, dir.z).normalize().clone(), knock: 2.5, burn: 1 });
        damageNumber(e, d, false, '#ff4fa3');
        e.accLaser = 0;
        FX.sparkBurst(c, 0xff4fa3, 4, 6);
      }
    }
  }
  for (const t of Game.tanks)
    if (!t.exploded && t.center.distanceTo(eye) < tWorld + 0.5) {
      const v = t.center.clone().sub(eye);
      const al = v.dot(dir);
      if (al > 0 && v.addScaledVector(dir, -al).length() < 0.6) t.explode();
    }
  Lasers.show(eye, dir, end);
  if (Math.random() < dt * 40) FX.sparkBurst(end, 0xff4fa3, 3, 7);
  if (tick && end.y < 0.2) FX.decal(end.x, end.z, 0x1a0a0a, 0.8);
  FX.light(end, 0xff4fa3, 20, 0.06, 6);
  FX.shake(0.02);
  Screen.chroma = Math.max(Screen.chroma, 0.25);
}

export function stomp() {
  Sound.step(true);
  FX.shake(0.22);
  FX.dust(Player.pos.x, Player.pos.z, 6, 2.5);
  FX.ring(Player.pos.x, 0.08, Player.pos.z, 0xffa65c, 4, 0.35);
  for (const e of Game.enemies)
    if (!e.dead && !e.def.fly && e.state !== 'drop' && dist2(e.pos.x, e.pos.z, Player.pos.x, Player.pos.z) < 3.4) {
      _v1.set(e.pos.x - Player.pos.x, 0, e.pos.z - Player.pos.z).normalize();
      const d = e.damage(10, { dir: _v1, knock: 8, up: 6 });
      damageNumber(e, d, false);
    }
}

export function ram(e) {
  if (Player.zoomHit.has(e) || e.dead) return;
  Player.zoomHit.set(e, FX.time + 0.45);
  _v1.set(Player.vel.x, 0, Player.vel.z).normalize();
  const d = e.damage(Player.giant > 0.5 ? 20 : 15, { dir: _v1, knock: 16, up: 8, heavy: true, launch: true });
  damageNumber(e, d, false);
  Sound.punch(1.2);
  FX.hitstop(0.03);
  FX.shake(0.15);
  FX.sparkBurst(e.center, 0x6fe3ff, 10, 10);
  addCombo();
  if (Math.random() < 0.4)
    floatText(e.center.clone(), pick(['BOWLED!', 'STRIKE!', 'ZOOM!', 'BEEP BEEP!']), 'word', { color: '#6fe3ff', impact: true });
}

export function nearestEnemy(range) {
  let best = null,
    bd = range;
  for (const e of Game.enemies) {
    if (e.dead || e.state === 'drop') continue;
    const d = e.center.distanceTo(camera.position);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

export function pawPos() {
  return _v2
    .copy(camera.position)
    .add(Player.forward(_v3).multiplyScalar(0.7))
    .add(_v1.set(0, -0.35, 0))
    .clone();
}
