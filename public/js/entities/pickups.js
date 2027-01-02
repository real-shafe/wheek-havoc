// Pills (XP), medicine bottles, IV pouches and syringes.
import * as THREE from 'three';
import { rand, dist2, TAU } from '../math.js';
import { _v1, _v2, _v3, _q1, _e1, _m1 } from '../vectors.js';
import { VIALS } from '../config/upgrades.js';
import { scene } from '../render/scene.js';
import { canvasTex, glowTex } from '../render/textures.js';
import { rxLabelTex } from '../render/labels.js';
import { M, glowMat } from '../render/materials.js';
import { geo, roundedPart, mesh } from '../render/meshes.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';
import { floatText } from '../ui/callouts.js';
import { Player } from '../player/player.js';
import { addXp } from '../game/rewards.js';
import { Game } from '../game/game.js';

/* medicine capsules (xp), amber Rx bottles (small heal), IV pouches (major heal), medical syringes (power-ups) */
export const Pickups = {
  pellets: [],
  lettuce: [],
  ivPouches: [],
  vials: [],
  streak: 0,
  streakT: 0,
  init() {
    // Two-tone glossy medicine gelcap texture for XP capsules
    const capTex = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#69f06a';
      g.fillRect(0, 0, w, h / 2);
      g.fillStyle = '#f8f9fa';
      g.fillRect(0, h / 2, w, h / 2);
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(0, h / 2 - 2, w, 4);
    });
    this.pelletMesh = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.08, 0.16, 6, 10),
      new THREE.MeshPhysicalMaterial({
        map: capTex,
        emissive: 0x246b24,
        emissiveIntensity: 0.7,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
      400,
    );
    this.pelletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pelletMesh.count = 0;
    this.pelletMesh.frustumCulled = false;
    scene.add(this.pelletMesh);
    this.amberMat = new THREE.MeshPhysicalMaterial({
      color: 0xc85c12,
      transparent: true,
      opacity: 0.82,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    this.rxMat = new THREE.MeshStandardMaterial({ map: rxLabelTex, roughness: 0.4 });
    this.ivBagMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.48,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
  },
  pellet(pos, n, value = 1) {
    for (let i = 0; i < n; i++)
      this.pellets.push({
        p: pos.clone().add(_v1.set(rand(-0.3, 0.3), 0.3, rand(-0.3, 0.3))),
        v: new THREE.Vector3(rand(-4, 4), rand(5, 9), rand(-4, 4)),
        value,
        t: 0,
        r: rand(0, TAU),
      });
  },
  addLettuce(pos) {
    // Glossy Amber Rx Medicine Bottle for health pickups (+15 HP)
    const m = new THREE.Group();
    m.add(mesh(geo.cyl, this.amberMat, 0.24, 0.56, 0.24, 0, 0.28, 0, false));
    const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.246, 0.34, 20, 1, true, -1.1, 2.2), this.rxMat);
    lab.position.y = 0.28;
    m.add(lab);
    m.add(mesh(geo.cyl, M.white, 0.265, 0.14, 0.265, 0, 0.62, 0));
    m.position.copy(pos);
    scene.add(m);
    this.lettuce.push({ m, p: m.position, v: new THREE.Vector3(rand(-3, 3), 7, rand(-3, 3)), t: 0 });
  },
  addIvPouch(pos) {
    // Glossy Hanging IV Saline Pouch for major health pickups (+45 HP)
    const m = new THREE.Group();
    m.add(mesh(roundedPart, this.ivBagMat, 0.56, 0.82, 0.2, 0, 0.55, 0, false));
    m.add(mesh(roundedPart, glowMat(0x56f58b, 1.55), 0.44, 0.54, 0.13, 0, 0.47, 0, false));
    for (const s of [-1, 1]) {
      m.add(mesh(geo.box, M.red, 0.2, 0.055, 0.02, 0, 0.58, s * 0.11, false));
      m.add(mesh(geo.box, M.red, 0.055, 0.2, 0.02, 0, 0.58, s * 0.11, false));
    }
    m.add(mesh(geo.cyl, M.white, 0.055, 0.2, 0.055, 0, 0.08, 0, false));
    m.add(mesh(geo.torus, M.white, 0.09, 0.09, 0.09, 0, 1.0, 0, false));
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x56f58b,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.72,
      }),
    );
    glow.scale.setScalar(1.7);
    glow.position.y = 0.55;
    m.add(glow);
    m.position.copy(pos);
    scene.add(m);
    this.ivPouches.push({ m, p: m.position, v: new THREE.Vector3(rand(-2.5, 2.5), 7.5, rand(-2.5, 2.5)), t: 0 });
  },
  addVial(type, x, z, fromSky = true) {
    // Glossy Medical Syringe power-up
    const V = VIALS[type];
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.z = -0.34;
    inner.add(mesh(geo.cyl, M.glass, 0.18, 1.02, 0.18, 0, 0, 0, false));
    inner.add(mesh(geo.cyl, glowMat(V.color, 2.2), 0.14, 0.66, 0.14, 0, -0.09, 0, false));
    inner.add(mesh(geo.cyl, M.white, 0.28, 0.05, 0.18, 0, 0.52, 0, false));
    inner.add(mesh(geo.cyl, M.black, 0.145, 0.08, 0.145, 0, 0.26, 0, false));
    inner.add(mesh(geo.cyl, M.white, 0.04, 0.56, 0.04, 0, 0.58, 0, false));
    inner.add(mesh(geo.cyl, M.white, 0.16, 0.045, 0.16, 0, 0.86, 0, false));
    const hub = mesh(geo.cone, M.steel, 0.085, 0.2, 0.085, 0, -0.6, 0, false);
    hub.rotation.x = Math.PI;
    inner.add(hub);
    inner.add(mesh(geo.cyl, M.chrome, 0.016, 0.48, 0.016, 0, -0.92, 0, false));
    g.add(inner);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: V.color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      }),
    );
    glow.scale.setScalar(2.4);
    g.add(glow);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.9, 14, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: V.color,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    pillar.position.y = 6.2;
    g.add(pillar);
    g.scale.setScalar(1.25);
    g.position.set(x, fromSky ? 12 : 1.4, z);
    scene.add(g);
    this.vials.push({ type, m: g, p: g.position, inner, pillar, t: 0, life: 22, landed: !fromSky });
    if (fromSky) floatText(_v1.set(x, 3, z).clone(), V.name, 'word', { color: V.css, life: 1.4, vy: 0 });
  },
  update(dt) {
    const P = Player,
      eyeP = _v3.set(P.pos.x, P.pos.y + 0.6, P.pos.z);
    this.streakT -= dt;
    if (this.streakT <= 0) this.streak = 0;
    const magnet = 3.6 * (1 + (P.mut.magnet || 0)) * (P.giant > 0 ? 2 : 1);
    let n = 0;
    const pm = this.pelletMesh;
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const q = this.pellets[i];
      q.t += dt;
      const d = q.p.distanceTo(eyeP);
      if (q.t > 0.35 && (d < magnet || Game.vacuum) && !P.dead) {
        _v1
          .copy(eyeP)
          .sub(q.p)
          .normalize()
          .multiplyScalar(Math.min(40, 10 + q.t * 18));
        q.v.lerp(_v1, Math.min(1, 9 * dt));
      } else {
        q.v.y -= 22 * dt;
        q.v.x *= Math.exp(-1.5 * dt);
        q.v.z *= Math.exp(-1.5 * dt);
      }
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < 0.12) {
        q.p.y = 0.12;
        q.v.y = Math.abs(q.v.y) * 0.45;
      }
      if (d < 0.9 && q.t > 0.25) {
        this.pellets.splice(i, 1);
        addXp(q.value);
        this.streak++;
        this.streakT = 0.45;
        Sound.pellet(this.streak);
        continue;
      }
      q.r += dt * 4;
      _q1.setFromEuler(_e1.set(q.r, q.r * 0.7, 0));
      _m1.compose(q.p, _q1, _v2.set(1, 1, 1));
      pm.setMatrixAt(n++, _m1);
    }
    pm.count = n;
    pm.instanceMatrix.needsUpdate = true;
    for (let i = this.lettuce.length - 1; i >= 0; i--) {
      const l = this.lettuce[i];
      l.t += dt;
      const d = l.p.distanceTo(eyeP);
      if (l.t > 0.4 && d < 3 && P.hp < P.maxHp) {
        _v1.copy(eyeP).sub(l.p).normalize().multiplyScalar(14);
        l.v.lerp(_v1, Math.min(1, 8 * dt));
      } else l.v.y -= 20 * dt;
      l.p.addScaledVector(l.v, dt);
      if (l.p.y < 0.1) {
        l.p.y = 0.1;
        l.v.set(l.v.x * 0.5, Math.abs(l.v.y) * 0.3, l.v.z * 0.5);
      }
      l.m.rotation.y += dt * 2;
      if (d < 1 && l.t > 0.3 && P.hp < P.maxHp) {
        P.heal(15);
        scene.remove(l.m);
        this.lettuce.splice(i, 1);
        continue;
      }
      if (l.t > 25) {
        scene.remove(l.m);
        this.lettuce.splice(i, 1);
      }
    }
    for (let i = this.ivPouches.length - 1; i >= 0; i--) {
      const iv = this.ivPouches[i];
      iv.t += dt;
      const d = iv.p.distanceTo(eyeP);
      if (iv.t > 0.4 && d < 3.6 && P.hp < P.maxHp) {
        _v1.copy(eyeP).sub(iv.p).normalize().multiplyScalar(14);
        iv.v.lerp(_v1, Math.min(1, 8 * dt));
      } else iv.v.y -= 20 * dt;
      iv.p.addScaledVector(iv.v, dt);
      if (iv.p.y < 0.16) {
        iv.p.y = 0.16;
        iv.v.set(iv.v.x * 0.5, Math.abs(iv.v.y) * 0.3, iv.v.z * 0.5);
      }
      iv.m.rotation.y += dt * 1.8;
      if (d < 1.15 && iv.t > 0.3 && P.hp < P.maxHp) {
        P.heal(45);
        floatText(iv.p.clone().add(_v1.set(0, 1.1, 0)), '+45 IV INFUSION', 'heal');
        scene.remove(iv.m);
        this.ivPouches.splice(i, 1);
        continue;
      }
      if (iv.t > 32) {
        scene.remove(iv.m);
        this.ivPouches.splice(i, 1);
      }
    }
    for (let i = this.vials.length - 1; i >= 0; i--) {
      const v = this.vials[i];
      v.t += dt;
      v.life -= dt;
      if (!v.landed) {
        v.p.y = Math.max(1.4, v.p.y - dt * 14);
        if (v.p.y <= 1.4) {
          v.landed = true;
          FX.ring(v.p.x, 0.06, v.p.z, VIALS[v.type].color, 2.5, 0.5);
          FX.sparkBurst(v.p, VIALS[v.type].color, 16, 6);
          Sound.ding();
        }
      } else v.p.y = 1.4 + Math.sin(v.t * 3) * 0.15;
      v.inner.rotation.y += dt * 1.6;
      v.inner.rotation.z = Math.sin(v.t * 2) * 0.15;
      v.pillar.material.opacity = 0.1 + Math.sin(v.t * 5) * 0.04;
      if (v.life < 3) v.m.visible = Math.sin(v.t * 25) > 0;
      if (v.landed && dist2(v.p.x, v.p.z, P.pos.x, P.pos.z) < 1.6 + (P.giant > 0 ? 1.5 : 0) && P.pos.y < v.p.y + 1.5 && !P.dead) {
        P.drinkVial(v.type);
        scene.remove(v.m);
        this.vials.splice(i, 1);
        continue;
      }
      if (v.life <= 0) {
        scene.remove(v.m);
        this.vials.splice(i, 1);
      }
    }
  },
  clear() {
    this.pellets.length = 0;
    this.pelletMesh.count = 0;
    this.lettuce.forEach((l) => scene.remove(l.m));
    this.lettuce.length = 0;
    this.ivPouches.forEach((iv) => scene.remove(iv.m));
    this.ivPouches.length = 0;
    this.vials.forEach((v) => scene.remove(v.m));
    this.vials.length = 0;
  },
};
