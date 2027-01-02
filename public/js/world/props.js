// Lab furniture. Each function adds the meshes and the colliders of one prop to the world.
import * as THREE from 'three';
import { rand, pick, lerp, smooth, TAU } from '../math.js';
import { canvasTex, glowTex } from '../render/textures.js';
import { labelTex, bookTex, specimen007CardTex, scaleScreenTex, oscilloTex } from '../render/labels.js';
import { toyMat, M, glowMat } from '../render/materials.js';
import { geo, roundedPart, mesh, addMesh } from '../render/meshes.js';

export function detailLab(g, S, sectorIdx) {
  const trim = glowMat(S.accent, 1.75),
    strip = glowMat(0x9aedff, 1.46);
  const girder = new THREE.MeshStandardMaterial({ color: 0x1d3046, roughness: 0.57, metalness: 0.34 });
  const sign = new THREE.MeshBasicMaterial({
    map: canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#0c1c32';
      c.fillRect(0, 0, w, h);
      c.fillStyle = S.accent;
      c.fillRect(0, 0, 148, h);
      c.textAlign = 'center';
      c.fillStyle = '#fffaf2';
      c.font = '900 101px sans-serif';
      c.fillText('0' + (sectorIdx + 1), 74, 166, 134);
      c.font = 'bold 34px monospace';
      c.fillText('SECTOR', 330, 95);
      c.font = '900 44px sans-serif';
      c.fillText(S.name, 330, 161, 325);
      c.fillStyle = S.accent;
      c.fillRect(176, 198, 307, 5);
    }),
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      dx = Math.cos(a),
      dz = -Math.sin(a);
    const panel = (x, y, z, w, h, d, mat, plane = false) => {
      const o = addMesh(g, plane ? geo.plane : geo.box, mat, w, h, d, x * dx + z * dz, y, x * dz - z * dx, false);
      o.rotation.y = a;
      return o;
    };
    for (const s of [-1, 1]) {
      panel(s * 13, 0.38, 21.66, 18, 0.76, 0.6, girder);
      panel(s * 13, 0.69, 21.29, 17.85, 0.088, 0.08, trim);
      panel(s * 13, 8.31, 21.64, 18, 0.44, 0.52, girder);
      panel(s * 13, 8.31, 21.33, 17.9, 0.14, 0.12, trim);
      for (const x of [4.28, 11.25, 18.4]) {
        panel(s * x, 7.9, 21.53, 0.83, 15.8, 0.85, girder);
        panel(s * x, 4.05, 21.04, 0.23, 5.5, 0.1, trim);
        panel(s * x, 13.1, 21, 0.29, 3.25, 0.12, strip);
      }
      panel(s * 13.4, 15.16, 21.05, 16.9, 0.32, 0.56, girder);
    }
    if (i % 2 === 0) {
      panel(0, 11.69, 20.92, 7.75, 4.1, 0.36, girder);
      panel(0, 11.69, 20.72, 7.2, 3.6, 1, sign, true);
    }
  }
  // Ceiling trusses and inlaid deck markings. Only the lab furniture affects collision.
  for (let x = -18; x <= 18; x += 12) {
    addMesh(g, geo.box, girder, 0.68, 0.62, 44, x, 15.6, 0, false);
    addMesh(g, geo.box, trim, 0.11, 0.04, 42, x, 15.26, 0, false);
  }
  for (const s of [-1, 1]) {
    addMesh(g, geo.box, trim, 0.096, 0.01, 39, s * 5.5, 0.004, 0, false);
    for (let z = -18; z <= 18; z += 3) {
      addMesh(g, geo.box, M.white, 0.13, 0.01, 1.26, s * 5.19, 0.004, z, false);
    }
  }
  if (sectorIdx !== 3) {
    for (const [r, m] of [
      [4.28, trim],
      [4.48, M.white],
    ]) {
      const o = addMesh(g, new THREE.RingGeometry(r, r + 0.08, 80), m, 1, 1, 1, 0, 0.011, 0, false);
      o.rotation.x = -Math.PI / 2;
    }
  }
}

export function bench(world, x, z, S, idx = 0) {
  const g = world.group,
    w = 10,
    d = 4,
    top = 4.6;
  g.add(mesh(roundedPart, M.benchTop, w, 0.45, d, x, top - 0.22, z));
  g.add(mesh(roundedPart, M.steel, w - 0.4, 0.15, d - 0.4, x, top - 0.52, z));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const lx = x + sx * (w / 2 - 0.5),
        lz = z + sz * (d / 2 - 0.5);
      g.add(mesh(roundedPart, M.steel, 0.38, top - 0.45, 0.38, lx, (top - 0.45) / 2, lz));
      world.addBox(lx, lz, 0.28, 0.28, 0, top);
    }
  // crossbar footrest you can hop over (solid collider so you can't walk through it)
  g.add(mesh(roundedPart, M.chrome, w - 1, 0.14, 0.14, x, 0.9, z + d / 2 - 0.5));
  world.addBox(x, z + d / 2 - 0.5, (w - 1) / 2, 0.09, 0.82, 0.98);
  g.add(mesh(geo.box, glowMat(S.accent, 1.55), w + 0.02, 0.097, d + 0.02, x, top - 0.26, z, false));
  world.addBox(x, z, w / 2, d / 2, top - 0.45, top);
  // Curated miniature lab vignette on top of the bench!
  // 1) Spinning benchtop centrifuge on left end
  const cent = new THREE.Group();
  cent.position.set(x - 3.1, top, z - 0.2);
  cent.add(mesh(roundedPart, toyMat(0xeef5f4, { roughness: 0.22, clearcoat: 0.94 }), 2.0, 1.05, 1.85, 0, 0.52, 0));
  cent.add(mesh(geo.cyl, M.glass, 0.72, 0.42, 0.72, 0, 1.24, 0, false));
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.12, 0);
  rotor.add(mesh(geo.cyl, M.dark, 0.58, 0.14, 0.58, 0, 0, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    rotor.add(
      mesh(geo.cyl, glowMat(S.liquids[i % S.liquids.length], 1.7), 0.085, 0.34, 0.085, Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42, false),
    );
  }
  cent.add(rotor);
  world.fans.push(rotor);
  g.add(cent);
  // 2) Magnetic stirrer hotplate + glowing Erlenmeyer flask in center
  g.add(mesh(roundedPart, M.white, 1.65, 0.28, 1.55, x + 0.1, top + 0.14, z + 0.25));
  g.add(mesh(geo.cyl, M.dark, 0.62, 0.06, 0.62, x + 0.1, top + 0.3, z + 0.25));
  g.add(mesh(geo.sph, glowMat(0xff6b2b, 2.0), 0.07, 0.07, 0.07, x - 0.45, top + 0.22, z + 0.92, false));
  const col1 = S.liquids[idx % S.liquids.length];
  g.add(mesh(geo.cone, M.glass, 0.58, 1.5, 0.58, x + 0.1, top + 1.05, z + 0.25, false));
  const liq1 = new THREE.Mesh(geo.cone, glowMat(col1, 1.6));
  liq1.scale.set(0.46, 0.85, 0.46);
  liq1.position.set(x + 0.1, top + 0.72, z + 0.25);
  g.add(liq1);
  world.liquidMeshes.push(liq1);
  // 3) 6-tube glowing test-tube rack on right side
  const rack = new THREE.Group();
  rack.position.set(x + 3.0, top, z + 0.15);
  rack.add(mesh(roundedPart, M.dark, 2.35, 0.14, 0.72, 0, 0.07, 0));
  rack.add(mesh(roundedPart, M.steel, 2.35, 0.1, 0.72, 0, 0.68, 0));
  for (const sx of [-1.06, 1.06]) rack.add(mesh(geo.cyl, M.chrome, 0.06, 0.65, 0.06, sx, 0.38, 0));
  for (let i = 0; i < 6; i++) {
    const tx = -0.82 + i * 0.33;
    rack.add(mesh(geo.cyl, M.glass, 0.09, 1.15, 0.09, tx, 0.68, 0, false));
    const tl = new THREE.Mesh(geo.cyl, glowMat(S.liquids[i % S.liquids.length], 1.5));
    tl.scale.set(0.068, 0.68, 0.068);
    tl.position.set(tx, 0.46, 0);
    rack.add(tl);
    world.liquidMeshes.push(tl);
  }
  g.add(rack);
  // 4) Articulated brass & cream benchtop magnifier lamp on back corner
  const lamp = new THREE.Group();
  lamp.position.set(x + 3.9, top, z - 1.15);
  lamp.add(mesh(geo.cyl, M.dark, 0.42, 0.16, 0.42, 0, 0.08, 0));
  const arm1 = mesh(geo.cyl, M.brass, 0.07, 1.65, 0.07, 0, 0.9, 0);
  arm1.rotation.z = 0.25;
  lamp.add(arm1);
  const arm2 = mesh(geo.cyl, M.brass, 0.06, 1.25, 0.06, -0.58, 1.78, 0.35);
  arm2.rotation.set(0.35, 0, 1.15);
  lamp.add(arm2);
  lamp.add(mesh(geo.cone, toyMat(0xf4efe4, { roughness: 0.22, clearcoat: 0.95 }), 0.46, 0.44, 0.46, -1.05, 1.75, 0.62));
  lamp.add(mesh(geo.sph, glowMat(0xfff1c4, 2.0), 0.2, 0.12, 0.2, -1.05, 1.54, 0.62, false));
  g.add(lamp);
  world.addBox(x, z, w / 2, d / 2, top, top + 2.2);
}

export function trolley(world, x, z, S) {
  // Rolling 2-tier stainless instrument cart stocked with amber reagent bottles, ceramic culture tray & red sharps bin
  const g = world.group,
    grp = new THREE.Group();
  const w = 3.2,
    d = 2.0;
  for (const y of [0.55, 1.95]) grp.add(mesh(roundedPart, M.steel, w, 0.14, d, 0, y, 0));
  for (const sx of [-w / 2 + 0.18, w / 2 - 0.18])
    for (const sz of [-d / 2 + 0.18, d / 2 - 0.18]) {
      grp.add(mesh(geo.cyl, M.chrome, 0.065, 2.2, 0.065, sx, 1.24, sz));
      grp.add(mesh(geo.sph, M.black, 0.15, 0.15, 0.15, sx, 0.15, sz));
    }
  const pushBar = mesh(geo.cyl, M.chrome, 0.065, d - 0.2, 0.065, w / 2 - 0.18, 2.38, 0);
  pushBar.rotation.x = Math.PI / 2;
  grp.add(pushBar);
  // Amber reagent bottles on top shelf
  const amb = new THREE.MeshPhysicalMaterial({ color: 0xc25b12, transparent: true, opacity: 0.82, roughness: 0.12, clearcoat: 1 });
  for (let i = 0; i < 3; i++) {
    grp.add(mesh(geo.cyl, amb, 0.22, 0.62, 0.22, -0.95 + i * 0.54, 2.33, -0.35, false));
    grp.add(mesh(geo.cyl, M.white, 0.24, 0.12, 0.24, -0.95 + i * 0.54, 2.68, -0.35));
  }
  // Red bio-sharps disposal container + ceramic vial tray
  grp.add(mesh(roundedPart, M.red, 0.72, 0.78, 0.62, 0.85, 2.4, -0.25));
  grp.add(mesh(roundedPart, M.white, 0.76, 0.12, 0.66, 0.85, 2.82, -0.25));
  grp.add(mesh(roundedPart, M.white, 0.95, 0.26, 0.56, 0.0, 2.15, 0.42));
  grp.add(mesh(geo.cyl, glowMat(pick(S.liquids), 1.5), 0.12, 0.42, 0.12, -0.2, 2.35, 0.42, false));
  grp.add(mesh(geo.cyl, glowMat(pick(S.liquids), 1.5), 0.12, 0.36, 0.12, 0.18, 2.32, 0.42, false));
  grp.position.set(x, 0, z);
  grp.rotation.y = rand(-0.35, 0.35);
  g.add(grp);
  world.addBox(x, z, w / 2, d / 2, 0, 2.12);
}

export function fumeHood(world, x, z, rot, S) {
  // Wall-mounted glossy Biosafety Fume Hood with illuminated interior, glass sash & ceiling exhaust duct
  const g = world.group,
    grp = new THREE.Group();
  const housing = toyMat(0xedf4f6, { roughness: 0.24, clearcoat: 0.9 });
  grp.add(mesh(roundedPart, housing, 5.4, 2.6, 2.6, 0, 1.3, 0));
  grp.add(mesh(roundedPart, M.benchTop, 5.5, 0.22, 2.75, 0, 2.68, 0.05));
  grp.add(mesh(roundedPart, housing, 5.4, 4.1, 0.35, 0, 4.8, -1.15));
  for (const s of [-1, 1]) grp.add(mesh(roundedPart, housing, 0.35, 4.1, 2.6, s * 2.52, 4.8, 0));
  grp.add(mesh(roundedPart, housing, 5.4, 0.9, 2.6, 0, 7.25, 0));
  grp.add(mesh(geo.box, glowMat(0xc8f6ff, 1.75), 4.5, 0.12, 0.45, 0, 6.76, 0.1, false));
  // Clear angled glass sash shield + chrome handle
  const sash = mesh(geo.box, M.glass, 4.65, 2.5, 0.08, 0, 5.45, 1.12, false);
  sash.rotation.x = -0.06;
  grp.add(sash);
  grp.add(mesh(roundedPart, M.chrome, 4.65, 0.12, 0.16, 0, 4.22, 1.2));
  // Glowing flasks & reagent bottles inside the fume hood
  for (let i = -1; i <= 1; i++) {
    grp.add(mesh(geo.cone, M.glass, 0.45, 1.2, 0.45, i * 1.25, 3.38, -0.1, false));
    const liq = new THREE.Mesh(geo.cone, glowMat(S.liquids[(i + 2) % S.liquids.length], 1.6));
    liq.scale.set(0.35, 0.65, 0.35);
    liq.position.set(i * 1.25, 3.12, -0.1);
    grp.add(liq);
    world.liquidMeshes.push(liq);
  }
  // Exhaust duct up to ceiling
  grp.add(mesh(geo.cyl, M.steel, 0.68, 8.2, 0.68, 0, 11.7, -0.2, false));
  grp.position.set(x, 0, z);
  grp.rotation.y = rot;
  g.add(grp);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  world.addBox(x, z, sw ? 1.45 : 2.75, sw ? 2.75 : 1.45, 0, 7.7);
}

export function labFridge(world, x, z, rot, S) {
  // Glass-Door Sample Mini-Fridge / Cryo Storage Cabinet with chilled glowing vials inside
  const g = world.group,
    grp = new THREE.Group();
  const cab = toyMat(0xeaf5f7, { roughness: 0.22, clearcoat: 0.94 });
  grp.add(mesh(roundedPart, cab, 2.8, 5.8, 2.2, 0, 2.9, 0));
  grp.add(mesh(geo.box, M.dark, 2.2, 4.1, 0.16, 0, 3.1, 1.06, false));
  grp.add(mesh(geo.box, glowMat(0x88f0ff, 0.85), 2.0, 3.9, 0.06, 0, 3.1, 1.12, false));
  for (let s = 0; s < 3; s++) {
    const sy = 1.85 + s * 1.2;
    grp.add(mesh(geo.box, M.chrome, 1.98, 0.07, 0.12, 0, sy, 1.16, false));
    for (let k = -2; k <= 2; k++)
      grp.add(mesh(geo.cyl, glowMat(S.liquids[(k + s + 6) % S.liquids.length], 1.35), 0.11, 0.48, 0.11, k * 0.34, sy + 0.28, 1.15, false));
  }
  grp.add(mesh(geo.box, M.glass, 2.15, 4.05, 0.08, 0, 3.1, 1.2, false));
  grp.add(mesh(roundedPart, M.chrome, 0.1, 1.5, 0.18, 1.18, 3.2, 1.26));
  grp.add(mesh(geo.box, glowMat(0x38ffc4, 1.5), 0.65, 0.24, 0.06, 0, 5.45, 1.12, false));
  grp.position.set(x, 0, z);
  grp.rotation.y = rot;
  g.add(grp);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  world.addBox(x, z, sw ? 1.2 : 1.5, sw ? 1.5 : 1.2, 0, 5.9);
}

export function eyewashStation(world, x, z, rot) {
  // Safety-green emergency eyewash & shower + rounded red foot-pedal biohazard bin
  const g = world.group,
    grp = new THREE.Group();
  const safeGreen = toyMat(0x22b85e, { roughness: 0.22, clearcoat: 0.94 });
  grp.add(mesh(geo.cyl, M.chrome, 0.1, 8.6, 0.1, -0.5, 4.3, -0.4));
  grp.add(mesh(geo.cyl, safeGreen, 0.62, 0.26, 0.62, -0.5, 2.8, 0.15));
  grp.add(mesh(geo.cone, safeGreen, 0.54, 0.46, 0.54, -0.5, 8.3, 0.35));
  grp.add(mesh(geo.torus, M.yellow || toyMat(0xffd23f, { clearcoat: 0.95 }), 0.22, 0.22, 0.22, 0.05, 6.2, 0.2));
  // Red glossy biohazard foot-pedal waste bin beside it
  grp.add(mesh(roundedPart, M.red, 1.25, 1.75, 1.15, 1.1, 0.88, 0.1));
  grp.add(mesh(roundedPart, M.dark, 1.32, 0.18, 1.22, 1.1, 1.82, 0.1));
  grp.add(mesh(roundedPart, M.chrome, 0.45, 0.09, 0.28, 1.1, 0.14, 0.72));
  grp.position.set(x, 0, z);
  grp.rotation.y = rot;
  g.add(grp);
  world.addCirc(x, z, 1.4, 0, 3.0);
}

export function weighCart(world, x, z) {
  // Sector 01 Vivarium Prep Cart with mini digital specimen scale & stainless feed hopper
  const g = world.group,
    grp = new THREE.Group();
  grp.add(mesh(roundedPart, M.steel, 3.0, 0.18, 1.9, 0, 2.0, 0));
  for (const sx of [-1.25, 1.25]) for (const sz of [-0.72, 0.72]) grp.add(mesh(geo.cyl, M.chrome, 0.07, 2.0, 0.07, sx, 1.0, sz));
  grp.add(mesh(roundedPart, toyMat(0xeef5f4, { roughness: 0.22, clearcoat: 0.94 }), 1.25, 0.28, 1.1, -0.55, 2.24, 0));
  grp.add(mesh(geo.cyl, M.chrome, 0.48, 0.08, 0.48, -0.55, 2.42, 0));
  const lcd = new THREE.Mesh(geo.plane, new THREE.MeshBasicMaterial({ map: scaleScreenTex, toneMapped: false }));
  lcd.scale.set(0.68, 0.24, 1);
  lcd.position.set(-0.55, 2.24, 0.58);
  grp.add(lcd);
  grp.add(mesh(geo.cyl, M.chrome, 0.45, 0.92, 0.45, 0.78, 2.55, -0.15));
  grp.add(mesh(geo.cyl, M.hay, 0.4, 0.2, 0.4, 0.78, 3.02, -0.15));
  grp.position.set(x, 0, z);
  grp.rotation.y = -0.35;
  g.add(grp);
  world.addBox(x, z, 1.55, 1.05, 0, 2.5);
}

export function diagnosticBench(world, x, z, rot) {
  // Sector 03 Robotics Diagnostic Console with glowing oscilloscope & articulated test servo arm
  const g = world.group,
    grp = new THREE.Group();
  grp.add(mesh(roundedPart, M.dark, 4.6, 2.4, 2.4, 0, 1.2, 0));
  grp.add(mesh(roundedPart, M.steel, 4.75, 0.22, 2.55, 0, 2.48, 0));
  grp.add(mesh(roundedPart, M.dark, 2.2, 1.55, 0.95, -0.85, 3.35, -0.35));
  const scr = new THREE.Mesh(geo.plane, new THREE.MeshBasicMaterial({ map: oscilloTex, toneMapped: false }));
  scr.scale.set(1.88, 1.12, 1);
  scr.position.set(-0.85, 3.4, 0.15);
  grp.add(scr);
  // Mini articulated robotic test arm
  grp.add(mesh(geo.cyl, M.chrome, 0.36, 0.25, 0.36, 1.15, 2.7, 0.1));
  const sArm1 = mesh(geo.cyl, toyMat(0xff8a1f, { clearcoat: 0.95 }), 0.12, 1.3, 0.12, 1.15, 3.35, 0.1);
  sArm1.rotation.z = 0.28;
  grp.add(sArm1);
  grp.add(mesh(geo.sph, M.dark, 0.18, 0.18, 0.18, 0.95, 3.95, 0.1));
  const sArm2 = mesh(geo.cyl, M.steel, 0.1, 1.1, 0.1, 1.35, 4.25, 0.2);
  sArm2.rotation.z = -1.1;
  grp.add(sArm2);
  grp.position.set(x, 0, z);
  grp.rotation.y = rot;
  g.add(grp);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  world.addBox(x, z, sw ? 1.35 : 2.4, sw ? 2.4 : 1.35, 0, 4.5);
}

export function cableMat(world, x, z, rot) {
  const grp = new THREE.Group();
  grp.add(mesh(roundedPart, M.dark, 4.8, 0.08, 1.1, 0, 0.04, 0, false));
  grp.add(mesh(geo.box, toyMat(0xffc81e, { clearcoat: 0.9 }), 4.6, 0.09, 0.42, 0, 0.045, 0, false));
  grp.position.set(x, 0, z);
  grp.rotation.y = rot;
  world.group.add(grp);
}

export function cage(world, x, z) {
  // Realistic Polycarbonate Lab Rodent Cage (IVC) w/ swung-open stainless wire lid & clean SPECIMEN 007 card
  const g = world.group,
    w = 6.8,
    d = 4.8,
    h = 3.2;
  const tubMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    clearcoat: 1,
    side: THREE.DoubleSide,
  });
  g.add(mesh(roundedPart, toyMat(0xd5e7ee, { roughness: 0.26, clearcoat: 0.9 }), w, 0.36, d, x, 0.18, z));
  [
    [0, h / 2 + 0.18, -d / 2, w, h, 0],
    [0, h / 2 + 0.18, d / 2, w, h, 0],
    [-w / 2, h / 2 + 0.18, 0, d, h, Math.PI / 2],
    [w / 2, h / 2 + 0.18, 0, d, h, Math.PI / 2],
  ].forEach(([px, py, pz, sw, sh, ry]) => {
    const p = new THREE.Mesh(geo.plane, tubMat);
    p.scale.set(sw, sh, 1);
    p.position.set(x + px, py, z + pz);
    p.rotation.y = ry;
    g.add(p);
  });
  for (const sz of [-1, 1]) g.add(mesh(roundedPart, M.steel, w + 0.18, 0.18, 0.18, x, h + 0.22, z + (sz * d) / 2));
  for (const sx of [-1, 1]) g.add(mesh(roundedPart, M.steel, 0.18, 0.18, d + 0.18, x + (sx * w) / 2, h + 0.22, z));
  // Swung-open wire bar lid
  const lid = new THREE.Group();
  lid.position.set(x, h + 0.24, z - d / 2);
  lid.rotation.x = -0.95;
  for (let i = 0; i < 12; i++) {
    const bar = mesh(geo.cyl, M.chrome, 0.04, d, 0.04, -w / 2 + 0.3 + i * ((w - 0.6) / 11), 0, d / 2, false);
    bar.rotation.x = Math.PI / 2;
    lid.add(bar);
  }
  lid.add(mesh(geo.box, M.chrome, w, 0.1, 0.1, 0, 0, d, false));
  g.add(lid);
  for (let i = 0; i < 36; i++) {
    const s = mesh(geo.cyl8, i % 3 ? M.hay : M.white, 0.045, rand(0.8, 1.5), 0.045, x + rand(-2.8, 2.8), 0.44, z + rand(-1.9, 1.9), false);
    s.rotation.set(rand(1.3, 1.8), rand(0, TAU), 0);
    g.add(s);
  }
  // Water bottle + metal sipper tube
  const bottle = mesh(geo.cyl, M.glass, 0.45, 2.1, 0.45, x - 2, 2.9, z - d / 2 - 0.5, false);
  g.add(bottle);
  const water = new THREE.Mesh(geo.cyl, glowMat(0x7fd8ff, 0.9));
  water.scale.set(0.39, 1.35, 0.39);
  water.position.set(x - 2, 2.6, z - d / 2 - 0.5);
  g.add(water);
  g.add(mesh(geo.cyl, M.chrome, 0.08, 1.0, 0.08, x - 2, 1.55, z - d / 2 - 0.3, false));
  g.add(mesh(geo.cyl, M.white, 0.78, 0.36, 0.78, x + 1.5, 0.55, z - 0.4));
  // Clean VIVARIUM 007 card holder
  g.add(mesh(roundedPart, M.chrome, 2.1, 1.55, 0.08, x - 1.5, 2.0, z + d / 2 + 0.05));
  const tag = new THREE.Mesh(geo.plane, new THREE.MeshStandardMaterial({ map: specimen007CardTex, roughness: 0.35 }));
  tag.scale.set(1.9, 1.38, 1);
  tag.position.set(x - 1.5, 2.0, z + d / 2 + 0.11);
  g.add(tag);
  world.addBox(x, z, w / 2, d / 2, 0, h + 0.4);
}

export function petri(world, x, z, n) {
  const g = world.group,
    r = 2.2,
    hh = 0.38;
  for (let i = 0; i < n; i++) {
    const y = i * hh;
    g.add(mesh(geo.cyl, M.glass, r, hh, r, x, y + hh / 2, z, false));
    g.add(mesh(geo.cyl, M.agar, r * 0.94, hh * 0.6, r * 0.94, x, y + hh * 0.3, z));
    for (let k = 0; k < 5; k++) {
      const a = rand(0, TAU),
        d = rand(0, r * 0.75);
      const col = new THREE.Mesh(geo.sphLo, glowMat(pick([0x8dff4a, 0xff6ad5, 0x6ff7ff]), 1.2));
      col.scale.set(rand(0.12, 0.3), 0.06, rand(0.12, 0.3));
      col.position.set(x + Math.cos(a) * d, y + hh * 0.62, z + Math.sin(a) * d);
      g.add(col);
    }
  }
  world.addCirc(x, z, r, 0, n * hh);
}

export function books(world, x, z, n) {
  const g = world.group;
  let y = 0;
  const rot = rand(-0.3, 0.3);
  const cols = [0x7b2d26, 0x1d4e5f, 0x4a5a32, 0x3e2a5c];
  for (let i = 0; i < n; i++) {
    const h = 0.8,
      b = new THREE.Group();
    const cover = toyMat(pick(cols), { roughness: 0.28, clearcoat: 0.9 });
    b.add(mesh(roundedPart, cover, 4.2, h, 3.2, 0, 0, 0));
    b.add(mesh(roundedPart, toyMat(0xf1e6c8, { roughness: 0.45, clearcoat: 0.4 }), 4.0, h * 0.8, 3.05, 0.12, 0, 0));
    const spine = new THREE.Mesh(geo.plane, toyMat(0xffffff, { map: bookTex, roughness: 0.3, clearcoat: 0.85 }));
    spine.scale.set(4.2, h, 1);
    spine.position.set(0, 0, 1.61);
    b.add(spine);
    b.position.set(x, y + h / 2, z);
    b.rotation.y = rot + i * rand(-0.25, 0.25);
    g.add(b);
    y += h;
  }
  world.addBox(x, z, 2.0, 1.6, 0, y);
}

export function flask(world, x, z, s, color) {
  const g = world.group;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2(lerp(1.6, 0.45, smooth(Math.min(1, t * 1.35))) * s, t * 3.4 * s));
  }
  pts.push(new THREE.Vector2(0.45 * s, 4.2 * s), new THREE.Vector2(0.55 * s, 4.3 * s));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.glass);
  glass.position.set(x, 0, z);
  g.add(glass);
  const lpts = pts.slice(0, 7).map((p) => new THREE.Vector2(p.x * 0.92, p.y * 0.95));
  lpts.unshift(new THREE.Vector2(0, 0));
  lpts.push(new THREE.Vector2(0, lpts[lpts.length - 1].y));
  const liq = new THREE.Mesh(new THREE.LatheGeometry(lpts, 24), glowMat(color, 1.3));
  liq.position.set(x, 0.02, z);
  g.add(liq);
  world.liquidMeshes.push(liq);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.set(6 * s, 6 * s, 1);
  glow.position.set(x, 1.5 * s, z);
  g.add(glow);
  world.addCirc(x, z, 1.5 * s, 0, 4.3 * s);
}

export function microscope(world, x, z) {
  const g = world.group,
    grp = new THREE.Group();
  grp.add(mesh(roundedPart, M.white, 3.2, 0.6, 2.4, 0, 0.3, 0));
  grp.add(mesh(roundedPart, M.white, 0.8, 4.2, 0.9, 0, 2.6, -0.8));
  grp.add(mesh(roundedPart, M.dark, 2.2, 0.25, 1.8, 0, 1.6, 0.2));
  const tube = mesh(geo.cyl, M.brass, 0.38, 3.0, 0.38, 0, 4.0, 0.2);
  tube.rotation.x = 0.35;
  grp.add(tube);
  grp.add(mesh(geo.cyl, M.chrome, 0.5, 0.5, 0.5, 0, 2.7, 0.5));
  grp.add(mesh(geo.cyl, M.chrome, 0.28, 0.6, 0.28, 0, 5.4, -0.3));
  grp.position.set(x, 0, z);
  grp.rotation.y = rand(0, TAU);
  g.add(grp);
  world.addCirc(x, z, 1.7, 0, 5.5);
}

export function crate(world, x, z) {
  // Glossy molded polymer lab equipment case (no wooden joke crate!)
  const g = world.group,
    s = 2.6;
  const grp = new THREE.Group();
  const caseMat = toyMat(0x2c4658, { roughness: 0.24, clearcoat: 0.92 });
  grp.add(mesh(roundedPart, caseMat, s, s * 0.85, s * 0.86, 0, s * 0.425, 0));
  grp.add(mesh(geo.box, M.dark, s + 0.06, 0.16, s * 0.86 + 0.06, 0, s * 0.62, 0));
  for (const lx of [-0.7, 0.7]) grp.add(mesh(roundedPart, M.chrome, 0.24, 0.36, 0.12, lx, s * 0.6, s * 0.44));
  const lab = new THREE.Mesh(
    geo.plane,
    new THREE.MeshStandardMaterial({ map: labelTex(['LAB SUPPLY', 'FRAGILE · LOT 408'], '#eef4f7', '#14222c'), roughness: 0.35 }),
  );
  lab.scale.set(1.35, 0.68, 1);
  lab.position.set(0, s * 0.34, s * 0.44);
  grp.add(lab);
  grp.position.set(x, 0, z);
  grp.rotation.y = rand(-0.25, 0.25);
  g.add(grp);
  world.addBox(x, z, s / 2, s / 2, 0, s * 0.85);
}

export function bossRing(world, S) {
  const g = world.group;
  // central autoclave hatch (decor on floor)
  const ring = mesh(new THREE.TorusGeometry(6, 0.3, 10, 48), M.chrome, 1, 1, 1, 0, 0.05, 0, false);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const disc = mesh(
    geo.cyl,
    new THREE.MeshStandardMaterial({ color: 0x3b2224, roughness: 0.5, metalness: 0.4 }),
    6,
    0.05,
    6,
    0,
    0.02,
    0,
    false,
  );
  disc.receiveShadow = true;
  g.add(disc);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      x = Math.cos(a) * 15.5,
      z = Math.sin(a) * 15.5;
    if (z < -12 && Math.abs(x) < 6) continue;
    if (i % 2 === 0) {
      g.add(mesh(geo.cyl, M.steel, 0.7, 9, 0.7, x, 4.5, z));
      world.addCirc(x, z, 0.7, 0, 9);
      const cap = new THREE.Mesh(geo.sph, glowMat(0xff2e4d, 2));
      cap.scale.setScalar(0.5);
      cap.position.set(x, 9.2, z);
      g.add(cap);
    }
  }
}
