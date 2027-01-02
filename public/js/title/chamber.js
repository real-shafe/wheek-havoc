// The weighing scale on the title screen, and the light for it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3 } from '../vectors.js';
import { HALF, SECTORS } from '../config/arena.js';
import { hemi, sun, rim } from '../render/scene.js';
import { floorBump } from '../render/textures.js';
import { scaleScreenTex } from '../render/labels.js';
import { toyMat, metalToyMat, M, glowMat } from '../render/materials.js';
import { geo, roundedPart, addMesh } from '../render/meshes.js';
import { consolidate } from '../render/merge.js';
import { World } from '../world/world.js';

// Specimen Weigh-Scale & Cracked Observation Window Title Stage (glossy toy-diorama finish)
export function makeChamber() {
  const stage = new THREE.Group();
  stage.position.z = HALF - 6;
  const ceramic = toyMat(0xb0c2ca, { roughness: 0.36, clearcoat: 0.52 });
  const benchMat = toyMat(0x1b2c3b, { roughness: 0.26, metalness: 0.14, clearcoat: 0.92, bumpMap: floorBump, bumpScale: 0.014 });
  const wallBack = toyMat(0x132536, { roughness: 0.34, clearcoat: 0.65 });
  const chrome = metalToyMat(0x9fb2bc, { metalness: 0.82, roughness: 0.26, clearcoat: 0.55 });
  const dark = toyMat(0x1d262e, { roughness: 0.24, metalness: 0.3, clearcoat: 0.92 });
  const barMat = glowMat(0xff3d55, 1.35);
  const tealGlow = glowMat(0x40edff, 1.65);

  // Extended lab bench tabletop & rear laboratory bulkhead
  addMesh(stage, geo.box, benchMat, 32, 0.5, 14, 0, -0.25, 0, false).receiveShadow = true;
  addMesh(stage, geo.box, wallBack, 32, 18, 0.6, 0, 4, 4.3, false);
  // Subtle teal bench edge trim
  addMesh(stage, geo.box, tealGlow, 30, 0.06, 0.08, 0, 0.01, -3.5, false);

  // Heavy glossy Specimen Weigh Scale plinth (centered at origin; top pan sits at y = 0.62)
  addMesh(stage, new RoundedBoxGeometry(3.4, 0.46, 2.85, 4, 0.11), ceramic, 1, 1, 1, 0, 0.23, -0.05).receiveShadow = true;
  for (const sx of [-1.42, 1.42])
    for (const sz of [-1.18, 1.08]) {
      addMesh(stage, geo.cyl, dark, 0.16, 0.08, 0.16, sx, 0.04, sz, false);
    }
  // Brushed chrome circular weighing pan + dark rubber grip pad (subtly dips when Subject 007 is poked!)
  const panGroup = new THREE.Group();
  stage.add(panGroup);
  addMesh(panGroup, geo.cyl, chrome, 1.48, 0.13, 1.48, 0, 0.52, -0.04).receiveShadow = true;
  addMesh(panGroup, geo.cyl, dark, 1.3, 0.035, 1.3, 0, 0.6, -0.04).receiveShadow = true;
  // Slanted front digital LCD readout facing the title camera (-Z direction!)
  const readout = new THREE.Group();
  readout.position.set(0, 0.28, -1.56);
  readout.rotation.y = Math.PI;
  readout.rotation.x = -0.42;
  stage.add(readout);
  addMesh(readout, roundedPart, dark, 1.66, 0.62, 0.18, 0, 0, 0);
  addMesh(readout, geo.plane, new THREE.MeshBasicMaterial({ map: scaleScreenTex, toneMapped: false }), 1.5, 0.5, 1, 0, 0, 0.098, false);

  // Reinforced Cracked Observation Window behind the scale (+Z direction, behind Subject 007)
  addMesh(stage, roundedPart, dark, 6.4, 4.3, 0.34, 0, 2.35, 2.45);
  const obsGlass = new THREE.Mesh(
    geo.plane,
    new THREE.MeshPhysicalMaterial({ color: 0x163b4d, roughness: 0.08, metalness: 0.22, clearcoat: 1, transparent: true, opacity: 0.66 }),
  );
  obsGlass.scale.set(5.6, 3.55, 1);
  obsGlass.position.set(0, 2.35, 2.26);
  obsGlass.rotation.y = Math.PI;
  stage.add(obsGlass);
  // Subtle red backlit alarm louvers behind the observation glass
  const louvers = [];
  for (let i = 0; i < 6; i++) {
    const l = addMesh(stage, geo.box, barMat, 5.2, 0.11, 0.06, 0, 0.95 + i * 0.54, 2.66, false);
    louvers.push(l);
  }
  // Starburst glass crack on the observation window
  const crackMat = glowMat(0xdff9ff, 1.15);
  [
    [0, 0, 1.25, 0.95],
    [0, 0, -1.1, 0.7],
    [0, 0, 0.95, -0.82],
    [0, 0, -0.85, -0.92],
    [0, 0, 0.15, 1.3],
  ].forEach(([x0, y0, x1, y1]) => {
    const curve = new THREE.CatmullRomCurve3(
      [
        [x0 - 0.85, y0 + 2.5, 2.24],
        [(x0 + x1) * 0.5 - 0.85, (y0 + y1) * 0.5 + 2.54, 2.24],
        [x1 - 0.85, y1 + 2.5, 2.24],
      ].map((a) => V3(...a)),
    );
    stage.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.015, 6, false), crackMat));
  });

  // Subtle glossy diorama props flanking the bench edges (amber Rx bottle + glowing beaker)
  addMesh(stage, geo.cyl, M.glass, 0.34, 0.95, 0.34, -2.55, 0.48, 0.75, false);
  addMesh(stage, geo.cyl, glowMat(0x5ee0ff, 1.4), 0.28, 0.52, 0.28, -2.55, 0.28, 0.75, false);
  addMesh(
    stage,
    geo.cyl,
    new THREE.MeshPhysicalMaterial({ color: 0xc85c12, transparent: true, opacity: 0.82, roughness: 0.12, clearcoat: 1 }),
    0.22,
    0.54,
    0.22,
    2.38,
    0.27,
    0.48,
    false,
  );
  addMesh(stage, geo.cyl, M.white, 0.24, 0.12, 0.24, 2.38, 0.58, 0.48, false);

  stage.userData.barMat = barMat;
  stage.userData.panGroup = panGroup;
  consolidate(stage, (o) => o.material === barMat || o.material === crackMat || o.material === obsGlass || o.parent === panGroup);
  return stage;
}

export function lightSet(title) {
  const S = SECTORS[World.sector];
  hemi.intensity = title ? 1.4 : 1.05;
  hemi.groundColor.set(title ? 0xf29778 : S.ground);
  sun.position.set(...(title ? [3, 5, 11] : [14, 30, 10]));
  sun.target.position.set(0, 0, title ? HALF - 6 : 0);
  sun.intensity = title ? 2.75 : 2.15;
  rim.position.set(...(title ? [-4, 3, 4] : [-18, 12, -14]));
  rim.intensity = title ? 3.5 : 1.55;
  const radius = title ? 3.2 : 31;
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, far: title ? 18 : 80 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = title ? 0.012 : 0.04;
}
