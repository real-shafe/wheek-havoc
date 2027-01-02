// The guinea pig: stats, movement, taking hits and syringe powers.
import * as THREE from 'three';
import { rand, pick, clamp, damp, dist2 } from '../math.js';
import { V3, _v1, _v2, UP } from '../vectors.js';
import { SAVE } from '../save.js';
import { HALF } from '../config/arena.js';
import { VIALS } from '../config/upgrades.js';
import { camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { input, keyHeld, keyPressed } from '../input/state.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Paws } from '../render/paws.js';
import { Lasers } from '../render/lasers.js';
import { Screen } from '../render/screen-effects.js';
import { floatText, damageNumber } from '../ui/callouts.js';
import { Hud } from '../ui/hud.js';
import { punch, resolvePunch, zap, wheek, fireLaser, stomp, ram, nearestEnemy, pawPos } from './attacks.js';
import { explosion } from '../game/blasts.js';
import { resetCombo } from '../game/rewards.js';
import { Game } from '../game/game.js';

const RADIUS = 0.42;

export const Player = {
  pos: V3(),
  vel: V3(),
  yaw: 0,
  pitch: 0,
  eye: 1.25,
  ground: 0,
  onGround: true,
  coyote: 0,
  // a press counts for a moment, so that one just before landing or recovering is not lost
  jumpBuf: 0,
  dashBuf: 0,
  flopBuf: 0,
  punchBuf: 0,
  airJumps: 0,
  hp: 100,
  maxHp: 100,
  iframes: 0,
  dead: false,
  deadT: 0,
  dashCharges: 2,
  dashRecharge: 0,
  dashing: 0,
  dashDir: V3(),
  punchCd: 0,
  punchSide: 0,
  combo: 0,
  comboT: 0,
  hitT: -1,
  hitHeavy: false,
  wheekCd: 0,
  flopping: false,
  giant: 0,
  laserFiring: false,
  laserTick: 0,
  vials: {},
  mut: {},
  lookDX: 0,
  lookDY: 0,
  stepDist: 0,
  stepSide: 0,
  fallStart: 0,
  teslaT: 0,
  bobT: 0,
  landDip: 0,
  roll: 0,
  zoomHit: new Map(),
  reset() {
    this.mut = {};
    this.vials = {};
    Object.keys(VIALS).forEach((k) => (this.vials[k] = 0));
    this.maxHp = 100 + SAVE.perks.fluff * 15;
    this.hp = this.maxHp;
    this.pos.set(0, 0, HALF - 6);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.dead = false;
    this.deadT = 0;
    this.iframes = 0;
    this.dashing = 0;
    this.dashCharges = this.dashMax;
    this.dashRecharge = 0;
    this.ground = this.airJumps = this.coyote = this.jumpBuf = this.flopBuf = this.dashBuf = this.punchBuf = 0;
    this.lookDX = this.lookDY = this.stepDist = this.bobT = this.landDip = this.fallStart = this.comboT = this.punchSide = 0;
    this.zoomHit.clear();
    this.onGround = true;
    Paws.flopping = false;
    Paws.punch.forEach((p) => (p.t = -1));
    Paws.wheekT = Paws.hurtT = Paws.drinkT = -1;
    Paws.vial.visible = false;
    this.giant = 0;
    this.eye = 1.25;
    this.flopping = false;
    this.punchCd = 0;
    this.hitT = -1;
    this.combo = 0;
    this.wheekCd = 0;
    this.laserFiring = false;
    Sound.laserOn(false);
    this.roll = 0;
  },
  /* derived stats */
  get dmg() {
    return 12 * (1 + 0.1 * SAVE.perks.bite) * (1 + 0.25 * (this.mut.knuckles || 0)) * (this.giant > 0.5 ? 1.6 : 1);
  },
  get atk() {
    return 0.29 / (1 + 0.18 * (this.mut.espresso || 0));
  },
  get reach() {
    return 2.55 * (1 + 0.25 * (this.mut.reach || 0)) * (1 + this.giant * 1.2);
  },
  get knock() {
    return 9 * (1 + 0.5 * (this.mut.heavy || 0)) * (1 + this.giant * 0.8);
  },
  get crit() {
    return 0.06 + 0.12 * (this.mut.crit || 0);
  },
  get dashMax() {
    return 2 + (this.mut.nerves || 0);
  },
  get dashTime() {
    return 1.15 * (1 - 0.1 * SAVE.perks.nerves);
  },
  get wheekMax() {
    return 5 * Math.pow(0.7, this.mut.amp || 0);
  },
  get speed() {
    return 8.6 * (this.vials.zoomies > 0 ? 1.85 : 1) * (1 + this.giant * 0.3);
  },
  // Aim from this input sample, independent of last frame's recoil and shake.
  forward(out = _v1) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  },
  eyePos() {
    return this.pos.clone().addScaledVector(UP, this.eye);
  },
  update(dt, rdt) {
    if (this.dead) return this.updateDead(rdt);
    this.iframes -= dt;
    this.punchCd -= dt;
    this.comboT -= dt;
    this.wheekCd -= dt;
    this.dashing -= dt;
    this.look();
    this.updateVials(dt, rdt);
    this.run(dt);
    this.updateJump(dt);
    this.updateFlop(dt);
    this.fall(dt);
    this.pushRobots();
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.footsteps(dt, speed);
    this.fight(dt);
    this.updatePowers(dt, speed);
  },
  look() {
    const S = SAVE.settings;
    const sens = 0.0021 * S.sens;
    this.yaw -= input.dx * sens;
    this.pitch -= input.dy * sens * (S.invertY ? -1 : 1);
    this.pitch = clamp(this.pitch, -1.48, 1.48);
    this.lookDX = input.dx;
    this.lookDY = input.dy;
  },
  updateVials(dt, rdt) {
    for (const k in this.vials)
      if (this.vials[k] > 0) {
        this.vials[k] -= rdt;
        if (this.vials[k] <= 0) this.vialEnd(k);
      }
    this.giant = damp(this.giant, this.vials.whey > 0 ? 1 : 0, 6, dt);
    this.eye = 1.25 + this.giant * 2.15;
  },
  // Walking and dashing.
  run(dt) {
    if (this.dashCharges < this.dashMax) {
      this.dashRecharge += dt;
      if (this.dashRecharge >= this.dashTime) {
        this.dashRecharge = 0;
        this.dashCharges++;
      }
    }
    let mx = 0,
      mz = 0;
    if (keyHeld('KeyW', 'ArrowUp')) mz -= 1;
    if (keyHeld('KeyS', 'ArrowDown')) mz += 1;
    if (keyHeld('KeyA', 'ArrowLeft')) mx -= 1;
    if (keyHeld('KeyD', 'ArrowRight')) mx += 1;
    mx += input.touch.mx;
    mz += input.touch.my;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }
    const sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw);
    const wx = mx * cy + mz * sy,
      wz = -mx * sy + mz * cy; // world wish dir
    this.dashBuf = keyPressed('ShiftLeft', 'ShiftRight') || input.touch.dash ? 0.12 : this.dashBuf - dt;
    if (this.dashBuf > 0 && this.dashCharges > 0 && this.dashing <= 0) {
      this.dash(wx, wz);
      this.dashBuf = 0;
    }
    input.touch.dash = false;
    if (this.dashing > 0) {
      this.vel.x = this.dashDir.x * 27;
      this.vel.z = this.dashDir.z * 27;
      this.vel.y = Math.max(this.vel.y, -2);
      if (Math.random() < dt * 40) FX.puff(_v1.set(this.pos.x, this.pos.y + 0.3, this.pos.z), 0xe8e2d8, 1, 0.3, 1, 0.4);
      if (this.mut.nerves)
        for (const e of Game.enemies)
          if (!e.dead && e.state !== 'drop' && e.bowlCd <= 0 && dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z) < e.def.r + 1.2) {
            e.bowlCd = 0.5;
            const d = e.damage(10 * this.mut.nerves, { dir: this.dashDir, knock: 10, up: 5 });
            damageNumber(e, d, false);
            Sound.punch(0.7);
          }
    } else {
      const sp = this.speed,
        blend = 1 - Math.exp(-(this.onGround ? (ml ? 20 : 26) : 5.5) * dt);
      this.vel.x += (wx * sp - this.vel.x) * blend;
      this.vel.z += (wz * sp - this.vel.z) * blend;
    }
  },
  updateJump(dt) {
    const space = keyPressed('Space') || input.touch.jump;
    input.touch.jump = false;
    if (space) this.jumpBuf = 0.14;
    else this.jumpBuf -= dt;
    this.coyote = this.onGround ? 0.11 : this.coyote - dt;
    if (this.jumpBuf > 0) {
      if (this.coyote > 0) {
        this.jump(this.vials.popcorn > 0 ? 14 : 11.2);
      } else if (this.airJumps > 0 && this.vials.wings <= 0) {
        this.airJumps--;
        this.jump(10.5, false, true);
        FX.ring(this.pos.x, this.pos.y + 0.1, this.pos.z, 0xffffff, 1.8, 0.3);
        FX.puff(this.pos, 0xffffff, 5, 0.3, 2);
      }
    }
  },
  updateFlop(dt) {
    this.flopBuf = keyPressed('KeyC') || input.touch.flop ? 0.18 : this.flopBuf - dt;
    if (this.flopBuf > 0 && !this.onGround && this.pos.y - this.ground > 0.55 && !this.flopping) {
      this.flopBuf = 0;
      this.dashing = 0;
      this.flopping = true;
      Paws.flopping = true;
      this.vel.y = -38;
      this.vel.x *= 0.35;
      this.vel.z *= 0.35;
      Sound.whoosh(1.4);
      FX.fovKick += 8;
      Sound.squeak();
    }
    input.touch.flop = false;
  },
  // Gravity, then moving and colliding with the arena.
  fall(dt) {
    const spaceHeld = keyHeld('Space') || input.touch.jumpHeld;
    let g = 31;
    if (this.vel.y > 0 && !spaceHeld && !this.flopping) g *= 1.9; // short hop when released
    if (this.vials.wings > 0 && spaceHeld && !this.flopping) {
      if (this.pos.y < 11) this.vel.y = Math.min(this.vel.y + 46 * dt, 7.5);
      g *= 0.3;
    } else if (this.vials.wings > 0 && this.vel.y < 0) g *= 0.45;
    this.vel.y -= g * dt;
    const prevY = this.pos.y;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;
    this.ground = World.resolve(this.pos, RADIUS, this.eye + 0.2, 0.45, true);
    const ceil = World.ceilingAbove(this.pos.x, this.pos.z, prevY + this.eye);
    if (this.pos.y + this.eye + 0.15 > ceil) {
      this.pos.y = ceil - this.eye - 0.15;
      if (this.vel.y > 0) this.vel.y = 0;
    }
    if (this.pos.y > 13) {
      this.pos.y = 13;
      this.vel.y = Math.min(this.vel.y, 0);
    }
    const wasGround = this.onGround;
    if (this.pos.y <= this.ground) {
      const impact = -this.vel.y;
      this.pos.y = this.ground;
      this.vel.y = 0;
      if (!wasGround) this.land(impact);
      this.onGround = true;
    } else {
      if (wasGround && this.pos.y - this.ground < 0.5 && this.vel.y <= 0 && this.ground > 0) {
        this.pos.y = this.ground;
      } // stick to ledges going down
      else {
        if (wasGround) this.fallStart = this.pos.y;
        this.onGround = false;
      }
    }
    if (!this.onGround) this.fallStart = Math.max(this.fallStart, this.pos.y);
  },
  pushRobots() {
    for (const e of Game.enemies) {
      if (e.dead || e.def.fly || e.state === 'drop') continue;
      if (this.pos.y > e.pos.y + e.def.h - 0.3) continue;
      const dx = this.pos.x - e.pos.x,
        dz = this.pos.z - e.pos.z,
        d = Math.hypot(dx, dz),
        m = RADIUS + e.def.r;
      if (d < m && d > 1e-4) {
        const push = m - d,
          share = this.giant > 0.5 ? 0.15 : e.type === 'boss' || e.type === 'brute' ? 0.9 : 0.6;
        this.pos.x += (dx / d) * push * share;
        this.pos.z += (dz / d) * push * share;
        e.pos.x -= (dx / d) * push * (1 - share);
        e.pos.z -= (dz / d) * push * (1 - share);
        if (this.vials.zoomies > 0 || (this.giant > 0.5 && Math.hypot(this.vel.x, this.vel.z) > 4)) ram(e);
      }
    }
  },
  footsteps(dt, hsp) {
    if (this.onGround && hsp > 1) {
      this.stepDist += hsp * dt;
      this.bobT += hsp * dt;
      const stride = this.giant > 0.5 ? 3.4 : this.vials.zoomies > 0 ? 1.2 : 1.05;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        this.stepSide ^= 1;
        if (this.giant > 0.5) stomp();
        else Sound.step();
      }
    }
  },
  fight(dt) {
    const lmb = input.mouseDown[0] || input.mousePressed[0] || input.touch.punch;
    // A short tap just before recovery ends should still chain into the next punch.
    this.punchBuf = input.mousePressed[0] ? 0.145 : this.punchBuf - dt;
    this.laserFiring = this.vials.laser > 0 && lmb;
    Sound.laserOn(this.laserFiring);
    if (this.laserFiring) {
      this.punchBuf = 0;
      fireLaser(dt);
    } else if ((lmb || this.punchBuf > 0) && this.punchCd <= 0) {
      this.punchBuf = 0;
      punch();
    }
    if (this.hitT >= 0) {
      this.hitT -= dt;
      if (this.hitT < 0) resolvePunch(this.hitHeavy);
    }
    if (input.mousePressed[2] || keyPressed('KeyQ', 'KeyF') || input.touch.wheek) wheek();
    input.touch.wheek = false;
  },
  updatePowers(dt, hsp) {
    if (this.vials.tesla > 0) {
      this.teslaT -= dt;
      if (this.teslaT <= 0) {
        this.teslaT = 0.45;
        const e = nearestEnemy(7);
        if (e) zap(pawPos(), e, 9);
      }
    }
    if (this.vials.popcorn > 0 && this.onGround && this.dashing <= 0) this.jump(13.5, true);
    if (this.vials.zoomies > 0 && hsp > 6 && Math.random() < dt * 30)
      FX.sparks.spawn({
        x: this.pos.x + rand(-1, 1),
        y: this.pos.y + rand(0.2, 1.5),
        z: this.pos.z + rand(-1, 1),
        vx: -this.vel.x * 0.5,
        vy: 0,
        vz: -this.vel.z * 0.5,
        s: 0.03,
        life: 0.25,
        color: 0x6fe3ff,
        len: 2,
      });
    for (const [e, t] of this.zoomHit) if (t < FX.time) this.zoomHit.delete(e);
  },
  jump(v, popcorn = false, airJump = false) {
    this.vel.y = v;
    this.onGround = false;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.fallStart = this.pos.y;
    if (popcorn) Sound.boing();
    else Sound.jump();
    if (!airJump) this.airJumps = this.mut.springs || 0;
  },
  land(impact) {
    const drop = this.fallStart - this.pos.y;
    if (impact > 5) {
      Paws.dipV -= Math.min(10, impact * 0.35);
      this.landDip = Math.min(0.35, impact * 0.012);
      Sound.land(Math.min(1.5, impact / 14));
    }
    if (impact > 14 && !this.flopping) FX.dust(this.pos.x, this.pos.z, 6, 0.8);
    this.airJumps = this.mut.springs || 0;
    if (this.flopping) {
      this.flopping = false;
      Paws.flopping = false;
      const m = 1 + (this.mut.flop || 0);
      const R = 4.2 * (1 + 0.5 * (this.mut.flop || 0)) + this.giant * 3;
      explosion(_v1.set(this.pos.x, this.pos.y + 0.3, this.pos.z).clone(), R, 26 * m + drop * 2, {
        color: 0xffe2b0,
        noPlayer: true,
        flop: true,
        launch: 11,
      });
      FX.shake(0.55);
      FX.hitstop(0.08);
      Sound.stomp();
      Sound.squeak();
      floatText(
        _v1
          .set(this.pos.x, this.pos.y + 1, this.pos.z)
          .clone()
          .add(this.forward(_v2).multiplyScalar(2)),
        'BELLY FLOP!',
        'word',
        { color: '#ffe2b0', scale: 1.3 },
      );
    }
    if (this.vials.popcorn > 0) {
      explosion(_v1.set(this.pos.x, this.pos.y + 0.4, this.pos.z).clone(), 3.4, 22, {
        color: 0xfff4d8,
        noPlayer: true,
        popcorn: true,
        launch: 8,
      });
      for (let i = 0; i < 14; i++)
        FX.popcorn.spawn({
          x: this.pos.x,
          y: this.pos.y + 0.4,
          z: this.pos.z,
          vx: rand(-7, 7),
          vy: rand(4, 10),
          vz: rand(-7, 7),
          s: rand(0.1, 0.18),
          life: rand(1.2, 2),
          g: 24,
          drag: 0.4,
          bounce: 0.5,
          color: pick([0xfff6e0, 0xffe9a8, 0xfffbf2]),
        });
      Sound.pop();
    }
    if (this.vials.wings > 0 && drop > 3.5) {
      explosion(_v1.set(this.pos.x, this.pos.y + 0.3, this.pos.z).clone(), 4.5, 30, { color: 0xffe98a, noPlayer: true, launch: 9 });
      FX.ring(this.pos.x, this.pos.y + 0.1, this.pos.z, 0xffe98a, 6, 0.5);
      Sound.ding();
    }
  },
  dash(wx, wz) {
    if (this.dashCharges <= 0 || this.dashing > 0) return;
    this.dashCharges--;
    this.dashing = 0.16;
    this.iframes = Math.max(this.iframes, 0.26);
    if (Math.hypot(wx, wz) < 0.1) {
      this.forward(_v1);
      wx = _v1.x;
      wz = _v1.z;
    }
    const l = Math.hypot(wx, wz) || 1;
    this.dashDir.set(wx / l, 0, wz / l);
    FX.fovKick += 12;
    Sound.dash();
    FX.puff(_v1.set(this.pos.x, this.pos.y + 0.2, this.pos.z), 0xffffff, 6, 0.35, 3, 0.5);
    Screen.radial = 0.9;
  },
  /* ---------- taking hits */
  hurt(dmg, source, knock = 6, dirOverride = null, silent = false) {
    if (this.dead || this.iframes > 0 || this.dashing > 0 || Game.state !== 'play') return;
    let d = dmg * (this.giant > 0.5 ? 0.5 : 1) * Game.diffDmg;
    this.hp -= d;
    this.iframes = silent ? 0.2 : 0.55;
    const from = dirOverride
      ? dirOverride.clone()
      : source
        ? new THREE.Vector3(this.pos.x - source.pos.x, 0, this.pos.z - source.pos.z).normalize()
        : new THREE.Vector3();
    if (knock > 0) {
      this.vel.x += from.x * knock;
      this.vel.z += from.z * knock;
      if (knock > 8) this.vel.y = Math.max(this.vel.y, 5);
    }
    Screen.dmgFlash = silent ? Math.max(Screen.dmgFlash, 0.35) : 1;
    if (!silent) {
      Sound.hurt();
      FX.shake(0.45);
      Paws.hurtT = 0;
      FX.kick.pitch -= 0.04;
      FX.kick.roll += rand(-0.05, 0.05);
      Screen.chroma = 1.2;
      if (source || dirOverride) Hud.hurtFrom(from);
      resetCombo();
      if (this.mut.thorns && source && source.damage && !source.dead) {
        const dd = source.damage(25 * this.mut.thorns, { dir: from.clone().negate(), knock: 6 });
        damageNumber(source, dd, false, '#ffb3d1');
      }
    }
    if (this.hp <= 0) this.die();
  },
  heal(n) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    if (this.hp > before) {
      floatText(_v1.copy(camera.position).add(this.forward(_v2).multiplyScalar(2.5)).clone(), `+${Math.round(this.hp - before)}`, 'heal');
      Sound.pellet(12);
    }
  },
  die() {
    this.hp = 0;
    this.dead = true;
    this.deadT = 0;
    Sound.laserOn(false);
    FX.slowmo(0.25, 1.4);
    Sound.hurt();
    Sound.wheek(false);
    Game.onPlayerDeath();
  },
  updateDead(rdt) {
    this.deadT += rdt;
    this.roll = damp(this.roll, 1.35, 4, rdt);
    this.eye = damp(this.eye, 0.35, 4, rdt);
    this.pitch = damp(this.pitch, 0.1, 3, rdt);
  },
  drinkVial(type) {
    const V = VIALS[type];
    const dur = V.dur * (1 + 0.4 * (this.mut.addict || 0));
    const was = this.vials[type] > 0;
    this.vials[type] = Math.max(this.vials[type], dur);
    Paws.drinkT = 0;
    Paws.vialLiquid.material.color.set(V.color).multiplyScalar(2.2);
    Sound.vial();
    FX.fovKick += 10;
    Screen.chroma = 1.5;
    FX.shake(0.2);
    Screen.flash(V.color, 0.35);
    Hud.announce(V.name, V.tag + ' · ' + V.hint, V.css, 2.2);
    if (type === 'chrono' && !was) Sound.timeSlow();
    if (type === 'whey') {
      Sound.stomp();
      FX.shake(0.5);
    }
    if (type === 'wings') {
      this.vel.y = Math.max(this.vel.y, 8);
      this.onGround = false;
    }
    Game.stats.vials++;
  },
  vialEnd(k) {
    this.vials[k] = 0;
    if (k === 'laser') {
      this.laserFiring = false;
      Sound.laserOn(false);
      Lasers.hide();
    }
    if (k === 'whey') {
      FX.puff(this.pos, 0xffa65c, 8, 0.6, 3);
      Sound.squeak();
    }
  },
};
