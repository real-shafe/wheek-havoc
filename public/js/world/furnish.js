// Places the furniture of a sector: fixed stations along the walls, then loose props wherever there is room.
import { rand, randi, pick, dist2 } from '../math.js';
import { HALF } from '../config/arena.js';
import {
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

export function furnish(world, S, sectorIdx) {
  // Circles to keep clear: the way in, the middle and the exit. Every prop placed adds its own.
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
  fumeHood(world, HALF - 1.85, 8.5, -Math.PI / 2, S);
  reserved.push({ x: HALF - 1.85, z: 8.5, r: 3.4 });
  labFridge(world, -HALF + 1.55, -2.5, Math.PI / 2, S);
  reserved.push({ x: -HALF + 1.55, z: -2.5, r: 2.6 });
  eyewashStation(world, HALF - 1.2, -13.5, -Math.PI / 2);
  reserved.push({ x: HALF - 1.2, z: -13.5, r: 2.2 });
  if (sectorIdx === 1) {
    fumeHood(world, -HALF + 1.85, -12.5, Math.PI / 2, S);
    reserved.push({ x: -HALF + 1.85, z: -12.5, r: 3.4 });
  }
  if (sectorIdx === 2) {
    diagnosticBench(world, -HALF + 2.1, -12.5, Math.PI / 2);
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
    bench(world, bx, bz, S, bi);
    reserved.push({ x: bx, z: bz, r: 5.5 });
  }
  if (sectorIdx === 0) {
    cage(world, -14, 15);
    reserved.push({ x: -14, z: 15, r: 5 });
    weighCart(world, 13.5, -13.5);
    reserved.push({ x: 13.5, z: -13.5, r: 2.8 });
  }
  if (sectorIdx === 3) bossRing(world);

  // Arena tactical clutter & rolling stainless instrument trolleys
  const counts =
    sectorIdx === 3
      ? { trolley: 2, petri: 2, books: 1, flask: 2, micro: 0, crate: 2 }
      : { trolley: 2, petri: 2, books: 2, flask: sectorIdx === 1 ? 4 : 2, micro: 1, crate: sectorIdx === 2 ? 3 : 2 };
  for (let i = 0; i < counts.trolley; i++) {
    const p = place(2.3);
    if (p) trolley(world, p[0], p[1], S);
  }
  for (let i = 0; i < counts.petri; i++) {
    const p = place(2.4);
    if (p) petri(world, p[0], p[1], randi(1, 3));
  }
  for (let i = 0; i < counts.books; i++) {
    const p = place(2.5);
    if (p) books(world, p[0], p[1], randi(1, 2));
  }
  for (let i = 0; i < counts.flask; i++) {
    const p = place(2.0);
    if (p) flask(world, p[0], p[1], rand(0.9, 1.3), pick(S.liquids));
  }
  for (let i = 0; i < counts.micro; i++) {
    const p = place(2.4);
    if (p) microscope(world, p[0], p[1]);
  }
  for (let i = 0; i < counts.crate; i++) {
    const p = place(1.9);
    if (p) crate(world, p[0], p[1]);
  }
  // Floor cable protector mats for layered diorama floor detail
  for (const [cx, cz, ry] of [
    [-5.5, -13.5, 0.25],
    [6.5, 13.5, -0.3],
  ])
    cableMat(world, cx, cz, ry);

  world.tankSpots = [];
  for (let i = 0; i < 4; i++) {
    const p = place(0.9);
    if (p) world.tankSpots.push(p);
  }
}
