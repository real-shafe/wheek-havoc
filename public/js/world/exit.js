// The way out: the double doors in the north wall, and the corridor behind them that shows the next sector.
import * as THREE from 'three';
import { damp } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { HALF, SECTORS } from '../config/arena.js';
import { makeFloorTex, floorBump } from '../render/textures.js';
import { labelTex, exitSignTex } from '../render/labels.js';
import { toyMat, metalToyMat, M, glowMat } from '../render/materials.js';
import { geo, roundedPart, mesh } from '../render/meshes.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';
import { Game } from '../game/game.js';

export function buildExit(world, sectorIdx) {
  buildCorridor(world.group, sectorIdx);
  buildDoors(world);
}

function buildCorridor(g, sectorIdx) {
  const nextS = SECTORS[Math.min(sectorIdx + 1, SECTORS.length - 1)];
  const isFinal = sectorIdx === 3;
  const airL = 14,
    airW = 6.8,
    airH = 7.4;
  const airFloorMat = new THREE.MeshPhysicalMaterial({
    map: makeFloorTex(isFinal ? '#73c66b' : nextS.floor[0], isFinal ? '#57a852' : nextS.floor[1], isFinal ? '#3d7d3a' : nextS.floor[2]),
    bumpMap: floorBump,
    bumpScale: 0.03,
    roughness: 0.25,
    clearcoat: 0.8,
  });
  const airFloor = new THREE.Mesh(new THREE.PlaneGeometry(airW + 10, airL + 10), airFloorMat);
  airFloor.rotation.x = -Math.PI / 2;
  airFloor.position.set(0, 0.005, -HALF - (airL + 10) / 2);
  airFloor.receiveShadow = true;
  g.add(airFloor);
  const airWallMat = toyMat(isFinal ? 0x9ee6ff : 0x26394a, { roughness: 0.34, clearcoat: 0.55 });
  for (const s of [-1, 1]) {
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(airL, airH), airWallMat);
    aw.rotation.y = (s * Math.PI) / 2;
    aw.position.set((-s * airW) / 2, airH / 2, -HALF - airL / 2);
    g.add(aw);
    g.add(
      mesh(
        geo.box,
        glowMat(isFinal ? 0x9fff8a : nextS.accent, 1.8),
        0.12,
        0.14,
        airL - 0.6,
        -s * (airW / 2 - 0.12),
        1.4,
        -HALF - airL / 2,
        false,
      ),
    );
    const rail = mesh(geo.cyl, M.chrome, 0.06, airL - 0.8, 0.06, -s * (airW / 2 - 0.26), 2.3, -HALF - airL / 2, false);
    rail.rotation.x = Math.PI / 2;
    g.add(rail);
  }
  const airCeil = new THREE.Mesh(
    new THREE.PlaneGeometry(airW + 0.4, airL),
    new THREE.MeshStandardMaterial({ color: isFinal ? 0xbef5ff : 0x1a2630, roughness: 0.8 }),
  );
  airCeil.rotation.x = Math.PI / 2;
  airCeil.position.set(0, airH, -HALF - airL / 2);
  g.add(airCeil);
  for (let z = -HALF - 2.5; z >= -HALF - 11.5; z -= 4.5) {
    g.add(mesh(geo.box, glowMat(isFinal ? 0xfff8d6 : 0xbef2ff, 1.7), 4.6, 0.12, 0.55, 0, airH - 0.1, z, false));
  }
  // Back wall of the next room visible at the end of the corridor
  const previewBack = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    isFinal ? glowMat(0xbef5ff, 1.45) : toyMat(nextS.fog, { roughness: 0.4 }),
  );
  previewBack.position.set(0, 6, -HALF - airL - 6);
  g.add(previewBack);
  const nextBanner = new THREE.Mesh(
    geo.plane,
    new THREE.MeshBasicMaterial({
      map: labelTex(
        isFinal ? ['FREEDOM', 'OUTSIDE AIRLOCK'] : ['SECTOR 0' + (sectorIdx + 2), nextS.name],
        isFinal ? '#137a46' : '#0f2234',
        isFinal ? '#eafff0' : nextS.accent,
      ),
      toneMapped: false,
    }),
  );
  nextBanner.scale.set(5.4, 2.2, 1);
  nextBanner.position.set(0, 4.9, -HALF - airL + 0.4);
  g.add(nextBanner);
}

// Cleanroom Double Doors frame (separate jambs & header — never blocks the open walk-through!)
function buildDoors(world) {
  const g = world.group;
  for (const s of [-1, 1]) g.add(mesh(roundedPart, M.dark, 0.72, 7.6, 0.9, s * 3.46, 3.8, -HALF + 0.2));
  g.add(mesh(roundedPart, M.dark, 7.64, 0.9, 0.95, 0, 7.65, -HALF + 0.2));
  const cleanDoorMat = metalToyMat(0xc8d8e0, { roughness: 0.22, metalness: 0.45, clearcoat: 0.92 });
  const winGlass = new THREE.MeshPhysicalMaterial({
    color: 0x1a3f52,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1,
    transparent: true,
    opacity: 0.62,
  });
  const doorLeaves = [];
  const doorWindows = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 3.1, 3.55, -HALF + 0.26);
    const cx = -s * 1.54;
    pivot.add(mesh(roundedPart, cleanDoorMat, 3.04, 7.05, 0.34, cx, 0, 0));
    pivot.add(mesh(roundedPart, M.dark, 1.18, 2.65, 0.38, -s * 1.9, 0.9, 0));
    const glassPane = mesh(geo.box, winGlass, 0.92, 2.4, 0.4, -s * 1.9, 0.9, 0, false);
    pivot.add(glassPane);
    doorWindows.push(glassPane);
    const bar = mesh(geo.cyl, M.chrome, 0.085, 2.15, 0.085, cx, -0.35, 0.26);
    bar.rotation.z = Math.PI / 2;
    pivot.add(bar);
    pivot.add(mesh(geo.box, toyMat(0x1bb8cc, { clearcoat: 0.95 }), 3.04, 0.36, 0.36, cx, -1.9, 0));
    for (const hy of [-2.2, 0, 2.2]) pivot.add(mesh(geo.cyl, M.chrome, 0.09, 0.34, 0.09, -s * 0.02, hy, 0.16));
    g.add(pivot);
    doorLeaves.push(pivot);
  }
  const dpLight = new THREE.Mesh(geo.box, glowMat(0xff3030, 3));
  dpLight.scale.set(5.4, 0.28, 0.2);
  dpLight.position.set(0, 7.65, -HALF + 0.72);
  g.add(dpLight);
  const exitSign = new THREE.Mesh(geo.plane, new THREE.MeshBasicMaterial({ map: exitSignTex, toneMapped: false }));
  exitSign.scale.set(3.4, 1.15, 1);
  exitSign.position.set(0, 8.95, -HALF + 0.82);
  g.add(exitSign);
  g.add(mesh(roundedPart, M.dark, 3.7, 1.38, 0.35, 0, 8.95, -HALF + 0.62, false));
  const exitGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 3, 7, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x5bff9b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  exitGlow.position.set(0, 3.5, -HALF + 1.6);
  exitGlow.scale.set(1, 1, 0.5);
  g.add(exitGlow);
  world.exitDoor = {
    left: doorLeaves[0],
    right: doorLeaves[1],
    windows: doorWindows,
    light: dpLight,
    sign: exitSign,
    glow: exitGlow,
    breached: false,
    shaking: 0,
    t: 0,
  };
}

// The Hazmat Heavy smashes through at the end of sector 01.
export function breachDoors(world) {
  const d = world.exitDoor;
  if (!d || d.breached) return;
  d.breached = true;
  d.shaking = 0;
  world.exitOpen = true;
  // Shatter cleanroom door window panes and fling both double-door leaves permanently wide open!
  if (d.windows)
    d.windows.forEach((w) => {
      w.visible = false;
    });
  const pos = _v1.set(0, 3.2, -HALF + 0.5).clone();
  FX.sparkBurst(pos, 0x8ef7ff, 34, 16, 0.08);
  FX.sparkBurst(pos, 0xffc81e, 26, 14, 0.07);
  FX.debris(pos, _v2.set(0, 0.3, 1).normalize(), 18, [0xc8d8e0, 0x8ef7ff, 0x2b3336], 14);
  FX.puff(pos, 0xe8f6ff, 12, 0.9, 4, 1.1);
  FX.dust(0, -HALF + 1.2, 22, 3.2);
  FX.ring(0, 0.12, -HALF + 0.8, 0xff8a1f, 6.2, 0.45);
  FX.shake(0.75);
  Sound.explosion(1.2);
  Sound.clang();
}

export function updateExit(world, dt, time) {
  const d = world.exitDoor;
  if (!d) return;
  if (d.breached) {
    // Permanently blown open inward into the lab room at smashed angles
    d.left.rotation.y = damp(d.left.rotation.y, -1.78, 12, dt);
    d.right.rotation.y = damp(d.right.rotation.y, 1.86, 12, dt);
    d.left.rotation.z = damp(d.left.rotation.z, -0.07, 10, dt);
    d.right.rotation.z = damp(d.right.rotation.z, 0.08, 10, dt);
  } else if (d.shaking > 0) {
    const jit = Math.sin(time * 65) * 0.065;
    d.left.rotation.y = jit;
    d.right.rotation.y = -jit;
  } else {
    // Smooth cleanroom double-door swing wide open outward into the airlock corridor
    const target = world.exitOpen ? 1.68 : 0;
    d.left.rotation.y = damp(d.left.rotation.y, target, 4.5, dt);
    d.right.rotation.y = damp(d.right.rotation.y, -target, 4.5, dt);
  }
  const amber = d.shaking > 0 || Game.phase === 'pre_breach';
  if (amber) d.light.material.color.setRGB(3.2, 1.7 + Math.sin(time * 16) * 0.8, 0.15);
  else d.light.material.color.setRGB(world.exitOpen ? 0.2 : 3, world.exitOpen ? 3 : 0.3, world.exitOpen ? 1 : 0.3);
  d.glow.material.opacity = world.exitOpen ? 0.16 + Math.sin(time * 4) * 0.05 : amber ? 0.08 + Math.sin(time * 6) * 0.04 : 0;
  d.sign.material.color.setRGB(
    world.exitOpen ? 0.4 + Math.sin(time * 8) * 0.3 + 0.6 : 0.3,
    world.exitOpen ? 3 : 0.6,
    world.exitOpen ? 1.2 : 0.3,
  );
}
