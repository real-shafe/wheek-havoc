// A robot: taking damage, dying, and how the ones on foot move and attack.
// Wasps and the boss have their own files for that.
import * as THREE from 'three';
import { rand, clamp, lerp, damp, easeOutExpo, wrapAngle, dist2, TAU } from '../math.js';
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
import { floatText, bark } from '../ui/callouts.js';
import { buildModel } from './enemy-models.js';
import { updateDrone } from './drone.js';
import { updateBoss, updateBossDeath } from './boss.js';
import { Gibs } from './gibs.js';
import { Player } from '../player/player.js';
import { explosion, slamWave } from '../game/blasts.js';
import { onKill } from '../game/rewards.js';
import { Game } from '../game/game.js';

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
    const P = Player,
      d = this.def;
    this.stateT += dt;
    this.flash -= dt;
    this.faceT -= dt;
    this.hitstun -= dt;
    this.bowlCd -= dt;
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

    if (this.state === 'ragdoll') return this.updateRagdoll(dt);
    if (this.state === 'bossdeath') return updateBossDeath(this, dt);
    if (this.removed) return;
    if (this.type === 'boss') return updateBoss(this, dt);
    if (this.type === 'drone') return updateDrone(this, dt);

    // ---- ground units
    const dx = P.pos.x - this.pos.x,
      dz = P.pos.z - this.pos.z,
      dist = Math.hypot(dx, dz);
    const toP = Math.atan2(dx, dz);
    let want = 0,
      wantYaw = toP,
      moveDir = toP;
    if (this.state === 'drop') {
      this.vel.y -= 38 * dt;
      this.pos.y += this.vel.y * dt;
      this.group.rotation.y = this.yaw = toP;
      if (this.pos.y <= this.ground) {
        this.pos.y = this.ground;
        this.state = 'chase';
        this.stateT = 0;
        this.sqv = -14;
        this.vel.set(0, 0, 0);
        FX.dust(this.pos.x, this.pos.z, this.type === 'brute' ? 16 : 8, 1.2);
        FX.ring(this.pos.x, 0.06, this.pos.z, 0xffffff, this.type === 'brute' ? 4 : 2.2, 0.35);
        if (dist < 14) {
          FX.shake(this.type === 'brute' ? 0.35 : 0.08);
          Sound.land(this.type === 'brute' ? 1.5 : 0.6);
        }
        if (Math.random() < 0.3) bark(this);
      }
      return;
    }
    const stunned = this.stun > 0 || this.hitstun > 0;
    if (this.stun > 0) this.stun -= dt;
    this.cd -= dt;
    this.hopCd = (this.hopCd || 0) - dt;
    const vReach = d.h + 0.7;
    if (!stunned) {
      if (this.state === 'chase') {
        // surround the player instead of queueing
        const perched = P.pos.y > this.pos.y + 0.55;
        const flankAng = !perched && dist > 3.2 ? this.flank * clamp((dist - 3) / 6, 0, 1) * 0.9 : 0;
        moveDir = toP + flankAng;
        want = d.speed * this.speedMul * (this.chill > 0 ? 0.45 : 1);
        if (this.type === 'brute' && dist < 11 && dist > 4 && this.cd <= 0 && !perched) {
          this.state = 'windup';
          this.stateT = 0;
          this.mode = 'charge';
          this.chargeYaw = toP;
          Sound.beep();
          FX.puff(this.center, 0xffffff, 4, 0.4, 2);
        } else if (dist < d.range + 0.3 && this.cd <= 0 && P.pos.y - this.pos.y < vReach && this.pos.y - P.pos.y < 2.2) {
          this.state = 'windup';
          this.stateT = 0;
          this.mode = this.type === 'brute' ? 'slam' : 'swing';
          Sound.beep();
        }
        // Brake before entering the player's camera. Leave a window to read the wind-up.
        if (dist < d.range + 0.5 && !perched) want *= clamp((dist - d.range * 0.88) / 0.85, 0, 1);
        if (Math.random() < dt * 0.02) bark(this);
      } else if (this.state === 'windup') {
        want = 0;
        const wu = d.windup * (this.mode === 'charge' ? 1.1 : 1);
        if (this.mode === 'charge') {
          if (this.stateT < wu * 0.7) this.chargeYaw = toP;
          wantYaw = this.chargeYaw;
          if (Math.random() < dt * 8) FX.dust(this.pos.x, this.pos.z, 2, 0.6);
        }
        if (this.stateT > wu) {
          this.state = this.mode === 'charge' ? 'charge' : 'attack';
          this.stateT = 0;
          this.hitDone = false;
          if (this.mode === 'swing') {
            this.vel.x += Math.sin(toP) * 2.85;
            this.vel.z += Math.cos(toP) * 2.85;
          }
          if (this.mode === 'charge') {
            Sound.stomp();
            FX.shake(0.15);
          }
        }
      } else if (this.state === 'attack') {
        want = 0;
        if (!this.hitDone && this.stateT > 0.07) {
          this.hitDone = true;
          if (this.mode === 'slam') {
            slamWave(this.pos.x, this.pos.z, 3.6, d.dmg * 0.8, 0xffc81e);
            Sound.stomp();
            FX.shake(0.3);
          } else {
            const fwdDot = Math.cos(wrapAngle(toP - this.yaw));
            if (dist < d.range + 0.9 && fwdDot > 0.2 && P.pos.y - this.pos.y < vReach && this.pos.y - P.pos.y < 2.2) P.hurt(d.dmg, this);
            Sound.whoosh(0.6);
          }
        }
        if (this.stateT > 0.4) {
          this.state = 'chase';
          this.cd = d.cd * rand(0.8, 1.3);
        }
      } else if (this.state === 'charge') {
        moveDir = wantYaw = this.chargeYaw;
        want = 15;
        if (Math.random() < dt * 20) FX.dust(this.pos.x, this.pos.z, 1, 0.8);
        if (!this.hitDone && dist < d.r + 0.9 && Math.abs(P.pos.y - this.pos.y) < 2.5) {
          this.hitDone = true;
          P.hurt(d.dmg, this, 16);
        }
        for (const e of Game.enemies)
          if (
            e !== this &&
            !e.dead &&
            e.type !== 'boss' &&
            dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z) < d.r + e.def.r + 0.2 &&
            e.bowlCd <= 0
          ) {
            e.bowlCd = 0.5;
            _v2.set(Math.sin(this.chargeYaw), 0, Math.cos(this.chargeYaw));
            e.damage(25, { dir: _v2, knock: 14, up: 7, heavy: true, launch: true });
            Sound.punch(1.2);
            FX.sparkBurst(e.center, 0xffd23f, 8);
          }
        if (this.stateT > 1.3) {
          this.state = 'chase';
          this.cd = d.cd;
        }
      }
    }
    // face direction
    const turn = this.state === 'charge' ? 2 : stunned ? 0 : 7;
    this.yaw += wrapAngle(wantYaw - this.yaw) * Math.min(1, turn * dt);
    this.group.rotation.y = this.yaw;
    // locomotion
    const onGround = this.pos.y <= this.ground + 0.01 && this.vel.y <= 0;
    if (onGround && !stunned) {
      const perched = this.state === 'chase' && P.pos.y > this.pos.y + 0.55;
      const aheadBlocked =
        want > 0 &&
        World.blocked(this.pos.x + Math.sin(moveDir) * (d.r + 0.8), this.pos.z + Math.cos(moveDir) * (d.r + 0.8), d.r * 0.8, this.pos.y);
      // Hop right up onto crates, books, cages, or benches when the player perches above!
      if (perched && this.hopCd <= 0 && (dist < 6.0 || aheadBlocked)) {
        const dy = clamp(P.pos.y - this.pos.y, 0.8, 5.0);
        this.vel.y = Math.sqrt(2 * 32 * (dy + 0.85));
        this.vel.x = Math.sin(toP) * (d.speed * 0.95);
        this.vel.z = Math.cos(toP) * (d.speed * 0.95);
        this.hopCd = rand(0.85, 1.45);
        this.sqv += 10;
        FX.dust(this.pos.x, this.pos.z, 5, 0.7);
      } else {
        let tx = Math.sin(moveDir) * want,
          tz = Math.cos(moveDir) * want;
        // obstacle avoidance: feel ahead (skip sidestepping if jumping onto player's perch)
        if (aheadBlocked && !(perched && dist < 4.5)) {
          const side = World.blocked(
            this.pos.x + Math.sin(moveDir + 1) * 1.6,
            this.pos.z + Math.cos(moveDir + 1) * 1.6,
            d.r * 0.8,
            this.pos.y,
          )
            ? -1
            : 1;
          tx = Math.sin(moveDir + side * 1.3) * want;
          tz = Math.cos(moveDir + side * 1.3) * want;
        }
        const acc = this.state === 'charge' ? 6 : 9;
        this.vel.x += (tx - this.vel.x) * Math.min(1, acc * dt);
        this.vel.z += (tz - this.vel.z) * Math.min(1, acc * dt);
      }
    } else if (!onGround && !stunned && this.state === 'chase' && P.pos.y > this.pos.y - 0.5) {
      // Gentle air steering onto the prop top so hops land cleanly on crates/benches
      this.vel.x = damp(this.vel.x, Math.sin(toP) * d.speed * 0.9, 3.2, dt);
      this.vel.z = damp(this.vel.z, Math.cos(toP) * d.speed * 0.9, 3.2, dt);
    } else {
      const fr = Math.exp(-(onGround ? 7 : 0.6) * dt);
      this.vel.x *= fr;
      this.vel.z *= fr;
    }
    this.integrate(dt);
    if (this.state === 'charge' && this.hitWall) {
      this.state = 'stunned';
      this.stun = 2.2;
      this.state = 'chase';
      this.cd = d.cd + 2.2;
      FX.shake(0.35);
      Sound.clang();
      FX.sparkBurst(this.center, 0xffd23f, 18, 10);
      floatText(this.center, 'DAZED!', 'word', { color: '#ffd23f' });
      this.ensureStars();
    }
    this.animateBiped(dt, Math.hypot(this.vel.x, this.vel.z), stunned);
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
