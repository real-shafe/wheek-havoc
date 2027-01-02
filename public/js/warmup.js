// Compiles the shaders of things that first appear in a fight, so the first explosion does not stutter.
import { V3 } from './vectors.js';
import { scene, camera, vmScene, vmCamera } from './render/scene.js';
import { renderer } from './render/renderer.js';
import { Paws } from './render/paws.js';
import { Enemy } from './entities/enemy.js';
import { Projectiles } from './entities/projectiles.js';
import { Shockwaves } from './entities/shockwaves.js';
import { Hazards } from './entities/hazards.js';
import { Pickups } from './entities/pickups.js';
import { Tank } from './entities/tank.js';

export function warmup() {
  const robots = [new Enemy('brute', 0, -30, { walkIn: true }), new Enemy('boss', 10, -30, { walkIn: true })];
  const tank = new Tank(-10, -30);
  Pickups.addVial('laser', 0, -30, false);
  Projectiles.spawn('dart', V3(0, 2, -30), V3(0, 0, 1));
  Projectiles.spawn('beaker', V3(0, 2, -30), V3(0, 0, 1));
  Hazards.acid(0, -30, 1, 0.1);
  Shockwaves.add(0, -30, 1, 1, 0, 0);
  Paws.wings.visible = true;
  Paws.vial.visible = true;
  try {
    renderer.compile(scene, camera);
    renderer.compile(vmScene, vmCamera);
  } catch {
    /* only a head start: they compile on first use anyway */
  }
  Paws.wings.visible = false;
  Paws.vial.visible = false;
  robots.forEach((e) => e.remove());
  scene.remove(tank.m);
  Pickups.clear();
  Projectiles.clear();
  Hazards.clear();
  Shockwaves.clear();
}
