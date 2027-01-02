// A pool of instanced particles.
import * as THREE from 'three';
import { rand, TAU } from '../math.js';
import { _v1, _v2, _v3, _q1, _e1, _m1, _c1, FWD } from '../vectors.js';
import { scene } from './scene.js';

export class ParticlePool {
  constructor(geometry, material, max, { additive = false, stretch = false } = {}) {
    this.max = max;
    this.stretch = stretch;
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.castShadow = !additive && false;
    scene.add(this.mesh);
    this.p = [];
  }
  spawn(o) {
    if (this.p.length >= this.max) this.p.shift();
    const q = {
      x: o.x,
      y: o.y,
      z: o.z,
      vx: o.vx || 0,
      vy: o.vy || 0,
      vz: o.vz || 0,
      rx: rand(0, TAU),
      ry: rand(0, TAU),
      rz: rand(0, TAU),
      ax: o.spin ? rand(-o.spin, o.spin) : 0,
      ay: o.spin ? rand(-o.spin, o.spin) : 0,
      s: o.s || 0.1,
      sy: o.sy || 1,
      life: o.life || 0.5,
      max: o.life || 0.5,
      g: o.g ?? 0,
      drag: o.drag ?? 0.5,
      bounce: o.bounce ?? 0,
      col: new THREE.Color(o.color ?? 0xffffff),
      grow: o.grow || 0,
      fade: o.fade ?? true,
      len: o.len || 1,
      floor: o.floor ?? 0.02,
    };
    this.p.push(q);
    return q;
  }
  update(dt) {
    const m = this.mesh;
    let n = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i];
      q.life -= dt;
      if (q.life <= 0) {
        this.p.splice(i, 1);
        continue;
      }
      q.vy -= q.g * dt;
      const dr = Math.exp(-q.drag * dt);
      q.vx *= dr;
      q.vy *= dr;
      q.vz *= dr;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < q.floor) {
        q.y = q.floor;
        if (q.bounce > 0) {
          q.vy = -q.vy * q.bounce;
          q.vx *= 0.7;
          q.vz *= 0.7;
          q.ax *= 0.6;
          q.ay *= 0.6;
        } else {
          q.vy = 0;
          q.vx *= 0.8;
          q.vz *= 0.8;
        }
      }
      q.rx += q.ax * dt;
      q.ry += q.ay * dt;
    }
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i],
        k = q.life / q.max;
      let s = q.s * (q.grow ? 1 + q.grow * (1 - k) : 1) * (q.fade ? Math.min(1, k * 3) : 1);
      if (this.stretch) {
        _v1.set(q.vx, q.vy, q.vz);
        const sp = _v1.length();
        if (sp > 1e-3) _q1.setFromUnitVectors(FWD, _v1.multiplyScalar(1 / sp));
        else _q1.identity();
        _v2.set(s, s, s * (1 + sp * 0.06 * q.len));
        _m1.compose(_v3.set(q.x, q.y, q.z), _q1, _v2);
      } else {
        _e1.set(q.rx, q.ry, q.rz);
        _q1.setFromEuler(_e1);
        _m1.compose(_v3.set(q.x, q.y, q.z), _q1, _v2.set(s, s * q.sy, s));
      }
      m.setMatrixAt(n, _m1);
      if (this.stretch) _c1.copy(q.col).multiplyScalar(Math.min(1, k * 2));
      else _c1.copy(q.col);
      m.setColorAt(n, _c1);
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  clear() {
    this.p.length = 0;
    this.mesh.count = 0;
  }
}
