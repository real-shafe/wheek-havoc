// The shell of a sector: floor, walls, ceiling, pipes, screens and alarm beacons.
import * as THREE from 'three';
import { HALF, WALL_H } from '../config/arena.js';
import { alarmLights } from '../render/scene.js';
import { makeFloorTex, makeWallTex, hazardTex, plasticBump, floorBump } from '../render/textures.js';
import { monitorTex, posterTex } from '../render/labels.js';
import { toyMat, M, glowMat } from '../render/materials.js';
import { geo, mesh } from '../render/meshes.js';
import { detailLab } from './props.js';

export function buildRoom(world, S, sectorIdx) {
  const g = world.group;
  buildFloor(g, S);
  buildWalls(g, S);
  detailLab(g, S, sectorIdx);
  buildCeiling(g);
  buildPipes(g);
  buildScreens(g);
  buildBeacons(world);
}

// Glossy glazed tiles with a hazard border.
function buildFloor(g, S) {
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
}

// Walls (smooth molded miniature lab panels — north wall split cleanly around the 6.4x7.2 open doorway!)
function buildWalls(g, S) {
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
}

function buildCeiling(g) {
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
}

// Pipes along walls (keep the north doorway opening clear!)
function buildPipes(g) {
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
}

// Two monitors and two posters.
function buildScreens(g) {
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
}

function buildBeacons(world) {
  const g = world.group;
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
    world.beacons.push({ dome, beam, phase: i * Math.PI });
  });
}
