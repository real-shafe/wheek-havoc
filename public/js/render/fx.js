// Impact effects: particles, rings, flashes, floor marks, screen shake, hit-stop and slow motion.
import * as THREE from 'three';
import { rand, pick, lerp, easeOutExpo, TAU } from '../math.js';
import { _v1, _v2, _v3, _q1, _m1, _c1, UP, FWD } from '../vectors.js';
import { SAVE } from '../save.js';
import { $ } from '../ui/dom.js';
import { scene, camera, flashLights } from './scene.js';
import { splatTex } from './textures.js';
import { ParticlePool } from './particles.js';
import { TextPool } from './text-pool.js';

export const FX = {
  trauma: 0,
  freeze: 0,
  slowT: 0,
  slowScale: 1,
  timeScale: 1,
  kick: { pitch: 0, yaw: 0, roll: 0 },
  fovKick: 0,
  time: 0,
  init() {
    this.sparks = new ParticlePool(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
      700,
      { additive: true, stretch: true },
    );
    this.chunks = new ParticlePool(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.35 }),
      300,
    );
    this.nuts = new ParticlePool(
      new THREE.CylinderGeometry(1, 1, 0.6, 6),
      new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.3 }),
      200,
    );
    this.puffs = new ParticlePool(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x222222 }),
      400,
    );
    this.popcorn = new ParticlePool(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
      160,
    );
    this.glows = new ParticlePool(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
      300,
      { additive: true },
    );
    // shockwave rings
    this.rings = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1, 56),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      this.rings.push({ m, life: 0, max: 1, r0: 0, r1: 1, col: new THREE.Color() });
    }
    // explosion flash spheres
    this.blasts = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 2),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      m.visible = false;
      scene.add(m);
      this.blasts.push({ m, life: 0, max: 1, r: 1, col: new THREE.Color() });
    }
    // floor decals
    this.decals = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        alphaMap: splatTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.25,
        metalness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      80,
    );
    this.decals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(80 * 3), 3);
    this.decals.count = 0;
    this.decals.frustumCulled = false;
    this.decals.receiveShadow = true;
    scene.add(this.decals);
    this.decalList = [];
    this.text = new TextPool($('fx'));
  },
  reset() {
    [this.sparks, this.chunks, this.nuts, this.puffs, this.glows, this.popcorn].forEach((p) => p.clear());
    this.rings.forEach((r) => {
      r.life = 0;
      r.m.visible = false;
    });
    this.blasts.forEach((b) => {
      b.life = 0;
      b.m.visible = false;
    });
    this.decalList.length = 0;
    this.decals.count = 0;
    this.text.clear();
    this.timeScale = 1;
    this.trauma = 0;
    this.freeze = 0;
    this.slowT = 0;
    this.slowScale = 1;
    flashLights.forEach((l) => {
      l.intensity = 0;
      l.userData.life = 0;
    });
  },
  shake(a) {
    this.trauma = Math.min(1.2, this.trauma + a * SAVE.settings.shake);
  },
  hitstop(t) {
    this.freeze = Math.max(this.freeze, t);
  },
  slowmo(scale, t) {
    this.slowScale = scale;
    this.slowT = Math.max(this.slowT, t);
  },
  light(pos, color, intensity = 40, life = 0.15, dist = 12) {
    let best = flashLights[0];
    for (const l of flashLights)
      if (l.userData.life <= 0) {
        best = l;
        break;
      } else if (l.userData.life < best.userData.life) best = l;
    best.position.copy(pos);
    best.color.set(color);
    best.distance = dist;
    best.userData.life = life;
    best.userData.max = life;
    best.userData.peak = intensity;
    best.intensity = intensity;
  },
  ring(x, y, z, color, r1 = 4, life = 0.4, r0 = 0.3, vertical = null, bright = 1.4) {
    const r = this.rings.find((q) => q.life <= 0) || this.rings[0];
    r.life = life;
    r.max = life;
    r.r0 = r0;
    r.r1 = r1;
    r.col.set(color).multiplyScalar(bright);
    r.m.visible = true;
    r.m.position.set(x, y, z);
    if (vertical) {
      r.m.quaternion.setFromUnitVectors(FWD, vertical);
    } else r.m.rotation.set(-Math.PI / 2, 0, 0);
  },
  blast(x, y, z, color, r = 2.5, life = 0.3) {
    const b = this.blasts.find((q) => q.life <= 0) || this.blasts[0];
    b.life = life;
    b.max = life;
    b.r = r;
    b.col.set(color);
    b.m.visible = true;
    b.m.position.set(x, y, z);
  },
  decal(x, z, color, size = 2) {
    if (this.decalList.length >= 80) this.decalList.shift();
    this.decalList.push({
      x,
      z,
      s: size * rand(0.8, 1.2),
      rot: rand(0, TAU),
      col: new THREE.Color(color),
      life: 22,
      y: 0.025 + this.decalList.length * 0.0004,
    });
    this.rebuildDecals();
  },
  rebuildDecals() {
    let n = 0;
    for (const d of this.decalList) {
      const k = Math.min(1, d.life / 4);
      _q1.setFromAxisAngle(UP, d.rot);
      _m1.compose(_v3.set(d.x, d.y, d.z ?? 0), _q1, _v2.set(d.s * k, 1, d.s * k));
      _m1.setPosition(d.x, d.y, d.z);
      this.decals.setMatrixAt(n, _m1);
      this.decals.setColorAt(n, d.col);
      n++;
    }
    this.decals.count = n;
    this.decals.instanceMatrix.needsUpdate = true;
    this.decals.instanceColor.needsUpdate = true;
  },
  sparkBurst(pos, color, n = 12, speed = 10, size = 0.05) {
    for (let i = 0; i < n; i++) {
      _v1
        .set(rand(-1, 1), rand(-0.3, 1), rand(-1, 1))
        .normalize()
        .multiplyScalar(speed * rand(0.4, 1.2));
      this.sparks.spawn({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: _v1.x,
        vy: _v1.y,
        vz: _v1.z,
        s: size * rand(0.6, 1.4),
        life: rand(0.15, 0.4),
        g: 18,
        drag: 2.5,
        color,
        len: 1.4,
      });
    }
  },
  sparkDir(pos, dir, color, n = 10, speed = 12, spread = 0.6, size = 0.05) {
    for (let i = 0; i < n; i++) {
      _v1
        .copy(dir)
        .add(_v2.set(rand(-spread, spread), rand(-spread, spread) + 0.2, rand(-spread, spread)))
        .normalize()
        .multiplyScalar(speed * rand(0.5, 1.3));
      this.sparks.spawn({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: _v1.x,
        vy: _v1.y,
        vz: _v1.z,
        s: size * rand(0.6, 1.4),
        life: rand(0.12, 0.35),
        g: 16,
        drag: 2,
        color,
        len: 1.6,
      });
    }
  },
  puff(pos, color = 0xd8dcdc, n = 6, size = 0.4, speed = 2, life = 0.7) {
    for (let i = 0; i < n; i++)
      this.puffs.spawn({
        x: pos.x + rand(-0.3, 0.3),
        y: pos.y + rand(-0.2, 0.3),
        z: pos.z + rand(-0.3, 0.3),
        vx: rand(-speed, speed),
        vy: rand(0.2, speed),
        vz: rand(-speed, speed),
        s: size * rand(0.6, 1.3),
        life: life * rand(0.7, 1.3),
        drag: 3,
        g: -0.6,
        grow: 1.2,
        color,
      });
  },
  dust(x, z, n = 10, r = 1, color = 0xcfc6b8) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      this.puffs.spawn({
        x: x + Math.cos(a) * r * 0.5,
        y: 0.2,
        z: z + Math.sin(a) * r * 0.5,
        vx: Math.cos(a) * rand(3, 7),
        vy: rand(0.3, 1.5),
        vz: Math.sin(a) * rand(3, 7),
        s: rand(0.25, 0.5),
        life: rand(0.4, 0.8),
        drag: 4,
        grow: 1.4,
        color,
      });
    }
  },
  debris(pos, dir, n = 8, colors = [0x9aa6aa, 0xd7dde0, 0x5d676b], speed = 9) {
    for (let i = 0; i < n; i++) {
      const pool = Math.random() < 0.5 ? this.nuts : this.chunks;
      _v1
        .set(rand(-1, 1), rand(0.4, 1.6), rand(-1, 1))
        .normalize()
        .multiplyScalar(speed * rand(0.4, 1.1));
      if (dir) _v1.addScaledVector(dir, speed * 0.4);
      pool.spawn({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: _v1.x,
        vy: _v1.y,
        vz: _v1.z,
        s: rand(0.06, 0.16),
        sy: pool === this.nuts ? 1 : rand(0.4, 1.4),
        life: rand(1.6, 3),
        g: 22,
        drag: 0.3,
        bounce: 0.45,
        spin: 14,
        color: pick(colors),
        fade: true,
      });
    }
  },
  lightning(a, b, color = 0xd4ff4a, segs = 8, jag = 0.5, width = 0.06) {
    let px = a.x,
      py = a.y,
      pz = a.z;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs,
        j = i < segs ? jag : 0;
      const nx = lerp(a.x, b.x, t) + rand(-j, j),
        ny = lerp(a.y, b.y, t) + rand(-j, j),
        nz = lerp(a.z, b.z, t) + rand(-j, j);
      const mx = (px + nx) / 2,
        my = (py + ny) / 2,
        mz = (pz + nz) / 2;
      const len = Math.hypot(nx - px, ny - py, nz - pz);
      const q = this.sparks.spawn({
        x: mx,
        y: my,
        z: mz,
        vx: (nx - px) * 0.001,
        vy: (ny - py) * 0.001,
        vz: (nz - pz) * 0.001,
        s: width,
        life: rand(0.08, 0.16),
        color,
        len: 0,
      });
      q.fixedLen = len / width;
      q.dir = new THREE.Vector3(nx - px, ny - py, nz - pz).normalize();
      px = nx;
      py = ny;
      pz = nz;
    }
  },
  update(dt, rdt) {
    this.time += rdt;
    [this.chunks, this.nuts, this.puffs, this.glows, this.popcorn].forEach((p) => p.update(dt));
    this.updateSparks(dt);
    for (const r of this.rings)
      if (r.life > 0) {
        r.life -= dt;
        const k = 1 - r.life / r.max,
          s = lerp(r.r0, r.r1, easeOutExpo(k));
        r.m.scale.set(s, s, s);
        r.m.material.opacity = (1 - k) * 0.75;
        r.m.material.color.copy(r.col);
        if (r.life <= 0) r.m.visible = false;
      }
    for (const b of this.blasts)
      if (b.life > 0) {
        b.life -= dt;
        const k = 1 - b.life / b.max,
          s = b.r * (0.3 + easeOutExpo(k) * 0.9);
        b.m.scale.setScalar(s);
        const near = Math.min(1, b.m.position.distanceTo(camera.position) / (b.r * 2.5));
        b.m.material.opacity = (1 - k) * 0.6 * near;
        b.m.material.color.copy(b.col).multiplyScalar(2);
        if (b.life <= 0) b.m.visible = false;
      }
    for (const l of flashLights)
      if (l.userData.life > 0) {
        l.userData.life -= rdt;
        l.intensity = Math.max(0, l.userData.peak * (l.userData.life / l.userData.max));
      }
    let changed = false;
    for (const d of this.decalList) {
      const before = d.life;
      d.life -= dt;
      if (d.life < 4 && Math.floor(before * 4) !== Math.floor(d.life * 4)) changed = true;
    }
    if (this.decalList.length && this.decalList[0].life <= 0) {
      this.decalList = this.decalList.filter((d) => d.life > 0);
      changed = true;
    }
    if (changed) this.rebuildDecals();
    this.text.update(rdt);
  },
  updateSparks(dt) {
    const pool = this.sparks,
      m = pool.mesh;
    let n = 0;
    for (let i = pool.p.length - 1; i >= 0; i--) {
      const q = pool.p[i];
      q.life -= dt;
      if (q.life <= 0) {
        pool.p.splice(i, 1);
        continue;
      }
      if (q.fixedLen) continue;
      q.vy -= q.g * dt;
      const dr = Math.exp(-q.drag * dt);
      q.vx *= dr;
      q.vy *= dr;
      q.vz *= dr;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < 0.02) {
        q.y = 0.02;
        q.vy *= -0.4;
      }
    }
    for (const q of pool.p) {
      const k = q.life / q.max;
      if (q.fixedLen) {
        _q1.setFromUnitVectors(FWD, q.dir);
        _v2.set(q.s, q.s, q.s * q.fixedLen);
      } else {
        _v1.set(q.vx, q.vy, q.vz);
        const sp = _v1.length();
        if (sp > 1e-3) _q1.setFromUnitVectors(FWD, _v1.multiplyScalar(1 / sp));
        else _q1.identity();
        _v2.set(q.s, q.s, q.s * (1 + sp * 0.07 * q.len));
      }
      _m1.compose(_v3.set(q.x, q.y, q.z), _q1, _v2);
      m.setMatrixAt(n, _m1);
      _c1.copy(q.col).multiplyScalar(1.8 * Math.min(1, k * 2.5));
      m.setColorAt(n, _c1);
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  },
};
