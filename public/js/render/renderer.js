// The WebGL renderer and the reflections it bakes for both scenes.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvas } from '../ui/dom.js';
import { scene, vmScene } from './scene.js';

export const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const pmrem = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
roomEnv.traverse((o) => {
  if (o.isLight) o.intensity *= 0.88;
  if (o.material) {
    if (o.material.color) o.material.color.multiplyScalar(0.85);
    if (o.material.emissive) o.material.emissiveIntensity *= 0.85;
  }
});
const envTex = pmrem.fromScene(roomEnv, 0.035).texture;
scene.environment = envTex;
vmScene.environment = envTex;
