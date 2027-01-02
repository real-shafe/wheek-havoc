// Builds the robots. Each function fills in enemy.rig, enemy.parts and the pieces that fly off.
import * as THREE from 'three';
import { pick, TAU } from '../math.js';
import { V3 } from '../vectors.js';
import { FACE, faceTex, coatBump, hazmatBump } from '../render/textures.js';
import { gaugeTex, nameTagTex, jrTagTex, bio4TagTex } from '../render/labels.js';
import { toyMat, M, glowMat } from '../render/materials.js';
import { geo, roundedHead, roundedPart, addMesh } from '../render/meshes.js';

const coatHem = new THREE.CylinderGeometry(0.405, 0.525, 0.52, 20);
const nameTag = new THREE.MeshBasicMaterial({ map: nameTagTex });

export function buildTech(enemy, scale = 1, intern = false) {
  const v = enemy.variant || 0;
  const coatHex = !intern && v === 3 ? 0xe4f1ee : 0xebe9df;
  const coat = enemy.mat(toyMat(coatHex, { roughness: 0.3, clearcoat: 0.84, bumpMap: coatBump, bumpScale: 0.018 }));
  const metal = enemy.mat(M.steel),
    dark = enemy.mat(M.dark);
  const accentHex = intern ? 0x218eee : v === 1 ? 0x1bb8cc : v === 2 ? 0x7c3aed : v === 3 ? 0x10b981 : v === 4 ? 0xf59e0b : 0xe32343;
  const accent = enemy.mat(toyMat(accentHex, { roughness: 0.22, clearcoat: 0.95 }));
  const visor = enemy.mat(toyMat(0x071222, { roughness: 0.12, clearcoat: 1.0, bumpMap: null }));
  enemy.faceMat = new THREE.MeshBasicMaterial({ map: faceTex[intern ? FACE.nervous : FACE.calm], toneMapped: false, color: 0xdddddd });
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  enemy.group.add(root);
  enemy.rig = root;
  root.name = 'root';
  const hips = new THREE.Group();
  hips.position.y = 0.78;
  root.add(hips);
  hips.name = 'hips';
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.2, 0.78, 0);
    root.add(leg);
    leg.name = 'leg' + s;
    addMesh(leg, geo.cyl, dark, 0.1, 0.7, 0.1, 0, -0.38, 0);
    addMesh(leg, roundedPart, dark, 0.286, 0.194, 0.428, 0, -0.69, 0.048);
    addMesh(leg, geo.cyl, metal, 0.122, 0.069, 0.122, 0, -0.493, 0);
    addMesh(leg, roundedPart, metal, 0.21, 0.04, 0.032, 0, -0.691, 0.26);
    legs.push(leg);
  }
  const body = new THREE.Group();
  hips.add(body);
  body.name = 'body';
  addMesh(body, roundedHead, coat, 0.87, 1.02, 0.7, 0, 0.423, 0);
  addMesh(body, coatHem, coat, 1, 1, 0.88, 0, -0.044, 0);
  addMesh(body, geo.cyl, dark, 0.528, 0.057, 0.463, 0, -0.295, 0);
  addMesh(body, geo.cyl, metal, 0.219, 0.1, 0.219, 0, 0.94, 0);
  addMesh(body, roundedPart, dark, 0.32, 0.31, 0.042, 0, 0.742, 0.343);
  for (const s of [-1, 1]) {
    addMesh(body, roundedPart, coat, 0.145, 0.382, 0.062, s * 0.13, 0.698, 0.356).rotation.z = -s * 0.43;
  }
  if (!intern && v === 2) {
    // Senior Researcher bowtie
    for (const s of [-1, 1]) addMesh(body, geo.cone, accent, 0.08, 0.16, 0.05, s * 0.09, 0.75, 0.39).rotation.z = (s * Math.PI) / 2;
    addMesh(body, geo.sph, accent, 0.045, 0.045, 0.045, 0, 0.75, 0.4);
  } else if (intern || v !== 4) {
    addMesh(body, roundedPart, accent, 0.104, 0.388, 0.047, 0, 0.516, 0.39);
    addMesh(body, roundedPart, accent, 0.123, 0.123, 0.049, 0, 0.746, 0.395).rotation.z = Math.PI / 4;
  }
  for (let j = 0; j < 3; j++) addMesh(body, geo.sphLo, dark, 0.023, 0.023, 0.014, -0.066, 0.203 - j * 0.112, 0.364 + j * 0.017);
  if (intern) {
    addMesh(body, geo.plane, nameTag, 0.26, 0.104, 1, -0.214, 0.46, 0.373);
  } else if (v !== 4) {
    for (let i = 0; i < 3; i++) addMesh(body, geo.cyl8, i === 2 ? accent : dark, 0.018, 0.167, 0.018, 0.19 + i * 0.042, 0.515, 0.36);
    addMesh(body, roundedPart, coat, 0.216, 0.201, 0.048, 0.235, 0.399, 0.374);
    addMesh(body, geo.box, metal, 0.186, 0.018, 0.052, 0.235, 0.477, 0.376);
  }
  // Variant body details
  if (!intern && v === 1) {
    // Vivarium Vet-Tech stethoscope around collar
    const stethCurve = new THREE.CatmullRomCurve3(
      [
        [-0.22, 0.88, 0.18],
        [-0.26, 0.65, 0.38],
        [0, 0.46, 0.4],
        [0.26, 0.65, 0.38],
        [0.22, 0.88, 0.18],
      ].map((a) => V3(...a)),
    );
    body.add(new THREE.Mesh(new THREE.TubeGeometry(stethCurve, 12, 0.026, 7, false), dark));
    addMesh(body, geo.cyl, enemy.mat(M.chrome), 0.085, 0.03, 0.085, 0, 0.44, 0.4).rotation.x = Math.PI / 2;
  } else if (!intern && v === 3) {
    // Orderly twin specimen canisters on back
    for (const s of [-1, 1]) {
      addMesh(body, geo.cyl, M.glass, 0.1, 0.5, 0.1, s * 0.2, 0.5, -0.4, false);
      addMesh(body, geo.cyl, glowMat(0x38ffd2, 1.4), 0.074, 0.34, 0.074, s * 0.2, 0.46, -0.4, false);
      addMesh(body, geo.cyl, metal, 0.106, 0.06, 0.106, s * 0.2, 0.76, -0.4);
    }
  } else if (!intern && v === 4) {
    // Redesigned Glossy Sculpted Rubber Lab Apron: contoured chest bib + flared wrap-around skirt + neck halter + waist tie + pocket
    const apronMat = enemy.mat(toyMat(0x1e5c70, { roughness: 0.18, clearcoat: 0.96, bumpMap: hazmatBump, bumpScale: 0.014 }));
    const apronTrim = enemy.mat(toyMat(0x133c4a, { roughness: 0.24, clearcoat: 0.92 }));
    // Contoured rounded chest bib flush against coat front
    addMesh(body, roundedHead, apronMat, 0.54, 0.44, 0.1, 0, 0.58, 0.34);
    // Curved wrap-around lower rubber apron skirt following the coat hem contour
    const skirtGeo = new THREE.CylinderGeometry(0.455, 0.56, 0.68, 22, 1, true, -Math.PI * 0.44, Math.PI * 0.88);
    const skirtMat = enemy.mat(apronMat);
    skirtMat.side = THREE.DoubleSide;
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.set(0, 0.08, 0.03);
    skirt.scale.set(1, 1, 0.88);
    skirt.castShadow = true;
    body.add(skirt);
    // Neck halter strap looping cleanly over shoulders
    const neckStrap = new THREE.CatmullRomCurve3(
      [
        [-0.22, 0.76, 0.34],
        [-0.24, 0.94, 0.08],
        [0, 0.97, -0.26],
        [0.24, 0.94, 0.08],
        [0.22, 0.76, 0.34],
      ].map((a) => V3(...a)),
    );
    body.add(new THREE.Mesh(new THREE.TubeGeometry(neckStrap, 16, 0.028, 7, false), apronTrim));
    // Waist tie belt hugging torso cleanly
    const waistBelt = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.032, 8, 28), apronTrim);
    waistBelt.rotation.x = Math.PI / 2;
    waistBelt.scale.set(1.06, 0.88, 1);
    waistBelt.position.set(0, 0.38, 0.01);
    body.add(waistBelt);
    // Front apron pocket + two colorful rubber-capped specimen tubes
    addMesh(body, roundedPart, apronTrim, 0.34, 0.22, 0.07, 0, 0.16, 0.425);
    addMesh(body, geo.cyl, glowMat(0x5ee0ff, 1.3), 0.034, 0.16, 0.034, -0.07, 0.28, 0.43, false);
    addMesh(body, geo.cyl, accent, 0.034, 0.16, 0.034, 0.07, 0.28, 0.43, false);
  }
  const gloveMat = !intern && v === 4 ? enemy.mat(toyMat(0x164657, { roughness: 0.18, clearcoat: 0.96 })) : dark;
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.526, 0.78, 0);
    body.add(arm);
    arm.name = 'arm' + s;
    addMesh(arm, geo.sph, coat, 0.146, 0.15, 0.16, 0, -0.013, 0);
    addMesh(arm, geo.cyl, coat, 0.122, 0.54, 0.122, 0, -0.278, 0);
    addMesh(arm, geo.cyl, gloveMat, 0.138, 0.16, 0.138, 0, -0.49, 0);
    addMesh(arm, geo.cyl, dark, 0.128, 0.05, 0.128, 0, -0.294, 0);
    addMesh(arm, roundedPart, gloveMat, 0.23, 0.185, 0.242, 0, -0.648, 0.02);
    for (let i = -1; i <= 1; i++)
      addMesh(arm, roundedPart, !intern && v === 4 ? gloveMat : metal, 0.06, 0.135, 0.066, i * 0.069, -0.664, 0.142);
    arms.push(arm);
  }
  // Held accessory by variant
  const clip = new THREE.Group();
  clip.name = 'clip';
  clip.position.set(0, -0.62, 0.12);
  clip.rotation.x = -0.3;
  arms[1].add(clip);
  if (!intern && v === 1) {
    // Vivarium Vet-Tech steel medicine tray w/ amber Rx bottle
    addMesh(clip, roundedPart, enemy.mat(M.chrome), 0.36, 0.04, 0.3, 0, -0.02, 0.12);
    addMesh(
      clip,
      geo.cyl,
      toyMat(0xc25b12, { transparent: true, opacity: 0.85, roughness: 0.14, clearcoat: 1 }),
      0.06,
      0.18,
      0.06,
      -0.06,
      0.09,
      0.12,
      false,
    );
    addMesh(clip, geo.cyl, M.white, 0.065, 0.04, 0.065, -0.06, 0.2, 0.12, false);
  } else if (!intern && v === 2) {
    // Senior Researcher glowing Erlenmeyer flask
    addMesh(clip, geo.cone, M.glass, 0.15, 0.32, 0.15, 0, 0.06, 0.08, false);
    addMesh(clip, geo.cone, glowMat(0x8dff4a, 1.5), 0.115, 0.19, 0.115, 0, 0.01, 0.08, false);
  } else if (!intern && v === 3) {
    // Orderly Animal-Handling Catch-Pole w/ glowing snare loop
    clip.rotation.x = 1.12;
    addMesh(clip, geo.cyl, enemy.mat(M.chrome), 0.032, 1.55, 0.032, 0, 0.56, 0);
    const snare = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 8, 24), glowMat(0x40f2ff, 1.8));
    snare.position.set(0, 1.46, 0);
    clip.add(snare);
  } else if (!intern && v === 4) {
    // Rubber-Apron Collector specimen capture net
    clip.rotation.x = 1.08;
    addMesh(clip, geo.cyl, metal, 0.03, 1.25, 0.03, 0, 0.44, 0);
    addMesh(clip, new THREE.TorusGeometry(0.27, 0.024, 8, 24), enemy.mat(M.chrome), 1, 1, 1, 0, 1.28, 0).rotation.x = Math.PI / 2;
    const netCone = new THREE.Mesh(
      geo.cone,
      new THREE.MeshStandardMaterial({ color: 0xe6f6fa, transparent: true, opacity: 0.42, wireframe: true }),
    );
    netCone.scale.set(0.27, 0.44, 0.27);
    netCone.position.set(0, 1.06, 0);
    netCone.rotation.x = Math.PI;
    clip.add(netCone);
  } else {
    // Classic Einstein Clipboard
    addMesh(clip, roundedPart, enemy.mat(M.wood), 0.045, 0.48, 0.36, 0, 0, 0);
    addMesh(clip, geo.box, M.white, 0.048, 0.4, 0.3, 0.004, -0.02, 0, false);
  }
  // head
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0);
  body.add(head);
  head.name = 'head';
  addMesh(head, geo.cyl, metal, 0.08, 0.2, 0.08, 0, 0.02, 0);
  addMesh(head, roundedHead, metal, 0.812, 0.607, 0.627, 0, 0.351, 0);
  addMesh(head, roundedHead, visor, 0.731, 0.519, 0.173, 0, 0.346, 0.262);
  addMesh(head, geo.plane, enemy.faceMat, 0.597, 0.454, 1, 0, 0.346, 0.351, false);
  for (const s of [-1, 1]) {
    addMesh(head, geo.cyl, dark, 0.147, 0.1, 0.147, s * 0.413, 0.33, 0).rotation.z = Math.PI / 2;
    addMesh(head, geo.cyl, accent, 0.101, 0.113, 0.101, s * 0.421, 0.33, 0).rotation.z = Math.PI / 2;
  }
  const antBall = new THREE.Mesh(geo.sph, glowMat(0xff3030, 2));
  antBall.scale.setScalar(0.06);
  antBall.position.set(0.12, 0.86, 0);
  head.add(antBall);
  addMesh(head, geo.cyl, metal, 0.015, 0.3, 0.015, 0.12, 0.7, 0, false);
  if (intern) {
    // Propeller Cap Mini Tech
    const capCol = pick([0xe63946, 0xffb703, 0x2a9d8f]);
    const capMat = enemy.mat(toyMat(capCol, { roughness: 0.24, clearcoat: 0.92 }));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, TAU, 0, Math.PI / 2), capMat);
    cap.position.y = 0.605;
    cap.scale.set(1.28, 1, 1.06);
    addMesh(head, geo.cyl, capMat, 0.387, 0.04, 0.396, 0, 0.63, 0.098);
    cap.castShadow = true;
    head.add(cap);
    const prop = new THREE.Group();
    prop.position.y = 0.93;
    head.add(prop);
    prop.name = 'prop';
    addMesh(prop, geo.cyl, metal, 0.015, 0.12, 0.015, 0, -0.04, 0, false);
    addMesh(prop, roundedPart, enemy.mat(toyMat(0xffd23f, { roughness: 0.22, clearcoat: 0.95 })), 0.5, 0.025, 0.08, 0, 0.02, 0, false);
    enemy.parts.prop = prop;
  } else if (v === 1) {
    // Vivarium Vet-Tech mirror headlamp
    addMesh(head, new THREE.TorusGeometry(0.42, 0.028, 8, 28), dark, 1, 1, 1, 0, 0.64, 0).rotation.x = Math.PI / 2;
    addMesh(head, geo.cyl, enemy.mat(M.chrome), 0.18, 0.04, 0.18, 0, 0.66, 0.34).rotation.x = Math.PI / 2;
    addMesh(head, geo.cyl, dark, 0.045, 0.048, 0.045, 0, 0.66, 0.36).rotation.x = Math.PI / 2;
  } else if (v === 2) {
    // Senior Researcher wire-rim spectacles
    const brass = enemy.mat(M.brass);
    for (const s of [-1, 1]) addMesh(head, new THREE.TorusGeometry(0.145, 0.018, 8, 22), brass, 1, 1, 1, s * 0.175, 0.37, 0.38);
    addMesh(head, geo.box, brass, 0.08, 0.02, 0.02, 0, 0.37, 0.38, false);
  } else if (v === 3) {
    // Orderly flipped-down clear safety face shield
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.48, 18, 1, true, -Math.PI * 0.35, Math.PI * 0.7), M.glass);
    shield.position.set(0, 0.36, 0.08);
    head.add(shield);
    addMesh(head, roundedPart, accent, 0.78, 0.09, 0.16, 0, 0.63, 0.32);
  } else if (v === 4) {
    // Rubber-Apron Collector rounded amber safety goggles on forehead
    for (const s of [-1, 1]) {
      addMesh(head, geo.cyl, accent, 0.12, 0.075, 0.12, s * 0.155, 0.66, 0.25).rotation.x = 1.15;
      addMesh(head, geo.cyl, M.glass, 0.092, 0.08, 0.092, s * 0.155, 0.665, 0.26, false).rotation.x = 1.15;
    }
    addMesh(head, roundedPart, dark, 0.84, 0.06, 0.58, 0, 0.62, 0, false);
  } else {
    // Beloved Einstein Clipboard Bot hair puffs + copper goggles (glossy toy finish!)
    const hair = enemy.mat(toyMat(0xf5f5f5, { roughness: 0.34, clearcoat: 0.8 }));
    [
      [-0.36, 0.5, -0.05, 0.16],
      [0.36, 0.5, -0.05, 0.16],
      [-0.3, 0.66, -0.15, 0.14],
      [0.3, 0.66, -0.15, 0.14],
      [0, 0.66, -0.25, 0.15],
      [-0.4, 0.33, -0.12, 0.12],
      [0.4, 0.33, -0.12, 0.12],
    ].forEach(([x, y, z, r]) => addMesh(head, geo.sphLo, hair, r * 1.14, r * 1.29, r, x * 1.19, y, z));
    const brass = enemy.mat(M.copper);
    for (const s of [-1, 1]) {
      addMesh(head, geo.cyl, brass, 0.11, 0.08, 0.11, s * 0.136, 0.675, 0.23).rotation.x = 1.1;
      addMesh(head, geo.cyl, visor, 0.083, 0.083, 0.083, s * 0.136, 0.68, 0.24).rotation.x = 1.1;
    }
    addMesh(head, geo.box, dark, 0.64, 0.05, 0.5, 0, 0.6, 0.0, false);
  }
  enemy.parts = { ...enemy.parts, root, hips, body, head, legs, arms, antBall, clip };
  enemy.gibs = [head, arms[0], arms[1], body];
}

export function buildIntern(enemy) {
  const v = enemy.variant || 0;
  if (v === 0) return buildTech(enemy, 0.58, true);
  const white = enemy.mat(M.white),
    steel = enemy.mat(M.steel),
    chrome = enemy.mat(M.chrome),
    dark = enemy.mat(M.dark),
    black = enemy.mat(M.black);
  enemy.faceMat = new THREE.MeshBasicMaterial({ map: faceTex[FACE.nervous], toneMapped: false, color: 0xdddddd });
  const root = new THREE.Group();
  root.scale.setScalar(0.84);
  enemy.group.add(root);
  enemy.rig = root;
  if (v === 1) {
    // Wheeled Sample Runner: monowheel bot with JR-02 badge & stainless 3-vial tray
    const hips = new THREE.Group();
    hips.position.y = 0.44;
    root.add(hips);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 12, 26), black);
    wheel.rotation.y = Math.PI / 2;
    wheel.castShadow = true;
    hips.add(wheel);
    addMesh(hips, geo.cyl, chrome, 0.23, 0.18, 0.23, 0, 0, 0).rotation.z = Math.PI / 2;
    const body = new THREE.Group();
    body.position.y = 0.16;
    hips.add(body);
    addMesh(body, roundedHead, white, 0.56, 0.72, 0.44, 0, 0.46, 0);
    addMesh(body, geo.plane, new THREE.MeshBasicMaterial({ map: jrTagTex }), 0.34, 0.14, 1, 0, 0.44, 0.23, false);
    const head = new THREE.Group();
    head.position.set(0, 1.0, 0.04);
    body.add(head);
    addMesh(head, roundedHead, steel, 0.58, 0.42, 0.46, 0, 0, 0);
    addMesh(head, geo.plane, enemy.faceMat, 0.44, 0.3, 1, 0, 0, 0.24, false);
    const antBall = new THREE.Mesh(geo.sph, glowMat(0x40edff, 1.8));
    antBall.scale.setScalar(0.11);
    antBall.position.set(0, 0.3, 0);
    head.add(antBall);
    // Sample vial rack tray out front
    const tray = new THREE.Group();
    tray.position.set(0, 0.52, 0.5);
    body.add(tray);
    addMesh(tray, roundedPart, steel, 0.58, 0.06, 0.34, 0, 0, 0);
    for (let i = -1; i <= 1; i++) {
      addMesh(tray, geo.cyl, M.glass, 0.055, 0.26, 0.055, i * 0.16, 0.15, 0, false);
      addMesh(tray, geo.cyl, glowMat(i === 0 ? 0x5ee0ff : 0x8dff4a, 1.6), 0.042, 0.17, 0.042, i * 0.16, 0.12, 0, false);
    }
    for (const s of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3(
        [
          [s * 0.28, 0.62, 0],
          [s * 0.36, 0.52, 0.26],
          [s * 0.27, 0.52, 0.46],
        ].map((a) => V3(...a)),
      );
      body.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.04, 7, false), dark));
    }
    enemy.parts = { root, hips, body, head, runnerWheel: wheel, tray, antBall };
    enemy.gibs = [head, tray, body];
  } else {
    // Rolling Sample Cart Bot: 3-leg chrome caster tripod, cobalt chassis, face shield & articulated grabber tongs
    const hips = new THREE.Group();
    hips.position.y = 0.2;
    root.add(hips);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      addMesh(hips, roundedPart, chrome, 0.08, 0.08, 0.56, Math.sin(a) * 0.26, 0.04, Math.cos(a) * 0.26).rotation.y = a;
      addMesh(hips, geo.sph, black, 0.095, 0.095, 0.095, Math.sin(a) * 0.5, -0.09, Math.cos(a) * 0.5);
    }
    addMesh(hips, geo.cyl, dark, 0.1, 0.48, 0.1, 0, 0.28, 0);
    const body = new THREE.Group();
    body.position.y = 0.54;
    hips.add(body);
    const blueMat = enemy.mat(toyMat(0x2d7dd2, { roughness: 0.24, clearcoat: 0.94 }));
    addMesh(body, roundedHead, blueMat, 0.68, 0.56, 0.58, 0, 0.28, 0);
    addMesh(body, geo.plane, enemy.faceMat, 0.52, 0.36, 1, 0, 0.3, 0.3, false);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76), M.glass);
    shield.position.set(0, 0.34, 0.06);
    body.add(shield);
    addMesh(body, roundedPart, white, 0.74, 0.08, 0.12, 0, 0.54, 0.32);
    const arms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.4, 0.36, 0.05);
      body.add(arm);
      addMesh(arm, geo.cyl, chrome, 0.032, 0.54, 0.032, s * 0.14, 0.16, 0.18).rotation.set(0.6, 0, -s * 0.45);
      for (const c of [-1, 1]) addMesh(arm, roundedPart, dark, 0.035, 0.16, 0.07, s * 0.27 + c * 0.055, 0.38, 0.37);
      arms.push(arm);
    }
    enemy.parts = { root, hips, body, head: body, arms, cartTop: body };
    enemy.gibs = [arms[0], arms[1], body];
  }
}

export function buildDrone(enemy) {
  // Vespidae Bio-Wasp: glossy ceramic-ivory & dark-slate segmented thorax, glowing magenta optic eye, translucent glass syringe abdomen & buzzing iridescent wings
  const ceramic = enemy.mat(toyMat(0xeef5f4, { roughness: 0.2, clearcoat: 0.96 }));
  const dark = enemy.mat(M.dark),
    chrome = enemy.mat(M.chrome);
  const stripe = enemy.mat(toyMat(0xf5b82e, { roughness: 0.22, clearcoat: 0.95 }));
  const pinkGlow = glowMat(0xff4fa3, 2.0);
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0x8ef7ff,
    roughness: 0.08,
    clearcoat: 1,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  enemy.faceMat = null;
  const root = new THREE.Group();
  enemy.group.add(root);
  enemy.rig = root;
  const body = new THREE.Group();
  root.add(body);
  // Glossy segmented wasp thorax + subtle gold/dark bands
  addMesh(body, geo.sph, ceramic, 0.36, 0.29, 0.48, 0, 0.04, 0.1);
  addMesh(body, new THREE.TorusGeometry(0.31, 0.042, 8, 24), stripe, 1, 1, 1, 0, 0.05, -0.06);
  addMesh(body, new THREE.TorusGeometry(0.28, 0.036, 8, 24), dark, 1, 1, 1, 0, 0.05, -0.18);
  // Head housing + bright magenta cyclops optic eye
  addMesh(body, geo.sph, dark, 0.22, 0.21, 0.18, 0, 0.04, 0.52);
  enemy.syrLiquid = new THREE.Mesh(geo.sph, pinkGlow);
  enemy.syrLiquid.scale.set(0.13, 0.13, 0.08);
  enemy.syrLiquid.position.set(0, 0.04, 0.65);
  body.add(enemy.syrLiquid);
  // Tiny glossy antenna feelers + tucked legs
  for (const s of [-1, 1]) {
    addMesh(body, geo.cyl, dark, 0.016, 0.22, 0.016, s * 0.1, 0.22, 0.62, false).rotation.set(0.4, 0, -s * 0.35);
    addMesh(body, geo.cyl, dark, 0.022, 0.26, 0.022, s * 0.2, -0.22, 0.12, false).rotation.set(0.3, 0, s * 0.25);
  }
  // Curved glass serum abdomen + hypodermic stinger tail
  const tail = new THREE.Group();
  tail.position.set(0, -0.04, -0.34);
  tail.rotation.x = -0.52;
  body.add(tail);
  addMesh(tail, geo.cyl, M.glass, 0.18, 0.62, 0.18, 0, -0.18, -0.18, false).rotation.x = Math.PI / 2;
  addMesh(tail, geo.cyl, pinkGlow, 0.13, 0.46, 0.13, 0, -0.18, -0.18, false).rotation.x = Math.PI / 2;
  addMesh(tail, geo.cyl, dark, 0.185, 0.06, 0.185, 0, -0.18, 0.12).rotation.x = Math.PI / 2;
  addMesh(tail, geo.cone, chrome, 0.052, 0.48, 0.052, 0, -0.18, -0.7).rotation.x = -Math.PI / 2;
  // Translucent iridescent buzzing wings
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.26, 0.22, 0.06);
    body.add(w);
    const blade = new THREE.Mesh(new THREE.CircleGeometry(0.54, 18), wingMat);
    blade.scale.set(1.25, 0.44, 1);
    blade.position.set(s * 0.56, 0, 0);
    blade.rotation.x = Math.PI / 2;
    w.add(blade);
    const wing2 = new THREE.Mesh(new THREE.CircleGeometry(0.36, 14), wingMat);
    wing2.scale.set(1.1, 0.36, 1);
    wing2.position.set(s * 0.38, -0.02, -0.2);
    wing2.rotation.x = Math.PI / 2;
    w.add(wing2);
    wings.push({ w, s });
  }
  enemy.parts = { root, body, tail, wings, rotors: [], syr: tail, head: body };
  enemy.gibs = [tail, body];
}

export function buildBrute(enemy) {
  // Refined Puffy Hazmat Bot: glossy quilted yellow vinyl suit, ribbed joints, breathing hoses, recessed visor & BSL-4 placard
  const suit = enemy.mat(toyMat(0xf7c21b, { roughness: 0.24, clearcoat: 0.94, bumpMap: hazmatBump, bumpScale: 0.026 }));
  const seam = enemy.mat(toyMat(0xd99f0b, { roughness: 0.28, clearcoat: 0.88 }));
  const black = enemy.mat(toyMat(0x1b1e21, { roughness: 0.26, clearcoat: 0.92 }));
  const chrome = enemy.mat(M.chrome);
  enemy.faceMat = new THREE.MeshBasicMaterial({ map: faceTex[FACE.angry], toneMapped: false, color: 0xdddddd });
  const root = new THREE.Group();
  enemy.group.add(root);
  enemy.rig = root;
  const hips = new THREE.Group();
  hips.position.y = 1.15;
  root.add(hips);
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.44, 1.15, 0);
    root.add(leg);
    addMesh(leg, new THREE.CapsuleGeometry(0.27, 0.56, 8, 16), suit, 1, 1, 1, 0, -0.46, 0);
    addMesh(leg, new THREE.TorusGeometry(0.27, 0.055, 8, 22), seam, 1, 1, 1, 0, -0.48, 0).rotation.x = Math.PI / 2;
    addMesh(leg, roundedPart, black, 0.46, 0.3, 0.66, 0, -1.0, 0.1);
    addMesh(leg, geo.box, suit, 0.48, 0.08, 0.68, 0, -0.84, 0.1);
    legs.push(leg);
  }
  const body = new THREE.Group();
  hips.add(body);
  addMesh(body, geo.sph, suit, 0.96, 1.02, 0.82, 0, 0.78, 0);
  addMesh(body, new THREE.TorusGeometry(0.86, 0.085, 10, 32), black, 1, 1, 1, 0, 0.14, 0).rotation.x = Math.PI / 2;
  addMesh(body, roundedPart, black, 0.09, 1.28, 0.08, 0, 0.82, 0.78);
  const sym = new THREE.Mesh(geo.plane, new THREE.MeshStandardMaterial({ map: bio4TagTex, roughness: 0.35 }));
  sym.scale.set(0.56, 0.28, 1);
  sym.position.set(0.38, 1.06, 0.78);
  sym.rotation.y = 0.28;
  body.add(sym);
  for (const s of [-1, 1]) {
    addMesh(body, geo.cyl, chrome, 0.22, 1.22, 0.22, s * 0.29, 0.94, -0.88);
    addMesh(body, geo.sph, black, 0.22, 0.16, 0.22, s * 0.29, 1.55, -0.88);
    const hose = new THREE.CatmullRomCurve3(
      [
        [s * 0.29, 1.62, -0.88],
        [s * 0.48, 1.88, -0.52],
        [s * 0.32, 1.82, 0.12],
      ].map((a) => V3(...a)),
    );
    body.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 10, 0.058, 7, false), black));
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 1.04, 1.26, 0);
    body.add(arm);
    addMesh(arm, geo.sph, suit, 0.3, 0.28, 0.28, 0, 0, 0);
    addMesh(arm, new THREE.CapsuleGeometry(0.24, 0.56, 8, 16), suit, 1, 1, 1, 0, -0.42, 0);
    addMesh(arm, new THREE.TorusGeometry(0.24, 0.05, 8, 20), black, 1, 1, 1, 0, -0.74, 0).rotation.x = Math.PI / 2;
    addMesh(arm, roundedPart, black, 0.46, 0.46, 0.5, 0, -1.0, 0.06);
    arms.push(arm);
  }
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0.06);
  body.add(head);
  addMesh(head, new THREE.TorusGeometry(0.56, 0.08, 10, 32), black, 1, 1, 1, 0, 0.02, 0).rotation.x = Math.PI / 2;
  addMesh(head, geo.sph, suit, 0.66, 0.64, 0.64, 0, 0.34, 0);
  addMesh(head, new THREE.TorusGeometry(0.42, 0.065, 10, 28), black, 1, 1, 1, 0, 0.34, 0.44);
  addMesh(
    head,
    new THREE.SphereGeometry(0.58, 20, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.44),
    new THREE.MeshPhysicalMaterial({ color: 0x0b1c24, metalness: 0.75, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.55 }),
    1.08,
    1.05,
    1.08,
    0,
    0.34,
    0.04,
    false,
  );
  const face = new THREE.Mesh(geo.plane, enemy.faceMat);
  face.scale.set(0.62, 0.42, 1);
  face.position.set(0, 0.34, 0.54);
  head.add(face);
  enemy.parts = { root, hips, body, head, legs, arms };
  enemy.gibs = [head, arms[0], arms[1]];
}

export function buildBoss(enemy) {
  // Autoclave MK-II Spider: glossy ribbed copper & steel pressure-boiler on 4 hydraulic spider legs
  const copper = enemy.mat(M.copper),
    steel = enemy.mat(M.steel),
    dark = enemy.mat(M.dark),
    red = enemy.mat(M.red);
  enemy.faceMat = new THREE.MeshBasicMaterial({ map: faceTex[FACE.calm], toneMapped: false, color: 0xdddddd });
  const root = new THREE.Group();
  enemy.group.add(root);
  enemy.rig = root;
  const hips = new THREE.Group();
  hips.position.y = 2.55;
  root.add(hips);
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + Math.PI / 4;
    const leg = new THREE.Group();
    leg.position.set(Math.cos(a) * 1.75, 2.55, Math.sin(a) * 1.75);
    leg.rotation.y = -a;
    root.add(leg);
    addMesh(leg, geo.cyl, dark, 0.26, 1.8, 0.26, 0.78, 0.2, 0).rotation.z = -1.1;
    addMesh(leg, geo.cyl, steel, 0.22, 2.65, 0.22, 1.62, -1.05, 0).rotation.z = 0.12;
    addMesh(leg, roundedPart, dark, 0.72, 0.34, 0.72, 1.8, -2.38, 0);
    legs.push(leg);
  }
  const body = new THREE.Group();
  hips.add(body);
  addMesh(body, geo.cyl, copper, 1.85, 3.1, 1.85, 0, 1.55, 0);
  for (const y of [0.28, 1.55, 2.82])
    addMesh(body, new THREE.TorusGeometry(1.9, 0.14, 10, 40), dark, 1, 1, 1, 0, y, 0).rotation.x = Math.PI / 2;
  // Hinged porthole furnace-CRT face
  addMesh(body, new THREE.TorusGeometry(1.08, 0.16, 12, 32), dark, 1, 1, 1, 0, 1.98, 1.8);
  addMesh(body, geo.cyl, glowMat(0xff4d2a, 1.8), 0.98, 0.1, 0.98, 0, 1.98, 1.76, false).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(geo.plane, enemy.faceMat);
  face.scale.set(1.36, 0.96, 1);
  face.position.set(0, 1.98, 1.88);
  body.add(face);
  // Brass pressure gauge (kept as `mono` for boss animation compatibility)
  const mono = new THREE.Mesh(new THREE.CircleGeometry(0.44, 28), new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.3 }));
  mono.position.set(1.15, 0.95, 1.56);
  mono.rotation.y = 0.58;
  body.add(mono);
  // Head dome + steam valve wheel + twin smokestacks
  const head = new THREE.Group();
  head.position.set(0, 3.0, 0);
  body.add(head);
  addMesh(head, new THREE.SphereGeometry(1.85, 28, 14, 0, TAU, 0, Math.PI / 2), steel, 1, 0.72, 1, 0, 0.1, 0);
  for (const s of [-1, 1]) addMesh(head, geo.cyl, dark, 0.28, 1.65, 0.28, s * 1.26, 0.95, -0.78);
  const valve = new THREE.Group();
  valve.position.set(0, 1.5, 0);
  head.add(valve);
  addMesh(valve, geo.cyl, steel, 0.22, 0.72, 0.22, 0, 0, 0);
  const wheel = addMesh(valve, new THREE.TorusGeometry(0.56, 0.09, 10, 26), red, 1, 1, 1, 0, 0.42, 0);
  wheel.rotation.x = Math.PI / 2;
  enemy.ventGlow = new THREE.Mesh(geo.sph, glowMat(0xff6a2a, 3));
  enemy.ventGlow.scale.setScalar(0.32);
  enemy.ventGlow.position.y = 0.56;
  valve.add(enemy.ventGlow);
  // Crusher claw arms
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 2.15, 2.4, 0.25);
    body.add(arm);
    addMesh(arm, geo.sph, dark, 0.48, 0.48, 0.48, 0, 0, 0);
    addMesh(arm, geo.cyl, steel, 0.24, 1.75, 0.24, 0, -0.92, 0);
    addMesh(arm, roundedPart, dark, 0.72, 0.42, 0.72, 0, -1.82, 0);
    for (const c of [-1, 1]) addMesh(arm, roundedPart, copper, 0.18, 0.88, 0.48, c * 0.3, -2.26, 0.1).rotation.z = c * 0.2;
    arms.push(arm);
  }
  enemy.parts = { root, hips, body, head, legs, arms, valve, wheel, mono };
  enemy.gibs = [head, arms[0], arms[1]];
}

const BUILDERS = { tech: buildTech, intern: buildIntern, drone: buildDrone, brute: buildBrute, boss: buildBoss };

export function buildModel(enemy) {
  BUILDERS[enemy.type](enemy);
}
