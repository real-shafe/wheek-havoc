// The arena of the current sector: walls, doors, furniture and everything in it that moves.
import * as THREE from 'three';
import { rand, randi, pick, damp, dist2 } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { HALF, WALL_H, SECTORS } from '../config/arena.js';
import { scene, hemi, sun, rim, alarmLights } from '../render/scene.js';
import { makeFloorTex, makeWallTex, hazardTex, plasticBump, floorBump } from '../render/textures.js';
import { monitorTex, posterTex, labelTex, exitSignTex } from '../render/labels.js';
import { toyMat, metalToyMat, M, glowMat } from '../render/materials.js';
import { geo, roundedPart, mesh } from '../render/meshes.js';
import { consolidate } from '../render/merge.js';
import { Sound } from '../audio/sound.js';
import { collision } from './collision.js';
import {
  detailLab,
  bench,
  flask,
  trolley,
  fumeHood,
  labFridge,
  eyewashStation,
  weighCart,
  diagnosticBench,
  cableMat,
  cage,
  petri,
  books,
  microscope,
  crate,
  bossRing,
} from './props.js';
import { FX } from '../render/fx.js';
import { Game } from '../game/game.js';

export const World = {
  ...collision,
  group: null,
  sector: 0,
  tankSpots: [],
  exitDoor: null,
  beacons: [],
  liquidMeshes: [],
  fans: [],

  build(sectorIdx) {
    if (this.group) {
      scene.remove(this.group);
      this.group.traverse((o) => {
        if (o.geometry && !Object.values(geo).includes(o.geometry)) o.geometry.dispose();
      });
    }
    const S = SECTORS[sectorIdx];
    this.sector = sectorIdx;
    this.colliders = [];
    this.beacons = [];
    this.liquidMeshes = [];
    this.fans = [];
    this.exitOpen = false;
    const g = (this.group = new THREE.Group());
    scene.add(g);
    scene.fog.color.setHex(S.fog);
    scene.background.setHex(S.fog);
    hemi.color.setHex(S.sky);
    hemi.groundColor.setHex(S.ground);
    sun.color.setHex(S.sun);
    rim.color.setHex(S.rim);

    // floor (glossy glazed miniature lab tiles with beveled grout bump)
    const floorTex = makeFloorTex(S.floor[0], S.floor[1], S.floor[2]);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2),
      new THREE.MeshPhysicalMaterial({
        map: floorTex,
        bumpMap: floorBump,
        bumpScale: 0.04,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.88,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    // hazard border
    const hz = toyMat(0xffffff, { map: hazardTex, roughness: 0.28, clearcoat: 0.85 });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(geo.plane, hz);
      p.rotation.x = -Math.PI / 2;
      p.rotation.z = (i * Math.PI) / 2;
      const d = HALF - 0.9;
      p.position.set(i === 1 ? d : i === 3 ? -d : 0, 0.01, i === 0 ? d : i === 2 ? -d : 0);
      p.scale.set(HALF * 2, 1.2, 1);
      p.receiveShadow = true;
      g.add(p);
    }
    // walls (smooth molded miniature lab panels — north wall split cleanly around the 6.4x7.2 open doorway!)
    const wallMat = new THREE.MeshPhysicalMaterial({
      map: makeWallTex(S.accent),
      bumpMap: plasticBump,
      bumpScale: 0.02,
      roughness: 0.36,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
    });
    const doorW = 6.4,
      doorH = 7.2,
      sideW = HALF - doorW / 2;
    // North wall left/right/transom around open doorway
    for (const sx of [-1, 1]) {
      const nw = new THREE.Mesh(new THREE.PlaneGeometry(sideW, WALL_H), wallMat);
      nw.position.set(sx * (doorW / 2 + sideW / 2), WALL_H / 2, -HALF);
      nw.receiveShadow = true;
      g.add(nw);
    }
    const transom = new THREE.Mesh(new THREE.PlaneGeometry(doorW, WALL_H - doorH), wallMat);
    transom.position.set(0, doorH + (WALL_H - doorH) / 2, -HALF);
    transom.receiveShadow = true;
    g.add(transom);
    for (let i = 1; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, WALL_H), wallMat);
      const a = (i * Math.PI) / 2;
      w.rotation.y = a;
      w.position.set(-Math.sin(a) * HALF, WALL_H / 2, -Math.cos(a) * HALF);
      w.receiveShadow = true;
      g.add(w);
    }
    detailLab(g, S, sectorIdx);
    // ceiling + light panels
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, HALF * 2),
      new THREE.MeshStandardMaterial({ color: 0x1b2326, roughness: 0.9 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = WALL_H;
    g.add(ceil);
    const panelMat = glowMat(0xb1e6ff, 1.46);
    for (let x = -12; x <= 12; x += 12)
      for (let z = -12; z <= 12; z += 8) {
        const p = new THREE.Mesh(geo.box, panelMat);
        p.scale.set(6, 0.15, 0.7);
        p.position.set(x, WALL_H - 0.1, z);
        g.add(p);
      }
    // pipes along walls (keep the north doorway opening clear!)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        nx = -Math.sin(a),
        nz = -Math.cos(a);
      const pipeRows =
        i === 0
          ? [
              [9.5, 0.35, M.copper],
              [10.6, 0.22, M.chrome],
            ]
          : [
              [9.5, 0.35, M.copper],
              [10.6, 0.22, M.chrome],
              [3.4, 0.18, M.steel],
            ];
      for (const [y, r, m] of pipeRows) {
        const p = mesh(geo.cyl, m, r, HALF * 2, r, nx * (HALF - 0.6 - r), y, nz * (HALF - 0.6 - r), false);
        p.rotation.z = Math.PI / 2;
        p.rotation.y = a;
        g.add(p);
      }
      for (let k = -2; k <= 2; k++) {
        const along = k * 8.5 + 2;
        if (i === 0 && Math.abs(along) < 4.5) continue;
        const tx = Math.cos(a) * along,
          tz = -Math.sin(a) * along;
        const v = mesh(geo.cyl, M.steel, 0.25, 10, 0.25, nx * (HALF - 0.55) + tx, 5, nz * (HALF - 0.55) + tz, false);
        g.add(v);
        const valve = mesh(geo.torus, M.red, 0.45, 0.45, 0.45, nx * (HALF - 1.0) + tx, 6.5, nz * (HALF - 1.0) + tz, false);
        valve.rotation.y = a;
        g.add(valve);
      }
    }
    // monitors & poster
    const monMat = new THREE.MeshBasicMaterial({ map: monitorTex, toneMapped: false, color: 0xbbbbbb });
    const mon1 = new THREE.Mesh(geo.plane, monMat);
    mon1.scale.set(8, 4.5, 1);
    mon1.position.set(HALF - 0.12, 7.5, -8);
    mon1.rotation.y = -Math.PI / 2;
    g.add(mon1);
    const mon2 = mon1.clone();
    mon2.position.set(-HALF + 0.12, 7.5, 6);
    mon2.rotation.y = Math.PI / 2;
    g.add(mon2);
    for (const m of [mon1, mon2]) {
      const f = mesh(geo.box, M.dark, 0.3, 5.0, 8.6, m.position.x + Math.sign(m.position.x) * 0.1, 7.5, m.position.z, false);
      g.add(f);
    }
    const poster = new THREE.Mesh(geo.plane, new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 }));
    poster.scale.set(3.4, 4.8, 1);
    poster.position.set(9, 6.5, HALF - 0.1);
    poster.rotation.set(0, Math.PI, 0);
    g.add(poster);
    const poster2 = poster.clone();
    poster2.position.set(-HALF + 0.1, 6, -9);
    poster2.rotation.set(0, Math.PI / 2, 0.06);
    g.add(poster2);

    // alarm beacons
    [
      [HALF - 0.6, 12, 4],
      [-HALF + 0.6, 12, -4],
    ].forEach(([x, y, z], i) => {
      const base = mesh(geo.cyl, M.dark, 0.5, 0.4, 0.5, x, y - 0.4, z, false);
      g.add(base);
      const dome = new THREE.Mesh(geo.sph, glowMat(0xff2020, 2.5));
      dome.scale.set(0.45, 0.55, 0.45);
      dome.position.set(x, y, z);
      g.add(dome);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 9, 20, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff2a2a,
          transparent: true,
          opacity: 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      beam.geometry.translate(0, -4.5, 0);
      beam.position.set(x, y, z);
      g.add(beam);
      alarmLights[i].position.set(x - Math.sign(x) * 2, y - 1, z);
      this.beacons.push({ dome, beam, phase: i * Math.PI });
    });

    // Cleanroom Airlock Corridor & Next-Sector Preview visible right through the openable double doors!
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

    // Cleanroom Double Doors frame (separate jambs & header — never blocks the open walk-through!)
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
    this.exitDoor = {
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

    // ---------------- props & imaginative diorama lab furniture
    const reserved = [
      { x: 0, z: HALF - 5, r: 5 },
      { x: 0, z: 0, r: 6.5 },
      { x: 0, z: -HALF + 4.5, r: 5.5 },
    ];
    const free = (x, z, r) =>
      Math.abs(x) < HALF - r - 2.6 && Math.abs(z) < HALF - r - 2.6 && reserved.every((p) => dist2(x, z, p.x, p.z) > p.r + r + 1.2);
    const place = (r, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        const x = rand(-HALF + 4, HALF - 4),
          z = rand(-HALF + 4, HALF - 4);
        if (free(x, z, r)) {
          reserved.push({ x, z, r });
          return [x, z];
        }
      }
      return null;
    };

    // Perimeter diorama stations (fume hoods, glass sample freezer, eyewash & biohazard bins)
    fumeHood(this, HALF - 1.85, 8.5, -Math.PI / 2, S);
    reserved.push({ x: HALF - 1.85, z: 8.5, r: 3.4 });
    labFridge(this, -HALF + 1.55, -2.5, Math.PI / 2, S);
    reserved.push({ x: -HALF + 1.55, z: -2.5, r: 2.6 });
    eyewashStation(this, HALF - 1.2, -13.5, -Math.PI / 2);
    reserved.push({ x: HALF - 1.2, z: -13.5, r: 2.2 });
    if (sectorIdx === 1) {
      fumeHood(this, -HALF + 1.85, -12.5, Math.PI / 2, S);
      reserved.push({ x: -HALF + 1.85, z: -12.5, r: 3.4 });
    }
    if (sectorIdx === 2) {
      diagnosticBench(this, -HALF + 2.1, -12.5, Math.PI / 2);
      reserved.push({ x: -HALF + 2.1, z: -12.5, r: 3.4 });
    }

    // benches: two curated miniature lab vignettes
    const benchSpots =
      sectorIdx === 3
        ? []
        : [
            [-11.5, -7, 0],
            [11.5, 6.5, 1],
          ];
    for (const [bx, bz, bi] of benchSpots) {
      bench(this, bx, bz, S, bi);
      reserved.push({ x: bx, z: bz, r: 5.5 });
    }
    if (sectorIdx === 0) {
      cage(this, -14, 15);
      reserved.push({ x: -14, z: 15, r: 5 });
      weighCart(this, 13.5, -13.5);
      reserved.push({ x: 13.5, z: -13.5, r: 2.8 });
    }
    if (sectorIdx === 3) bossRing(this, S);

    // Arena tactical clutter & rolling stainless instrument trolleys
    const counts =
      sectorIdx === 3
        ? { trolley: 2, petri: 2, books: 1, flask: 2, micro: 0, crate: 2 }
        : { trolley: 2, petri: 2, books: 2, flask: sectorIdx === 1 ? 4 : 2, micro: 1, crate: sectorIdx === 2 ? 3 : 2 };
    for (let i = 0; i < counts.trolley; i++) {
      const p = place(2.3);
      if (p) trolley(this, p[0], p[1], S);
    }
    for (let i = 0; i < counts.petri; i++) {
      const p = place(2.4);
      if (p) petri(this, p[0], p[1], randi(1, 3));
    }
    for (let i = 0; i < counts.books; i++) {
      const p = place(2.5);
      if (p) books(this, p[0], p[1], randi(1, 2));
    }
    for (let i = 0; i < counts.flask; i++) {
      const p = place(2.0);
      if (p) flask(this, p[0], p[1], rand(0.9, 1.3), pick(S.liquids));
    }
    for (let i = 0; i < counts.micro; i++) {
      const p = place(2.4);
      if (p) microscope(this, p[0], p[1]);
    }
    for (let i = 0; i < counts.crate; i++) {
      const p = place(1.9);
      if (p) crate(this, p[0], p[1]);
    }
    // Floor cable protector mats for layered diorama floor detail
    for (const [cx, cz, ry] of [
      [-5.5, -13.5, 0.25],
      [6.5, 13.5, -0.3],
    ])
      cableMat(this, cx, cz, ry);

    this.tankSpots = [];
    for (let i = 0; i < 4; i++) {
      const p = place(0.9);
      if (p) this.tankSpots.push(p);
    }
    // bake static props into a handful of draw calls
    const dyn = new Set();
    this.liquidMeshes.forEach((m) => dyn.add(m));
    this.fans.forEach((f) => f.traverse((o) => dyn.add(o)));
    this.beacons.forEach((b) => {
      dyn.add(b.dome);
      dyn.add(b.beam);
    });
    const d = this.exitDoor;
    d.left.traverse((o) => dyn.add(o));
    d.right.traverse((o) => dyn.add(o));
    dyn.add(d.light);
    dyn.add(d.sign);
    dyn.add(d.glow);
    consolidate(
      g,
      (o) => dyn.has(o) || (o.material.transparent && o.material.depthWrite === false && o.material.blending === THREE.AdditiveBlending),
    );
  },
  breachDoors() {
    const d = this.exitDoor;
    if (!d || d.breached) return;
    d.breached = true;
    d.shaking = 0;
    this.exitOpen = true;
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
  },
  update(dt, time) {
    for (const b of this.beacons) {
      const on = Game.alarm;
      b.beam.visible = on;
      b.beam.rotation.z = Math.sin(time * 3 + b.phase) * 0.9;
      b.beam.rotation.x = Math.cos(time * 3 + b.phase) * 0.9;
      b.dome.material.color.setRGB(on ? 2.5 + Math.sin(time * 10) * 1.5 : 0.5, on ? 0.1 : 0.05, on ? 0.1 : 0.05);
    }
    alarmLights.forEach((l, i) => {
      l.intensity = Game.alarm ? 40 + Math.sin(time * 6 + i * 2) * 35 : 0;
    });
    for (const l of this.liquidMeshes) l.scale.y += Math.sin(time * 2 + l.position.x) * 0.0005;
    for (const f of this.fans) f.rotation.y += dt * 7.5;
    const d = this.exitDoor;
    if (d) {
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
        const target = this.exitOpen ? 1.68 : 0;
        d.left.rotation.y = damp(d.left.rotation.y, target, 4.5, dt);
        d.right.rotation.y = damp(d.right.rotation.y, -target, 4.5, dt);
      }
      const amber = d.shaking > 0 || Game.phase === 'pre_breach';
      if (amber) d.light.material.color.setRGB(3.2, 1.7 + Math.sin(time * 16) * 0.8, 0.15);
      else d.light.material.color.setRGB(this.exitOpen ? 0.2 : 3, this.exitOpen ? 3 : 0.3, this.exitOpen ? 1 : 0.3);
      d.glow.material.opacity = this.exitOpen ? 0.16 + Math.sin(time * 4) * 0.05 : amber ? 0.08 + Math.sin(time * 6) * 0.04 : 0;
      d.sign.material.color.setRGB(
        this.exitOpen ? 0.4 + Math.sin(time * 8) * 0.3 + 0.6 : 0.3,
        this.exitOpen ? 3 : 0.6,
        this.exitOpen ? 1.2 : 0.3,
      );
    }
  },
};
