// The glossy toy materials everything is made of.
import * as THREE from 'three';
import { plasticBump, metalBump, woodBump } from './textures.js';

export function toyMat(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.28,
    metalness: opts.metalness ?? 0.04,
    clearcoat: opts.clearcoat ?? 0.9,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    bumpMap: opts.bumpMap === null ? null : opts.bumpMap || plasticBump,
    bumpScale: opts.bumpScale ?? 0.014,
    envMapIntensity: opts.envMapIntensity ?? 1.25,
    map: opts.map || null,
    side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    sheen: opts.sheen ?? 0,
    sheenRoughness: opts.sheenRoughness ?? 0.5,
  });
}

export function metalToyMat(color, opts = {}) {
  return toyMat(color, {
    metalness: opts.metalness ?? 0.84,
    roughness: opts.roughness ?? 0.2,
    clearcoat: opts.clearcoat ?? 0.7,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    bumpMap: opts.bumpMap || metalBump,
    bumpScale: opts.bumpScale ?? 0.016,
    envMapIntensity: opts.envMapIntensity ?? 1.35,
    ...opts,
  });
}

export const M = {
  chrome: metalToyMat(0xe2eaee, { metalness: 0.92, roughness: 0.14, clearcoat: 0.9 }),
  steel: metalToyMat(0x96a6ad, { metalness: 0.72, roughness: 0.24, clearcoat: 0.8 }),
  dark: toyMat(0x283238, { roughness: 0.26, metalness: 0.32, clearcoat: 0.9 }),
  copper: metalToyMat(0xd48248, { metalness: 0.84, roughness: 0.2, clearcoat: 0.85 }),
  brass: metalToyMat(0xe2b152, { metalness: 0.82, roughness: 0.22, clearcoat: 0.85 }),
  benchTop: toyMat(0x203138, { roughness: 0.24, metalness: 0.08, clearcoat: 0.95 }),
  white: toyMat(0xf5f3ec, { roughness: 0.26, clearcoat: 0.88, bumpMap: plasticBump }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xd6f6ff,
    metalness: 0.05,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    envMapIntensity: 2.2,
  }),
  agar: toyMat(0xf4dc8e, { roughness: 0.18, clearcoat: 1.0, transparent: true, opacity: 0.88 }),
  red: toyMat(0xe0322c, { roughness: 0.22, metalness: 0.1, clearcoat: 1.0 }),
  wood: toyMat(0xb27f48, { roughness: 0.34, clearcoat: 0.78, bumpMap: woodBump, bumpScale: 0.025 }),
  hay: toyMat(0xdfbc62, { roughness: 0.65, clearcoat: 0.3, bumpMap: woodBump, bumpScale: 0.02 }),
  black: toyMat(0x161b1e, { roughness: 0.22, metalness: 0.16, clearcoat: 0.95 }),
};

export function glowMat(color, intensity = 2.5) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false });
}
