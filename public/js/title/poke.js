// Poking the guinea pig on the title screen.
import * as THREE from 'three';
import { $ } from '../ui/dom.js';
import { camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { Game } from '../game/game.js';

const ray = new THREE.Raycaster(),
  ndc = new THREE.Vector2();
let lastPoke = 0;

export function pigUnder(clientX, clientY) {
  if (Game.state !== 'title' || !Game.pig || $('title').classList.contains('hidden')) return null;
  ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(Game.pig.userData.body, true);
  return hits.length ? hits[0] : null;
}

export function pokePig(e) {
  if (Game.state !== 'title' || (e.button !== undefined && e.button > 0)) return;
  if (e.target && e.target.closest && e.target.closest('button, a, input, select')) return;
  const now = performance.now();
  const p = Game.pig && Game.pig.userData.poke;
  if (!p || now - lastPoke < 550 || p.t > 0.22) return;
  const hit = pigUnder(e.clientX, e.clientY);
  if (!hit) return;
  lastPoke = now;
  // Convert click into body-relative coordinates so he moves directly away from where you poked him
  const local = Game.pig.userData.body.worldToLocal(hit.point.clone());
  let ax = -local.x,
    az = -(local.z - 0.15);
  const len = Math.hypot(ax, az);
  if (len > 0.08) {
    ax /= len;
    az /= len;
  } else {
    ax = (Math.random() < 0.5 ? -1 : 1) * 0.7;
    az = -0.5;
  }
  // Classify poke zone so nose/top/rump/sides each feel subtly distinct
  const isTop = local.y > 0.94 && Math.hypot(local.x, local.z - 0.42) < 0.52;
  const isFront = !isTop && local.z > 0.56;
  const isBack = !isTop && local.z < -0.14;
  p.zone = isTop ? 'top' : isFront ? 'front' : isBack ? 'back' : 'side';
  p.dirX = ax;
  p.dirZ = az;
  p.jumpH = isTop ? 0.13 : isBack ? 0.28 : isFront ? 0.21 : 0.24;
  p.dur = isTop ? 0.62 : 0.74;
  p.t = p.dur;
  p.holdT = 1.85;
  p.sx0 = p.scootX;
  p.sz0 = p.scootZ;
  const step = isTop ? 0.12 : 0.34;
  let gx = p.scootX + ax * step,
    gz = p.scootZ + az * step * 0.85;
  const rad = Math.hypot(gx, gz);
  if (rad > 0.44) {
    gx = (gx / rad) * 0.44;
    gz = (gz / rad) * 0.44;
  }
  p.gx = gx;
  p.gz = gz;
  // Slight organic delay on the chirp to match the brief beat of surprise
  Sound.init();
  setTimeout(() => {
    if (Game.state === 'title') Sound.poke();
  }, 45);
}
