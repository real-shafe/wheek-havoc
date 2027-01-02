// Hydrogen and liquid nitrogen cylinders that can be punched into the robots.
import * as THREE from 'three';
import { rand, TAU } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { scene } from '../render/scene.js';
import { tankLabel, gaugeTex, cryoLabelTex } from '../render/labels.js';
import { toyMat, metalToyMat, M, glowMat } from '../render/materials.js';
import { geo, mesh } from '../render/meshes.js';
import { Sound } from '../audio/sound.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { floatText } from '../ui/callouts.js';
import { explosion } from '../game/blasts.js';
import { Game } from '../game/game.js';

/* explosive laboratory canisters: red H2 flammable cylinders + ice-blue LN2 cryogenic dewars */
export class Tank {
  constructor(x, z, kind = 'h2') {
    this.kind = kind;
    const g = new THREE.Group();
    if (kind === 'cryo') {
      const frostStrut = metalToyMat(0xa8defa, { roughness: 0.2, metalness: 0.52, clearcoat: 0.94 });
      const capMat = toyMat(0x21394a, { roughness: 0.24, clearcoat: 0.92 });
      const frostCore = glowMat(0x5ce8ff, 1.75);
      g.add(mesh(geo.cyl, capMat, 0.54, 0.24, 0.54, 0, 0.12, 0));
      g.add(mesh(geo.cyl, capMat, 0.54, 0.24, 0.54, 0, 1.96, 0));
      g.add(mesh(geo.cyl, M.glass, 0.44, 1.66, 0.44, 0, 1.04, 0, false));
      g.add(mesh(geo.cyl, frostCore, 0.33, 1.48, 0.33, 0, 1.04, 0, false));
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + Math.PI / 4;
        g.add(mesh(geo.cyl, frostStrut, 0.055, 1.74, 0.055, Math.cos(a) * 0.49, 1.04, Math.sin(a) * 0.49));
      }
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.455, 0.455, 0.48, 20, 1, true, -0.95, 1.9),
        toyMat(0xffffff, { map: cryoLabelTex, roughness: 0.24, clearcoat: 0.94 }),
      );
      band.position.y = 0.72;
      g.add(band);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.2, 22), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.3 }));
      dial.position.set(0, 1.48, 0.48);
      g.add(dial);
      g.add(mesh(geo.cyl, M.chrome, 0.12, 0.32, 0.12, 0, 2.22, 0));
      const w = mesh(geo.torus, toyMat(0x2ea8f0, { roughness: 0.22, clearcoat: 0.95 }), 0.17, 0.17, 0.17, 0, 2.4, 0);
      w.rotation.x = Math.PI / 2;
      g.add(w);
    } else {
      g.add(mesh(geo.cyl, M.red, 0.45, 2.0, 0.45, 0, 1.0, 0));
      g.add(mesh(geo.sph, M.red, 0.45, 0.3, 0.45, 0, 2.0, 0));
      g.add(mesh(geo.cyl, M.dark, 0.14, 0.35, 0.14, 0, 2.35, 0));
      const w = mesh(geo.torus, M.chrome, 0.16, 0.16, 0.16, 0, 2.5, 0);
      w.rotation.x = Math.PI / 2;
      g.add(w);
      const lab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.458, 0.458, 0.72, 20, 1, true, -0.9, 1.8),
        toyMat(0xffffff, { map: tankLabel, roughness: 0.24, clearcoat: 0.95 }),
      );
      lab.position.y = 1.2;
      g.add(lab);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rand(0, TAU);
    scene.add(g);
    this.m = g;
    this.pos = g.position;
    this.vel = new THREE.Vector3();
    this.state = 'idle';
    this.fuse = 0;
    this.exploded = false;
    this.spin = new THREE.Vector3();
    this.r = 0.52;
  }
  get center() {
    return _v2.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
  }
  ignite(dir, power = 18) {
    if (this.exploded) return;
    if (this.state === 'flying') {
      this.vel.addScaledVector(dir, power * 0.6);
      return;
    }
    this.state = 'flying';
    this.fuse = 1.3;
    this.vel.set(dir.x * power, 7, dir.z * power);
    this.spin.set(rand(-10, 10), rand(-6, 6), rand(-10, 10));
    Sound.clang();
    Sound.hiss();
  }
  update(dt) {
    if (this.exploded) return;
    if (this.state !== 'flying') return;
    this.fuse -= dt;
    this.vel.y -= 24 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.m.rotation.x += this.spin.x * dt;
    this.m.rotation.z += this.spin.z * dt;
    if (Math.random() < dt * 60) {
      const col = this.kind === 'cryo' ? 0x6ceeff : 0xffd23f;
      FX.puff(this.center, this.kind === 'cryo' ? 0xd8f8ff : 0xffffff, 1, 0.28, 1, 0.45);
      FX.sparkBurst(this.center, col, 1, 4);
    }
    if (this.pos.y < 0) {
      this.pos.y = 0;
      this.vel.y *= -0.4;
    }
    World.resolve(this.pos, 0.5, 1.5, 0);
    this.hitWall = World.hitWall;
    let boom = this.fuse <= 0 || this.hitWall;
    for (const e of Game.enemies) if (!e.dead && e.state !== 'drop' && this.center.distanceTo(e.center) < e.def.r + 0.9) boom = true;
    if (boom) this.explode();
  }
  explode() {
    if (this.exploded) return;
    this.exploded = true;
    scene.remove(this.m);
    if (this.kind === 'cryo') {
      explosion(this.center.clone(), 5.4, 58, { color: 0x5ce8ff, big: true, cryo: true });
      floatText(this.center.clone().add(_v1.set(0, 1.2, 0)), 'CRYO BLAST!', 'word', { color: '#7cf2ff' });
    } else {
      explosion(this.center.clone(), 4.8, 75, { color: 0xff6a2a, big: true });
    }
  }
}
