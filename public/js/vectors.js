// Shared scratch objects, so that code which runs every frame does not allocate.
// Anything may overwrite them: use them right away and clone() what has to last.
import * as THREE from 'three';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const _v1 = new THREE.Vector3(),
  _v2 = new THREE.Vector3(),
  _v3 = new THREE.Vector3();
export const _q1 = new THREE.Quaternion();
export const _e1 = new THREE.Euler();
export const _m1 = new THREE.Matrix4();
export const _c1 = new THREE.Color();
export const UP = new THREE.Vector3(0, 1, 0);
export const FWD = new THREE.Vector3(0, 0, 1);
