// Robot parts that tumble after an explosion.
import * as THREE from 'three';
import { rand } from '../math.js';
import { HALF } from '../config/arena.js';
import { scene } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';

export const Gibs = {
  list: [],
  add(obj, dir, power = 1) {
    if (!obj || !obj.parent) return;
    scene.attach(obj);
    obj.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    const v = new THREE.Vector3(rand(-4, 4), rand(5, 10), rand(-4, 4)).multiplyScalar(power);
    if (dir) v.addScaledVector(dir, 6 * power);
    this.list.push({
      obj,
      v,
      w: new THREE.Vector3(rand(-14, 14), rand(-10, 10), rand(-14, 14)),
      life: rand(2.2, 3.4),
      s0: obj.scale.clone(),
    });
    while (this.list.length > 70) {
      const g = this.list.shift();
      scene.remove(g.obj);
    }
  },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i];
      g.life -= dt;
      if (g.life <= 0) {
        scene.remove(g.obj);
        this.list.splice(i, 1);
        continue;
      }
      g.v.y -= 28 * dt;
      g.obj.position.addScaledVector(g.v, dt);
      g.obj.rotation.x += g.w.x * dt;
      g.obj.rotation.y += g.w.y * dt;
      g.obj.rotation.z += g.w.z * dt;
      if (g.obj.position.y < 0.15) {
        g.obj.position.y = 0.15;
        if (g.v.y < -3) {
          g.v.y *= -0.4;
          g.w.multiplyScalar(0.6);
          if (Math.random() < 0.4) Sound.step();
        } else g.v.y = 0;
        g.v.x *= 0.8;
        g.v.z *= 0.8;
        g.w.multiplyScalar(0.9);
      }
      const lim = HALF - 0.5;
      if (Math.abs(g.obj.position.x) > lim) {
        g.obj.position.x = Math.sign(g.obj.position.x) * lim;
        g.v.x *= -0.5;
      }
      if (Math.abs(g.obj.position.z) > lim) {
        g.obj.position.z = Math.sign(g.obj.position.z) * lim;
        g.v.z *= -0.5;
      }
      if (g.life < 0.5) g.obj.scale.copy(g.s0).multiplyScalar(g.life / 0.5);
      if (Math.random() < dt * 6 && g.life > 1.5) FX.puff(g.obj.position, 0x3a3f42, 1, 0.15, 0.4, 0.5);
    }
  },
  clear() {
    this.list.forEach((g) => scene.remove(g.obj));
    this.list.length = 0;
  },
};
