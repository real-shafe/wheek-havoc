// Darts and acid beakers.
import * as THREE from 'three';
import { rand, dist2 } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { HALF, WALL_H } from '../config/arena.js';
import { scene } from '../render/scene.js';
import { glowTex } from '../render/textures.js';
import { M, glowMat } from '../render/materials.js';
import { geo, mesh } from '../render/meshes.js';
import { Sound } from '../audio/sound.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { floatText, damageNumber } from '../ui/callouts.js';
import { Hazards } from './hazards.js';
import { Player } from '../player/player.js';
import { explosion } from '../game/blasts.js';
import { Game } from '../game/game.js';

export const Projectiles = {
  list: [],
  dartGeo: new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8).rotateX(Math.PI / 2),
  needleGeo: new THREE.ConeGeometry(0.03, 0.3, 6).rotateX(Math.PI / 2).translate(0, 0, 0.38),
  spawn(kind, pos, vel, o = {}) {
    const g = new THREE.Group();
    if (kind === 'dart') {
      g.add(new THREE.Mesh(this.dartGeo, glowMat(0xff4fa3, 2.4)));
      g.add(new THREE.Mesh(this.needleGeo, M.chrome));
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff4fa3,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.8,
        }),
      );
      glow.scale.setScalar(1.2);
      g.add(glow);
    } else if (kind === 'feather') {
      const f = new THREE.Mesh(geo.sph, glowMat(0xfff1c0, 2.2));
      f.scale.set(0.08, 0.03, 0.32);
      g.add(f);
    } else if (kind === 'beaker') {
      g.add(mesh(geo.cyl, M.glass, 0.28, 0.5, 0.28, 0, 0, 0, false));
      const l = new THREE.Mesh(geo.sph, glowMat(0x9dff3a, 2));
      l.scale.set(0.25, 0.22, 0.25);
      l.position.y = -0.1;
      g.add(l);
    }
    g.position.copy(pos);
    scene.add(g);
    const p = {
      kind,
      mesh: g,
      pos: g.position,
      vel: vel.clone(),
      life: o.life || 4,
      dmg: o.dmg || 8,
      friendly: !!o.friendly,
      owner: o.owner,
      target: o.target || null,
      tele: null,
      spin: rand(-10, 10),
    };
    this.list.push(p);
    return p;
  },
  lob(from, tx, tz, T) {
    const g = 20,
      vx = (tx - from.x) / T,
      vz = (tz - from.z) / T,
      vy = (0.2 - from.y + 0.5 * g * T * T) / T;
    const p = this.spawn('beaker', from, _v2.set(vx, vy, vz), { dmg: 12, life: T + 1 });
    p.grav = g;
    const tele = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.4, 40),
      new THREE.MeshBasicMaterial({
        color: 0xff3030,
        transparent: true,
        opacity: 0.8,
        toneMapped: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 40),
      new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }),
    );
    ring.rotation.x = disc.rotation.x = -Math.PI / 2;
    tele.add(ring, disc);
    tele.position.set(tx, 0.06, tz);
    scene.add(tele);
    p.tele = tele;
    p.teleDisc = disc;
    p.T = T;
    p.age = 0;
  },
  reflect(p, dir) {
    p.friendly = true;
    p.vel.copy(dir).multiplyScalar(30);
    p.dmg = 30;
    p.life = 2;
    p.mesh.children[0].material = glowMat(0x8dff4a, 3);
    if (p.mesh.children[2]) p.mesh.children[2].material.color.set(0x8dff4a);
    FX.sparkBurst(p.pos, 0x8dff4a, 14, 10);
    Sound.ding();
    FX.hitstop(0.06);
    floatText(p.pos.clone(), 'RETURN TO SENDER!', 'word', { color: '#8dff4a' });
  },
  kill(i, fx = true) {
    const p = this.list[i];
    if (fx) FX.sparkBurst(p.pos, p.friendly ? 0x8dff4a : 0xff4fa3, 6, 6);
    scene.remove(p.mesh);
    if (p.tele) scene.remove(p.tele);
    this.list.splice(i, 1);
  },
  update(dt) {
    const P = Player;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.kind === 'feather' && p.target && !p.target.dead) {
        _v1.copy(p.target.center).sub(p.pos).normalize().multiplyScalar(26);
        p.vel.lerp(_v1, Math.min(1, 6 * dt));
      }
      if (p.grav) p.vel.y -= p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.vel.lengthSq() > 0.01) p.mesh.lookAt(_v1.copy(p.pos).add(p.vel));
      if (p.kind === 'beaker') {
        p.mesh.rotation.z += p.spin * dt;
        p.age += dt;
        const k = p.age / p.T;
        p.tele.children[0].material.opacity = 0.5 + Math.sin(p.age * 25) * 0.3;
        p.teleDisc.material.opacity = 0.1 + k * 0.3;
        p.tele.scale.setScalar(1.15 - k * 0.15);
      }
      if (p.life <= 0) {
        this.kill(i);
        continue;
      }
      // world
      const out = Math.abs(p.pos.x) > HALF || Math.abs(p.pos.z) > HALF || p.pos.y < 0.05 || p.pos.y > WALL_H;
      const hitStatic = !out && World.colliders.some((c) => p.pos.y > c.y0 && p.pos.y < c.y1 && World.overlapXZ(c, p.pos.x, p.pos.z, 0.05));
      if (out || hitStatic) {
        if (p.kind === 'beaker') {
          Hazards.acid(p.pos.x, p.pos.z, 2.4, 6);
          explosion(_v1.set(p.pos.x, 0.5, p.pos.z), 2.3, 12, { color: 0x9dff3a, noEnemies: true, small: true });
          Sound.shatter();
        }
        this.kill(i);
        continue;
      }
      if (p.friendly) {
        for (const e of Game.enemies) {
          if (e.dead || e.state === 'drop') continue;
          if (
            p.pos.distanceTo(e.center) < e.def.r + 0.45 ||
            (e.type !== 'drone' &&
              dist2(p.pos.x, p.pos.z, e.pos.x, e.pos.z) < e.def.r + 0.3 &&
              p.pos.y > e.pos.y &&
              p.pos.y < e.pos.y + e.def.h)
          ) {
            _v1.copy(p.vel).setY(0).normalize();
            const d = e.damage(p.dmg, { dir: _v1, knock: p.kind === 'feather' ? 3 : 10, up: 3 });
            damageNumber(e, d, false);
            Sound.punch(0.6);
            this.kill(i);
            break;
          }
        }
      } else if (!P.dead && p.kind === 'dart') {
        if (p.pos.distanceTo(_v1.set(P.pos.x, P.pos.y + P.eye * 0.6, P.pos.z)) < 0.75) {
          P.hurt(p.dmg, p.owner);
          this.kill(i);
        }
      }
    }
  },
  clear() {
    while (this.list.length) this.kill(0, false);
  },
};
