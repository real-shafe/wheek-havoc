// The scenes, cameras and lights. Nothing here needs WebGL.
import * as THREE from 'three';
import { SAVE } from '../save.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1416);
scene.fog = new THREE.Fog(0x0b1416, 10, 64);
export const camera = new THREE.PerspectiveCamera(SAVE.settings.fov, innerWidth / innerHeight, 0.05, 220);
camera.rotation.order = 'YXZ';
scene.add(camera);

// viewmodel (paws) live in their own scene so they never clip into walls
export const vmScene = new THREE.Scene();

export const vmCamera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.01, 20);
vmScene.add(vmCamera);

// lights
export const hemi = new THREE.HemisphereLight(0xd8f4ff, 0x4a3426, 0.75);

scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
sun.position.set(14, 30, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);
export const rim = new THREE.DirectionalLight(0x7fe9ff, 0.9);
rim.position.set(-18, 12, -14);
scene.add(rim);

// pooled point lights for impact flashes (fixed count so shaders never recompile)
export const flashLights = [];

for (let i = 0; i < 4; i++) {
  const l = new THREE.PointLight(0xffffff, 0, 12, 2);
  l.userData = { life: 0, max: 1, peak: 0 };
  scene.add(l);
  flashLights.push(l);
}

// two alarm lights that pulse red
export const alarmLights = [];

for (let i = 0; i < 2; i++) {
  const l = new THREE.PointLight(0xff2a2a, 0, 26, 1.6);
  scene.add(l);
  alarmLights.push(l);
}
const vmHemi = new THREE.HemisphereLight(0xfff1e0, 0x52372a, 0.95);
vmScene.add(vmHemi);
const vmKey = new THREE.DirectionalLight(0xfff0dd, 1.6);
vmKey.position.set(1, 2, 1.5);
vmScene.add(vmKey);
export const vmTint = new THREE.PointLight(0xffffff, 0, 3, 2);
vmTint.position.set(0, 0.2, -0.4);
vmScene.add(vmTint);
