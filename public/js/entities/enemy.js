// A robot: its state, taking damage and dying. How it moves and attacks is in walker.js, drone.js and boss.js.
import * as THREE from 'three';
import { rand, clamp, lerp, damp, easeOutExpo, TAU } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { HALF } from '../config/arena.js';
import { ENEMY_TYPES } from '../config/enemies.js';
import { scene, camera } from '../render/scene.js';
import { FACE, faceTex } from '../render/textures.js';
import { glowMat } from '../render/materials.js';
import { consolidate } from '../render/merge.js';
import { Sound } from '../audio/sound.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { floatText } from '../ui/callouts.js';
import { buildModel } from './enemy-models.js';
import { updateDrone } from './drone.js';
import { updateBoss, updateBossDeath } from './boss.js';
import { Gibs } from './gibs.js';
import { Player } from '../player/player.js';
import { explosion } from '../game/blasts.js';
import { onKill } from '../game/rewards.js';
import { Game } from '../game/game.js';
import { updateWalker } from './walker.js';

const MAT_FLASH = new THREE.Color(1, 0.59, 0.18);
let enemyId = 0;
const ROBOT_GEO_CACHE = new Map();

export class Enemy {
  constructor(type, x, z, opts = {}) {
    this.type = type;
    this.def = ENEMY_TYPES[type];
    this.id = ++enemyId;
    const scaleHp = opts.hpMul || 1;
    this.maxHp = this.hp = Math.round(this.def.hp * scaleHp);
    this.group = new THREE.Group();
    this.pos = this.group.position;
    this.vel = new THREE.Vector3();
    this.yaw = rand(0, TAU);
    this.state = 'drop';
    this.stateT = 0;
    this.cd = rand(0.4, 1.4);
    this.flash = 0;
    this.sq = 0;
    this.sqv = 0;
    this.stun = 0;
    this.hitstun = 0;
    this.dead = false;
    this.phase = rand(0, TAU);
    this.faceT = 0;
    this.ground = 0;
    this.spin = new THREE.Vector3();
    this.flank = rand(-1, 1);
    this.attackN = 0;
    this.bowlCd = 0;
    this.burn = 0;
    this.chill = 0;
    this.vent = 0;
    this.mats = [];
    this.gibs = [];
    this.parts = {};
    this.speedMul = opts.speedMul || 1;
    this.variant = opts.variant ?? (type === 'tech' ? this.id % 5 : type === 'intern' ? this.id % 3 : 0);
    if (this.def.fly) this.orbit = rand(0, TAU);
    buildModel(this);
    this.rig.userData.base = this.rig.scale.x;
    this._c = new THREE.Vector3();
    const keep = new Set([
      this.parts.antBall,
      this.syrLiquid,
      this.ventGlow,
      this.parts.wheel,
      this.parts.runnerWheel,
      this.parts.mono,
      this.parts.prop,
      this.parts.tray,
      this.parts.tail,
      ...(this.parts.rotors || []),
    ]);
    consolidate(
      this.group,
      (o) =>
        keep.has(o) ||
        o.material === this.faceMat ||
        (this.parts.wings && this.parts.wings.some((w) => w.w === o || w.w === o.parent)) ||
        (this.parts.tail && o.parent === this.parts.tail),
      ROBOT_GEO_CACHE,
      `${type}:${this.variant}`,
    );
    this.pos.set(x, opts.y ?? (this.def.fly ? 4.2 : 13 + rand(0, 3)), z);
    if (opts.walkIn) {
      this.pos.y = 0;
      this.state = 'chase';
    }
    scene.add(this.group);
    if (this.type !== 'boss' && !opts.walkIn) FX.ring(x, 0.05, z, 0xff3030, 1.7, 0.8, 0.6);
  }
  mat(base) {
    const m = base.clone();
    m.userData.e0 = m.emissive ? m.emissive.clone() : null;
    this.mats.push(m);
    return m;
  }
  setFace(k) {
    if (this.faceMat && this.faceK !== k) {
      this.faceK = k;
      this.faceMat.map = faceTex[k];
    }
  }
  /* ---------- combat */
  // Death is final. Reactive Spines can kill an enemy in the middle of its own attack, and the rest of
  // that update used to move it back to 'chase': it kept attacking, and damage() ignores the dead.
  get state() {
    return this._state;
  }
  set state(next) {
    if (!this.dead || next === 'ragdoll' || next === 'bossdeath') this._state = next;
  }
  get center() {
    return this._c.set(this.pos.x, this.pos.y + (this.def.fly ? 0 : this.def.h * 0.55), this.pos.z);
  }
  hitHeight() {
    return this.def.fly ? this.pos.y : this.pos.y + this.def.h * 0.6;
  }
  damage(amount, o = {}) {
    if (this.state === 'drop' && this.pos.y > 2) return 0;
    const dir = o.dir || _v1.set(0, 0, 0);
    if (this.dead) {
      // juggling corpses
      if (this.state === 'ragdoll') {
        this.vel.addScaledVector(dir, (o.knock || 6) * 0.8);
        this.vel.y = Math.max(this.vel.y, 6);
        this.ragT = Math.min(this.ragT, 0.5);
      }
      return 0;
    }
    let amt = amount;
    if (this.type === 'boss' && this.vent > 0) amt *= 2;
    if (this.type === 'brute' && this.stun > 0) amt *= 1.5;
    this.hp -= amt;
    this.flash = 0.08;
    this.sqv -= 6 * Math.min(2, (o.knock || 4) / 6);
    this.faceT = 0.3;
    if (this.type !== 'boss') this.setFace(FACE.hurt);
    const armor = this.def.armor ? (this.type === 'boss' ? 0.03 : 0.3) : 1;
    const kb = ((o.knock ?? 6) * armor) / Math.sqrt(this.def.mass);
    this.vel.x += dir.x * kb;
    this.vel.z += dir.z * kb;
    const up = (o.up ?? 0) * armor;
    if (up > 0 && !this.def.fly) {
      this.vel.y = Math.max(this.vel.y, up / Math.sqrt(this.def.mass));
    }
    if (this.def.fly) this.vel.y = clamp(this.vel.y + dir.y * kb * 0.35 + up * 0.14, -8, 3.8);
    const big = o.heavy || o.crit || o.stun || o.launch;
    if (!this.def.armor || (big && this.type === 'brute' && this.state !== 'charge')) {
      if (big || this.state === 'chase' || this.state === 'dive') {
        this.hitstun = big ? 0.4 : 0.12;
        if (this.state !== 'chase' && this.state !== 'drop') {
          this.state = 'chase';
          this.cd = Math.max(this.cd, 0.5);
        }
      } else this.flinch = 0.12; // jabs don't cancel a wind-up: the robot still swings
    }
    if (o.stun) this.stun = Math.max(this.stun, o.stun);
    if (o.burn) this.burn = Math.max(this.burn, o.burn);
    if (this.hp <= 0) this.kill(o);
    return amt;
  }
  kill(o = {}) {
    if (this.dead) return;
    this.dead = true;
    this.setFace(FACE.dead);
    onKill(this, o);
    const big = o.heavy || o.crit || o.launch || this.type === 'drone' || (o.overkill ?? 0) > 12;
    if (this.type === 'boss') {
      this.state = 'bossdeath';
      this.stateT = 0;
      return;
    }
    if (big || Math.random() < 0.35) {
      this.state = 'ragdoll';
      this.ragT = this.type === 'drone' ? 2.5 : rand(0.7, 1.0);
      const d = o.dir || _v1.set(rand(-1, 1), 0, rand(-1, 1)).normalize();
      const f = ((o.knock || 8) * (o.heavy ? 1.6 : 1.1)) / Math.sqrt(this.def.mass);
      this.vel.set(d.x * f + this.vel.x * 0.3, Math.max(this.vel.y, rand(6, 9) / Math.sqrt(this.def.mass)), d.z * f + this.vel.z * 0.3);
      this.spin.set(rand(-12, 12), rand(-8, 8), rand(-12, 12));
    } else this.explode(o);
  }
  explode(o = {}) {
    if (this.exploded) return;
    this.exploded = true;
    const c = this.center.clone();
    const big = this.type === 'brute' || this.type === 'boss';
    const camD = c.distanceTo(camera.position),
      closeK = clamp((camD - 1.5) / 4, 0.35, 1);
    FX.blast(c.x, c.y, c.z, 0xffa040, big ? 3.5 : 1.8, 0.28);
    FX.sparkBurst(c, 0xffc060, big ? 40 : 18, big ? 16 : 12, 0.06 * closeK);
    FX.sparkBurst(c, 0x6ff7ff, 8, 9, 0.04);
    FX.puff(c, 0x3a3f42, big ? 12 : 5, (big ? 0.8 : 0.4) * closeK, 3, 0.9);
    FX.debris(c, o.dir, big ? 18 : 9);
    FX.decal(this.pos.x, this.pos.z, 0x111416, big ? 4 : 2.2);
    FX.light(c, 0xffa040, (big ? 90 : 42) * closeK, 0.2, 12);
    FX.ring(this.pos.x, 0.08, this.pos.z, 0xffb347, big ? 5 : 2.6, 0.35);
    FX.shake(big ? 0.5 : 0.18);
    Sound.robotPop(big);
    // detach parts as tumbling gibs
    for (const part of this.gibs) Gibs.add(part, o.dir, this.type === 'brute' ? 1.4 : 1);
    if (Player.mut.volatile)
      explosion(c, 3 + Player.mut.volatile * 0.6, 18 * Player.mut.volatile, { fromEnemy: this, color: 0xff7a2a, noPlayer: true });
    this.remove();
  }
  remove() {
    scene.remove(this.group);
    this.removed = true;
  }
  /* ---------- per-frame */
  update(dt) {
    this.stateT += dt;
    this.flash -= dt;
    this.faceT -= dt;
    this.hitstun -= dt;
    this.bowlCd -= dt;
    this.animateHit(dt);
    if (this.state === 'ragdoll') return this.updateRagdoll(dt);
    if (this.state === 'bossdeath') return updateBossDeath(this, dt);
    if (this.removed) return;
    if (this.type === 'boss') updateBoss(this, dt);
    else if (this.type === 'drone') updateDrone(this, dt);
    else updateWalker(this, dt);
  }
  // Squash, hit flash, burning and chilled tints, face and stars.
  animateHit(dt) {
    // squash spring
    this.sqv += (-this.sq * 260 - this.sqv * 13) * dt;
    this.sq += this.sqv * dt * 0.06;
    const s = clamp(this.sq, -0.45, 0.45);
    const b = this.rig.userData.base;
    this.rig.scale.set(b * (1 - s * 0.5), b * (1 + s), b * (1 - s * 0.5));
    // flash
    const fl = this.flash > 0;
    const warning = this.state === 'windup' && this.stun <= 0;
    const signal = warning ? 0.29 + 0.18 * Math.sin(this.stateT * 31) : 0;
    for (const m of this.mats)
      if (m.emissive) {
        if (fl) m.emissive.copy(MAT_FLASH);
        else if (warning) m.emissive.setRGB(signal, 0.018, 0.004);
        else if (m.userData.e0) m.emissive.copy(m.userData.e0);
        m.emissiveIntensity = fl ? 0.46 : 1;
      }
    if (this.burn > 0) {
      this.burn -= dt;
      for (const m of this.mats)
        if (m.emissive && !fl) m.emissive.setRGB(0.6 * Math.min(1, this.burn), 0.12 * Math.min(1, this.burn), 0.05);
    }
    if (this.chill > 0) {
      this.chill -= dt;
      for (const m of this.mats)
        if (m.emissive && !fl)
          m.emissive.setRGB(0.08 * Math.min(1, this.chill), 0.36 * Math.min(1, this.chill), 0.58 * Math.min(1, this.chill));
    }
    if (this.faceT <= 0 && !this.dead && this.type !== 'boss')
      this.setFace(
        this.stun > 0
          ? FACE.dizzy
          : this.state === 'windup' || this.state === 'charge' || this.state === 'attack'
            ? FACE.angry
            : this.type === 'brute'
              ? FACE.angry
              : this.type === 'intern'
                ? FACE.nervous
                : FACE.calm,
      );
    if (this.starsGroup) {
      this.starsGroup.visible = this.stun > 0 && !this.dead;
      this.starsGroup.rotation.y += dt * 6;
    }
  }
  integrate(dt) {
    this.vel.y -= (this.def.fly ? 0 : 32) * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;
    const g = World.resolve(this.pos, this.def.r, this.def.h, 0.45, !!this.breaching);
    this.hitWall = World.hitWall;
    if (this.breaching && this.pos.z > -HALF + 2.5) this.breaching = false;
    this.ground = g;
    if (this.pos.y < g) {
      if (this.vel.y < -9) {
        this.vel.y *= -0.3;
        FX.dust(this.pos.x, this.pos.z, 5, 0.8);
        Sound.land(0.5);
        this.sqv -= 8;
      } else this.vel.y = 0;
      this.pos.y = g;
    }
  }
  animateBiped(dt, sp, stunned) {
    const P = this.parts;
    this.phase += dt * (2 + sp * 2.4);
    if (P.runnerWheel) {
      P.runnerWheel.rotation.x += dt * (1.8 + sp * 3.4);
      const lean = this.state === 'windup' ? -0.25 : this.state === 'attack' ? 0.42 : clamp(sp * 0.075, 0, 0.32);
      P.body.rotation.x = damp(P.body.rotation.x, this.hitstun > 0 ? -0.45 : lean, 12, dt);
      if (P.tray) P.tray.rotation.z = Math.sin(this.phase * 1.4) * (0.08 + Math.min(0.18, sp * 0.04));
      if (P.antBall) P.antBall.material.color.setRGB(0.4, 1.5 + Math.sin(FX.time * 7 + this.id) * 0.8, 2.2);
      return;
    }
    if (P.cartTop) {
      P.cartTop.rotation.y = Math.sin(this.phase * 0.9) * 0.2;
      P.cartTop.rotation.x = damp(
        P.cartTop.rotation.x,
        this.state === 'attack' ? 0.32 : this.hitstun > 0 ? -0.35 : Math.min(0.18, sp * 0.03),
        12,
        dt,
      );
      if (P.arms)
        P.arms.forEach((a, i) => {
          a.rotation.x = this.state === 'windup' ? -0.9 : this.state === 'attack' ? 0.7 : Math.sin(this.phase * 1.8 + i * Math.PI) * 0.4;
        });
      return;
    }
    if (!P.legs) return;
    const sw = Math.min(1, sp / 3) * 0.7;
    P.legs[0].rotation.x = Math.sin(this.phase) * sw;
    P.legs[1].rotation.x = -Math.sin(this.phase) * sw;
    let armR = -Math.sin(this.phase) * sw * 0.8,
      armL = Math.sin(this.phase) * sw * 0.8,
      lean = Math.min(0.25, sp * 0.04),
      headX = 0,
      armZ = 0;
    P.hips.position.y =
      (this.type === 'brute' ? 1.15 : this.type === 'boss' ? 1.4 : 0.78) + Math.abs(Math.sin(this.phase)) * 0.06 * Math.min(1, sp);
    if (this.state === 'windup') {
      const k = clamp(this.stateT / this.def.windup, 0, 1);
      if (this.mode === 'swing') {
        armR = lerp(armR, -2.8, easeOutExpo(k));
        lean = -0.2 * k;
      } else if (this.mode === 'slam') {
        armR = armL = lerp(0, -2.9, easeOutExpo(k));
        lean = -0.25 * k;
      } else if (this.mode === 'charge') {
        lean = 0.5 * k;
        armR = armL = 0.6 * k;
        headX = 0.3 * k;
        this.group.position.x += Math.sin(FX.time * 60) * 0.02;
      }
      if (P.antBall) P.antBall.material.color.setRGB(Math.sin(this.stateT * 40) > 0 ? 4 : 0.5, 0.1, 0.1);
    } else if (this.state === 'attack') {
      const k = clamp(this.stateT / 0.12, 0, 1);
      if (this.mode === 'slam') {
        armR = armL = lerp(-2.9, 0.4, easeOutExpo(k));
        lean = 0.35;
      } else {
        armR = lerp(-2.8, 0.9, easeOutExpo(k));
        lean = 0.3 * k;
      }
    } else if (this.state === 'charge') {
      lean = 0.55;
      armR = armL = 0.9;
      headX = 0.35;
    }
    if (P.antBall && this.state !== 'windup') P.antBall.material.color.setRGB(1.5 + Math.sin(FX.time * 4 + this.id) * 1, 0.1, 0.1);
    if (stunned && this.stun > 0) {
      headX = Math.sin(FX.time * 6) * 0.25;
      armZ = Math.sin(FX.time * 8) * 0.3;
      lean = -0.1;
    }
    if (this.hitstun > 0) {
      lean = -0.35;
      headX = -0.4;
    }
    P.arms[1].rotation.x = armR;
    P.arms[0].rotation.x = armL;
    P.arms[0].rotation.z = -armZ - 0.08;
    P.arms[1].rotation.z = armZ + 0.08;
    P.body.rotation.x = damp(P.body.rotation.x, lean, 14, dt);
    P.head.rotation.x = damp(P.head.rotation.x, headX, 12, dt);
    P.head.rotation.z = Math.sin(FX.time * 2 + this.id) * 0.06;
    if (P.prop) P.prop.rotation.y += dt * 25;
  }
  ensureStars() {
    if (this.starsGroup) return;
    const g = new THREE.Group();
    const m = glowMat(0xffe14a, 2.5);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), m);
      const a = (i / 4) * TAU;
      s.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7);
      g.add(s);
    }
    g.position.y = this.def.h + 0.3;
    this.group.add(g);
    this.starsGroup = g;
  }
  updateRagdoll(dt) {
    this.ragT -= dt;
    this.vel.y -= 26 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.group.rotation.x += this.spin.x * dt;
    this.group.rotation.z += this.spin.z * dt;
    this.group.rotation.y += this.spin.y * dt;
    if (Math.random() < dt * 30) FX.puff(this.center, 0x3d4246, 1, 0.25, 0.5, 0.5);
    if (Math.random() < dt * 25) FX.sparkBurst(this.center, 0xffb347, 2, 5);
    World.resolve(this.pos, this.def.r * 0.8, 1, 0);
    this.hitWall = World.hitWall;
    let boom = this.hitWall && Math.hypot(this.vel.x, this.vel.z) > 6;
    if (this.pos.y <= 0) {
      this.pos.y = 0;
      if (this.vel.y < -4) {
        this.vel.y *= -0.45;
        this.vel.x *= 0.7;
        this.vel.z *= 0.7;
        FX.dust(this.pos.x, this.pos.z, 5);
        Sound.land(0.6);
        if (this.type === 'drone') boom = true;
      } else this.vel.y = 0;
    }
    // bowling: flying corpses smash living robots
    const sp = this.vel.length();
    if (sp > 7)
      for (const e of Game.enemies) {
        if (e === this || e.dead || e.state === 'drop') continue;
        if (this.center.distanceTo(_v2.copy(e.center)) < this.def.r + e.def.r + 0.3 && e.bowlCd <= 0) {
          e.bowlCd = 0.4;
          _v1.copy(this.vel).setY(0).normalize();
          const dmg = 22 * (1 + (Player.mut.heavy || 0));
          e.damage(dmg, { dir: _v1, knock: 12, up: 6, heavy: true, launch: true });
          floatText(e.center.clone(), 'STRIKE!', 'word', { color: '#ffd23f', impact: true });
          Sound.punch(1.3);
          FX.hitstop(0.035);
          FX.shake(0.15);
          this.vel.multiplyScalar(0.7);
          boom = boom || Math.random() < 0.3;
        }
      }
    for (const t of Game.tanks)
      if (!t.exploded && this.pos.distanceTo(t.pos) < 1.3) {
        t.ignite(_v1.copy(this.vel).normalize());
        boom = true;
      }
    if (this.ragT <= 0 || boom) this.explode({ dir: _v1.copy(this.vel).normalize() });
  }
}
