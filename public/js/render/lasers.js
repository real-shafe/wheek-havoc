// The two Optic Beam lasers.
import * as THREE from 'three';
import { _v1, _v2 } from '../vectors.js';
import { scene, camera } from './scene.js';
import { FX } from './fx.js';

/* eye-laser beams */
export const Lasers = {
  beams: [],
  visibleT: 0,
  init() {
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xff3c9a).multiplyScalar(1.5),
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const core = new THREE.Mesh(
        outer.geometry,
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd0ea).multiplyScalar(1.6), toneMapped: false }),
      );
      outer.scale.set(0.05, 0.05, 1);
      core.scale.set(0.014, 0.014, 1);
      g.add(outer, core);
      g.visible = false;
      scene.add(g);
      this.beams.push({ g, outer, core });
    }
  },
  show(eye, dir, end) {
    const right = _v1.set(1, 0, 0).applyEuler(camera.rotation),
      up = _v2.set(0, 1, 0).applyEuler(camera.rotation);
    this.beams.forEach((b, i) => {
      const o = eye
        .clone()
        .addScaledVector(right, i ? 0.13 : -0.13)
        .addScaledVector(up, -0.2)
        .addScaledVector(dir, 0.55);
      b.g.position.copy(o);
      b.g.lookAt(end);
      const len = o.distanceTo(end);
      const w = 1 + Math.sin(FX.time * 70 + i) * 0.25;
      b.outer.scale.set(0.05 * w, 0.05 * w, len);
      b.core.scale.set(0.014, 0.014, len);
      b.g.visible = true;
    });
    this.shown = true;
  },
  update() {
    if (!this.shown) this.hide();
    this.shown = false;
  },
  hide() {
    this.beams.forEach((b) => (b.g.visible = false));
  },
};
