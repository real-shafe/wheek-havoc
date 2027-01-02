// Shared shapes, and short ways to place them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  sph: new THREE.SphereGeometry(1, 20, 14),
  sphLo: new THREE.SphereGeometry(1, 10, 8),
  ico: new THREE.IcosahedronGeometry(1, 0),
  cone: new THREE.ConeGeometry(1, 1, 16),
  plane: new THREE.PlaneGeometry(1, 1),
  torus: new THREE.TorusGeometry(1, 0.18, 8, 24),
};

export const roundedHead = new RoundedBoxGeometry(1, 1, 1, 3, 0.18);

// Small fixtures share a much lighter bevel than the face and coat.
export const roundedPart = new RoundedBoxGeometry(1, 1, 1, 1, 0.16);

export function mesh(g, m, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz);
  o.position.set(x, y, z);
  if (shadow) {
    o.castShadow = true;
    o.receiveShadow = true;
  }
  return o;
}

export function addMesh(parent, g, m, sx, sy, sz, x, y, z, shadow = true) {
  const o = mesh(g, m, sx, sy, sz, x, y, z, shadow);
  parent.add(o);
  return o;
}
