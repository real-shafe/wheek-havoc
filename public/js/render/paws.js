// The first-person paws, wings and syringe.
import * as THREE from 'three';
import { rand, pick, clamp, lerp, damp, easeOutExpo, easeOutBack, smooth, TAU } from '../math.js';
import { V3, _v1, _v2, UP } from '../vectors.js';
import { vmCamera, vmTint } from './scene.js';
import { furGinger, furWhite, plasticBump } from './textures.js';
import { toyMat, M, glowMat } from './materials.js';
import { geo, addMesh } from './meshes.js';
import { consolidate } from './merge.js';
import { Sound } from '../audio/sound.js';
import { FX } from './fx.js';

export const Paws = {
  root: new THREE.Group(),
  paws: [],
  t: 0,
  sway: { x: 0, y: 0 },
  bob: 0,
  dip: 0,
  dipV: 0,
  punch: [
    { t: -1, dur: 0.26, heavy: false },
    { t: -1, dur: 0.26, heavy: false },
  ],
  wheekT: -1,
  drinkT: -1,
  drinkColor: 0xffffff,
  hurtT: -1,
  flopping: false,
  init() {
    vmCamera.add(this.root);
    const pink = toyMat(0xffae98, { roughness: 0.22, clearcoat: 0.94, bumpScale: 0.008 });
    const padPink = toyMat(0xea7e7b, { roughness: 0.18, clearcoat: 1.0, bumpMap: null });
    const claw = toyMat(0xf8efe0, { roughness: 0.16, clearcoat: 1.0, bumpMap: null });
    const tealBand = toyMat(0x1bb8cc, { roughness: 0.22, clearcoat: 0.95 });
    const mk = (tex, side) => {
      const furMat = toyMat(0xffffff, {
        map: tex,
        bumpMap: plasticBump,
        bumpScale: 0.018,
        roughness: 0.34,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
      });
      const g = new THREE.Group(),
        inner = new THREE.Group();
      g.add(inner);
      // Short, plump furry wrist tucked steeply down (no long horizontal breadstick!)
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.128, 1, 20), furMat);
      this.root.add(arm);
      // Prototype 1: Raised stubby guinea pig paw angled so palm pads, 4 plump pink toes & tiny claws face cleanly into view!
      addMesh(inner, geo.sph, furMat, 0.132, 0.122, 0.105, 0, -0.055, 0.02, false);
      // Plump pink palm + rosy toe-bean pad facing slightly toward the viewer (+Z)
      addMesh(inner, geo.sph, pink, 0.136, 0.128, 0.072, 0, 0.032, 0.005, false);
      addMesh(inner, geo.sph, padPink, 0.072, 0.062, 0.024, 0, 0.015, 0.064, false);
      // 3 distinct chubby rounded pink toes along the top rim + inner thumb toe
      for (let i = -1; i <= 1; i++) {
        const tx = i * 0.074,
          ty = 0.145 - Math.abs(i) * 0.022;
        addMesh(inner, geo.sph, pink, 0.044, 0.062, 0.044, tx, ty, -0.006, false);
        addMesh(inner, geo.sph, padPink, 0.024, 0.028, 0.016, tx, ty + 0.01, 0.032, false);
        const cl = addMesh(inner, geo.cone, claw, 0.014, 0.052, 0.014, tx, ty + 0.064, -0.028, false);
        cl.rotation.x = -0.55;
      }
      // Inner stubby thumb toe
      addMesh(inner, geo.sph, pink, 0.042, 0.05, 0.04, -side * 0.126, 0.045, 0.01, false).rotation.z = side * 0.45;
      // Subtle clean white/teal clinic ID band on left wrist
      if (side === -1) {
        addMesh(inner, geo.cyl, M.white, 0.122, 0.065, 0.122, 0, -0.125, 0.025, false);
        addMesh(inner, geo.cyl, tealBand, 0.125, 0.018, 0.125, 0, -0.125, 0.025, false);
      }
      consolidate(inner, () => false);
      g.userData = { side, rest: V3(0.38 * side, -0.31, -0.62), inner, arm };
      g.position.copy(g.userData.rest);
      g.scale.setScalar(0.92);
      this.root.add(g);
      return g;
    };
    this.paws = [mk(furGinger, 1), mk(furWhite, -1)];
    // Subtle translucent guinea-pig whiskers framing the far lower corners
    this.whiskers = new THREE.Group();
    this.root.add(this.whiskers);
    const wMat = new THREE.MeshBasicMaterial({ color: 0xfff4df, transparent: true, opacity: 0.42 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = -0.33 - i * 0.042;
        const c = new THREE.CatmullRomCurve3([
          V3(s * 0.22, y - 0.08, -0.44),
          V3(s * 0.42, y - 0.02, -0.48),
          V3(s * (0.64 - i * 0.05), y + 0.02 - i * 0.03, -0.52),
        ]);
        this.whiskers.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.0028, 5, false), wMat));
      }
    }
    // angel wings + halo
    this.wings = new THREE.Group();
    this.root.add(this.wings);
    const featherMat = toyMat(0xfffaf0, { roughness: 0.3, clearcoat: 0.85 });
    featherMat.emissive = new THREE.Color(0x5a4a20);
    this.wingL = new THREE.Group();
    this.wingR = new THREE.Group();
    for (const [w, s] of [
      [this.wingL, -1],
      [this.wingR, 1],
    ]) {
      for (let i = 0; i < 7; i++) {
        const f = new THREE.Mesh(geo.sph, featherMat);
        const len = 0.42 - i * 0.03;
        f.scale.set(0.06, 0.018, len);
        f.position.set(s * (0.05 + i * 0.03), -i * 0.045, -len * 0.6);
        f.rotation.y = s * (0.9 + i * 0.12);
        w.add(f);
      }
      w.position.set(s * 0.58, 0.02, -0.38);
      this.wings.add(w);
    }
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 10, 40), glowMat(0xffd76a, 1.4));
    this.halo.position.set(0, 0.4, -0.62);
    this.halo.rotation.x = 1.25;
    this.wings.add(this.halo);
    this.wings.visible = false;
    // held medical syringe / serum vial for power-ups
    this.vial = new THREE.Group();
    const vg = new THREE.Mesh(
      geo.cyl,
      new THREE.MeshPhysicalMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.38, roughness: 0.05, clearcoat: 1 }),
    );
    vg.scale.set(0.045, 0.18, 0.045);
    this.vial.add(vg);
    this.vialLiquid = new THREE.Mesh(geo.cyl, glowMat(0xffffff, 2));
    this.vialLiquid.scale.set(0.036, 0.12, 0.036);
    this.vialLiquid.position.y = -0.02;
    this.vial.add(this.vialLiquid);
    const flange = new THREE.Mesh(geo.cyl, M.white);
    flange.scale.set(0.068, 0.014, 0.048);
    flange.position.y = 0.095;
    this.vial.add(flange);
    const plunger = new THREE.Mesh(geo.cyl, M.white);
    plunger.scale.set(0.014, 0.09, 0.014);
    plunger.position.y = 0.13;
    this.vial.add(plunger);
    const needle = new THREE.Mesh(geo.cyl, M.chrome);
    needle.scale.set(0.006, 0.09, 0.006);
    needle.position.y = -0.135;
    this.vial.add(needle);
    this.vial.visible = false;
    this.root.add(this.vial);
    // tesla crackle around paws
    this.zaps = [];
    const zm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd4ff4a).multiplyScalar(3), toneMapped: false });
    for (let i = 0; i < 12; i++) {
      const z = new THREE.Mesh(geo.box, zm);
      z.visible = false;
      this.root.add(z);
      this.zaps.push(z);
    }
  },
  startPunch(sideIdx, dur, heavy) {
    const p = this.punch[sideIdx];
    p.t = 0;
    p.dur = dur;
    p.heavy = heavy;
    if (heavy) {
      const o = this.punch[1 - sideIdx];
      o.t = 0;
      o.dur = dur;
      o.heavy = true;
    }
  },
  update(dt, P) {
    this.t += dt;
    // sway from look input, bob from movement
    this.sway.x = damp(this.sway.x, clamp(-P.lookDX * 0.0009, -0.06, 0.06), 10, dt);
    this.sway.y = damp(this.sway.y, clamp(P.lookDY * 0.0009, -0.05, 0.05), 10, dt);
    const spd = P.onGround ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 9) : 0;
    this.bob += dt * (6 + spd * 9);
    // landing spring
    this.dipV += (-this.dip * 180 - this.dipV * 16) * dt;
    this.dip += this.dipV * dt;
    const air = !P.onGround,
      falling = air && P.vel.y < -9;
    const laserFiring = P.laserFiring;
    this.root.position.set(this.sway.x, this.sway.y + this.dip * 0.05, 0);
    const shakeAmt = FX.trauma * FX.trauma * 0.02;
    for (let i = 0; i < 2; i++) {
      const paw = this.paws[i],
        side = paw.userData.side,
        rest = paw.userData.rest,
        inner = paw.userData.inner;
      const pp = this.punch[i];
      let x = rest.x * clamp(vmCamera.aspect / 1.28, 0.58, 1.22);
      let y = rest.y,
        z = rest.z,
        rx = -0.18,
        ry = -side * 0.36,
        rz = side * 0.18;
      // idle + bob
      y += Math.sin(this.bob * 2 + i) * 0.014 * (0.3 + spd) + Math.sin(this.t * 1.9 + i) * 0.006;
      x += Math.cos(this.bob + i * Math.PI) * 0.012 * spd;
      if (air) {
        y += 0.05;
        rx -= 0.18;
      }
      if (falling) {
        y += 0.04 + Math.sin(this.t * 30 + i * 2) * 0.05;
        rz += Math.sin(this.t * 26 + i) * 0.3;
      }
      if (this.flopping) {
        x = side * 0.18;
        y = -0.12;
        z = -0.82;
        rx = -0.6;
      }
      if (P.dashing > 0) {
        z += 0.12;
        y -= 0.08;
        rx += 0.32;
      }
      if (laserFiring) {
        y -= 0.14;
        z += 0.05;
        x += Math.sin(this.t * 60 + i) * 0.006;
      }
      if (this.wheekT >= 0) {
        const k = Math.sin(Math.min(1, this.wheekT / 0.5) * Math.PI);
        x += side * 0.18 * k;
        y += 0.1 * k + Math.sin(this.t * 70) * 0.01 * k;
        ry += side * 0.45 * k;
      }
      if (this.hurtT >= 0) {
        const k = 1 - this.hurtT / 0.25;
        y -= 0.06 * k;
        z += 0.08 * k;
      }
      if (i === 1 && this.drinkT >= 0) {
        const k = this.drinkT,
          up = smooth(clamp(k / 0.18, 0, 1)),
          down = smooth(clamp((k - 0.62) / 0.2, 0, 1));
        const lift = up * (1 - down);
        x = lerp(x, -0.1, lift);
        y = lerp(y, -0.12, lift);
        z = lerp(z, -0.4, lift);
        rx = lerp(rx, 0.7, lift);
        ry = lerp(ry, 0.3, lift);
      }
      // punch (snappy stubby paw swat!)
      if (pp.t >= 0) {
        pp.t += dt;
        const u = pp.t / pp.dur;
        if (u >= 1) pp.t = -1;
        else {
          const wind = 0.12,
            strike = pp.heavy ? 0.35 : 0.29,
            hold = 0.44;
          let ex,
            ey,
            ez,
            erx = -0.95,
            ery = -side * 0.08,
            erz = -side * 0.25;
          if (pp.heavy) {
            ex = side * 0.15;
            ey = -0.14;
            ez = -0.92;
            erx = -0.85;
            ery = -side * 0.12;
          } else {
            ex = side * 0.08;
            ey = -0.11;
            ez = -0.95;
            erx = -0.92;
            erz = -side * 0.45;
          }
          if (u < wind) {
            const k = smooth(u / wind);
            z += 0.08 * k;
            y += (pp.heavy ? 0.12 : -0.04) * k;
            x += side * 0.06 * k;
            rx += (pp.heavy ? 0.3 : 0.18) * k;
          } else if (u < strike) {
            const k = easeOutExpo((u - wind) / (strike - wind));
            x = lerp(x + side * 0.06, ex, k);
            y = lerp(y + (pp.heavy ? 0.12 : -0.04), ey, k);
            z = lerp(z + 0.08, ez, k);
            rx = lerp(rx, erx, k);
            ry = lerp(ry, ery, k);
            rz = lerp(rz, erz, k);
          } else if (u < hold) {
            x = ex;
            y = ey;
            z = ez;
            rx = erx;
            ry = ery;
            rz = erz;
          } else {
            const k = easeOutBack((u - hold) / (1 - hold));
            x = lerp(ex, x, k);
            y = lerp(ey, y, k);
            z = lerp(ez, z, k);
            rx = lerp(erx, rx, k);
            ry = lerp(ery, ry, k);
            rz = lerp(erz, rz, k);
          }
        }
      }
      paw.position.set(x + rand(-shakeAmt, shakeAmt), y + rand(-shakeAmt, shakeAmt), z);
      paw.rotation.set(rx, ry, rz);
      const handScale = (1 + P.giant * 0.12) * clamp(vmCamera.aspect + 0.29, 0.72, 1);
      inner.scale.setScalar(handScale);
      // Keep the short plump wrist rising steeply from below the lower corners
      const arm = paw.userData.arm;
      const wrist = _v1
        .set(0, -0.11 * handScale, 0.02 * handScale)
        .applyQuaternion(paw.quaternion)
        .add(paw.position);
      const reach = _v2.set(side * 0.45, -0.78, -0.44).sub(wrist);
      arm.position.copy(wrist).addScaledVector(reach, 0.5);
      arm.scale.set(handScale, Math.max(0.05, reach.length()), handScale);
      arm.quaternion.setFromUnitVectors(UP, reach.normalize());
    }
    if (this.whiskers) {
      this.whiskers.rotation.z = Math.sin(this.t * 4.2) * 0.015;
      this.whiskers.position.y = Math.sin(this.bob * 2) * 0.008 * spd;
    }
    if (this.wheekT >= 0) {
      this.wheekT += dt;
      if (this.wheekT > 0.5) this.wheekT = -1;
    }
    if (this.hurtT >= 0) {
      this.hurtT += dt;
      if (this.hurtT > 0.25) this.hurtT = -1;
    }
    // drinking vial
    if (this.drinkT >= 0) {
      this.drinkT += dt;
      const k = this.drinkT,
        lp = this.paws[1];
      this.vial.visible = k < 0.85;
      this.vial.position.set(lp.position.x + 0.02, lp.position.y + 0.1, lp.position.z - 0.12);
      this.vial.rotation.set(0, 0, -0.2 + smooth(clamp((k - 0.15) / 0.3, 0, 1)) * 2.2);
      this.vialLiquid.scale.y = 0.12 * (1 - clamp((k - 0.25) / 0.4, 0, 1)) + 0.001;
      if (k > 0.85) {
        this.drinkT = -1;
        this.vial.visible = false;
      }
    }
    // wings
    const winged = P.vials.wings > 0;
    this.wings.visible = winged;
    if (winged) {
      const flap = Math.sin(this.t * (air ? 16 : 6)) * (air ? 0.55 : 0.2);
      this.wingL.rotation.set(0.1, 0, -0.3 - flap);
      this.wingR.rotation.set(0.1, 0, 0.3 + flap);
      this.halo.position.y = 0.4 + Math.sin(this.t * 3) * 0.01;
      this.halo.rotation.z = this.t * 0.5;
      if (air && Math.sin(this.t * 16) > 0.97) Sound.flap();
    }
    // tesla zaps
    const tesla = P.vials.tesla > 0;
    for (const z of this.zaps) {
      z.visible = tesla && Math.random() < 0.6;
      if (z.visible) {
        const p = pick(this.paws).position;
        z.position.set(p.x + rand(-0.15, 0.15), p.y + rand(-0.1, 0.12), p.z + rand(-0.2, 0.25));
        z.scale.set(0.006, 0.006, rand(0.03, 0.09));
        z.rotation.set(rand(0, TAU), rand(0, TAU), 0);
      }
    }
    vmTint.intensity = tesla ? 0.6 + Math.random() * 0.8 : 0;
    vmTint.color.set(0xd4ff4a);
  },
};
