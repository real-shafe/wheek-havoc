// Acid puddles.
import * as THREE from 'three';
import { rand, dist2 } from '../math.js';
import { scene } from '../render/scene.js';
import { splatTex } from '../render/textures.js';
import { FX } from '../render/fx.js';
import { damageNumber } from '../ui/callouts.js';
import { Player } from '../player/player.js';
import { Game } from '../game/game.js';

/* acid puddles */
export const Hazards = {
  list: [],
  acid(x, z, r, life) {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(r, 36),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x8dff3a).multiplyScalar(1.4),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        toneMapped: false,
        alphaMap: splatTex,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.05, z);
    m.scale.setScalar(0.2);
    scene.add(m);
    this.list.push({ x, z, r, life, max: life, m, tick: 0 });
  },
  update(dt) {
    const P = Player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.life -= dt;
      const k = Math.min(1, (h.max - h.life) * 5) * Math.min(1, h.life / 0.6);
      h.m.scale.setScalar(Math.max(0.01, k));
      h.m.material.opacity = 0.55 + Math.sin(FX.time * 5 + i) * 0.1;
      if (Math.random() < dt * 8)
        FX.glows.spawn({
          x: h.x + rand(-h.r, h.r) * 0.6,
          y: 0.1,
          z: h.z + rand(-h.r, h.r) * 0.6,
          vy: rand(0.5, 1.5),
          s: rand(0.06, 0.14),
          life: rand(0.4, 0.8),
          color: 0x8dff3a,
          grow: 0.5,
        });
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.25;
        if (dist2(P.pos.x, P.pos.z, h.x, h.z) < h.r * 0.9 && P.pos.y < 0.3 + P.ground) P.hurt(4, null, 0, null, true);
        for (const e of Game.enemies)
          if (!e.dead && !e.def.fly && e.pos.y < 0.3 && dist2(e.pos.x, e.pos.z, h.x, h.z) < h.r) {
            const d = e.damage(e.type === 'boss' ? 4 : 7, { knock: 0 });
            damageNumber(e, d, false, '#9dff3a');
          }
      }
      if (h.life <= 0) {
        scene.remove(h.m);
        this.list.splice(i, 1);
      }
    }
  },
  clear() {
    this.list.forEach((h) => scene.remove(h.m));
    this.list.length = 0;
  },
};
