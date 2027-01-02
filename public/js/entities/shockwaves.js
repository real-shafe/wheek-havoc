// Rings on the floor that the player has to jump over.
import * as THREE from 'three';
import { rand, dist2, TAU } from '../math.js';
import { _v1 } from '../vectors.js';
import { scene } from '../render/scene.js';
import { FX } from '../render/fx.js';
import { Player } from '../player/player.js';

/* shockwaves you jump over */
export const Shockwaves = {
  list: [],
  add(x, z, maxR, speed, dmg, delay = 0, color = 0xff5a2a) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 72),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(2.5),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.12, z);
    m.visible = false;
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 72, 1, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(1.6),
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    wall.position.set(x, 0.35, z);
    wall.scale.set(1, 0.7, 1);
    wall.visible = false;
    scene.add(m, wall);
    this.list.push({ x, z, r: 0.5, maxR, speed, dmg, delay, hit: false, m, wall });
  },
  update(dt) {
    const P = Player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i];
      if (w.delay > 0) {
        w.delay -= dt;
        continue;
      }
      w.m.visible = w.wall.visible = true;
      w.r += w.speed * dt;
      w.m.scale.setScalar(w.r);
      w.wall.scale.set(w.r, 0.7, w.r);
      const k = w.r / w.maxR;
      w.m.material.opacity = 0.95 * (1 - k * 0.6);
      w.wall.material.opacity = 0.35 * (1 - k);
      if (Math.random() < dt * 30) {
        const a = rand(0, TAU);
        FX.dust(w.x + Math.cos(a) * w.r, w.z + Math.sin(a) * w.r, 1, 0.3, 0xe0b8a8);
      }
      const d = dist2(P.pos.x, P.pos.z, w.x, w.z);
      if (!w.hit && Math.abs(d - w.r) < 0.85 && P.pos.y < 0.55 + P.ground) {
        w.hit = true;
        P.hurt(w.dmg, null, 10, _v1.set(P.pos.x - w.x, 0, P.pos.z - w.z).normalize());
      }
      if (w.r >= w.maxR) {
        scene.remove(w.m, w.wall);
        this.list.splice(i, 1);
      }
    }
  },
  clear() {
    this.list.forEach((w) => scene.remove(w.m, w.wall));
    this.list.length = 0;
  },
};
