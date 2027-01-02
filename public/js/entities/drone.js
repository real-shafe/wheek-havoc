// How the bio-wasps (type "drone") fly, shoot and dive.
import { rand, clamp, damp, wrapAngle } from '../math.js';
import { _v1 } from '../vectors.js';
import { Sound } from '../audio/sound.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Projectiles } from './projectiles.js';
import { Player } from '../player/player.js';

export function updateDrone(drone, dt) {
  const P = Player,
    d = drone.def;
  const dx = P.pos.x - drone.pos.x,
    dz = P.pos.z - drone.pos.z,
    dist = Math.hypot(dx, dz);
  const toP = Math.atan2(dx, dz);
  const buzzSpeed = drone.state === 'windup' || drone.state === 'dive' ? 62 : 44;
  if (drone.parts.wings)
    drone.parts.wings.forEach(({ w, s }) => {
      w.rotation.z = s * (0.22 + Math.sin(FX.time * buzzSpeed + drone.id * 1.7) * 0.52);
    });
  if (drone.parts.tail)
    drone.parts.tail.rotation.x = damp(
      drone.parts.tail.rotation.x,
      drone.state === 'windup' ? -1.05 + Math.sin(FX.time * 26) * 0.14 : drone.state === 'dive' ? -1.2 : -0.52,
      10,
      dt,
    );
  if (drone.state === 'drop') {
    drone.state = 'chase';
    drone.pos.y = 4.2;
  }
  drone.cd -= dt;
  if (drone.stun > 0) drone.stun -= dt;
  let tx = drone.pos.x,
    tz = drone.pos.z,
    ty = clamp(P.pos.y + 1.85 + Math.sin(FX.time * 2.2 + drone.id) * 0.25, 1.35, 4.2);
  if (drone.stun > 0 || drone.hitstun > 0) {
    ty = Math.max(1.2, drone.pos.y - 1.2);
  } else if (drone.state === 'chase') {
    drone.orbit += dt * 0.5 * drone.flank;
    const R = 4.2;
    tx = P.pos.x - Math.sin(toP + Math.sin(drone.orbit) * 0.48) * R;
    tz = P.pos.z - Math.cos(toP + Math.sin(drone.orbit) * 0.48) * R;
    if (drone.cd <= 0) {
      drone.state = 'windup';
      drone.stateT = 0;
      drone.attackN++;
      drone.mode = drone.attackN % 2 === 0 ? 'dive' : 'shoot';
      Sound.beep();
    }
  } else if (drone.state === 'windup') {
    tx = drone.pos.x;
    tz = drone.pos.z;
    ty = clamp(P.pos.y + 1.8, 1.35, 3.8);
    drone.syrLiquid.material.color.setRGB(3 + Math.sin(drone.stateT * 40) * 2, 0.4, 1.4);
    if (drone.stateT > d.windup) {
      if (drone.mode === 'shoot') {
        const lead = Math.min(0.6, dist / 16);
        _v1
          .set(P.pos.x + P.vel.x * lead, P.pos.y + 0.9, P.pos.z + P.vel.z * lead)
          .sub(drone.pos)
          .normalize();
        Projectiles.spawn('dart', drone.pos.clone().addScaledVector(_v1, 0.6), _v1.multiplyScalar(16), { dmg: d.dmg, owner: drone });
        Sound.pew();
        drone.state = 'chase';
        drone.cd = d.cd * rand(0.8, 1.3);
      } else {
        drone.state = 'dive';
        drone.stateT = 0;
        drone.hitDone = false;
      }
      drone.syrLiquid.material.color.setRGB(2.6, 0.5, 1.6);
    }
  } else if (drone.state === 'dive') {
    tx = P.pos.x;
    tz = P.pos.z;
    ty = P.pos.y + 1.15;
    if (!drone.hitDone && drone.pos.distanceTo(_v1.set(P.pos.x, P.pos.y + 1, P.pos.z)) < 1.3) {
      drone.hitDone = true;
      P.hurt(d.dmg, drone);
    }
    if (drone.stateT > 1.6 || drone.hitDone) {
      drone.state = 'chase';
      drone.cd = d.cd;
    }
  }
  const sp = (drone.state === 'dive' ? 13 : d.speed) * (drone.chill > 0 ? 0.5 : 1);
  _v1.set(tx - drone.pos.x, ty - drone.pos.y, tz - drone.pos.z);
  const l = _v1.length();
  if (l > 0.01) _v1.multiplyScalar(Math.min(sp, l * 2.5) / l);
  drone.vel.lerp(_v1, Math.min(1, (drone.hitstun > 0 ? 1.5 : 3.5) * dt));
  drone.pos.addScaledVector(drone.vel, dt);
  World.resolve(drone.pos, d.r, 0.8, 0);
  drone.pos.y = clamp(drone.pos.y, 0.85, 5.2);
  drone.yaw += wrapAngle(toP - drone.yaw) * Math.min(1, 6 * dt);
  drone.group.rotation.set(clamp(drone.vel.z * 0.03, -0.4, 0.4) * 0, drone.yaw, 0);
  drone.parts.body.rotation.x = damp(
    drone.parts.body.rotation.x,
    drone.state === 'dive' ? 0.6 : 0.1 + (drone.hitstun > 0 ? -0.6 : 0),
    8,
    dt,
  );
  drone.parts.body.rotation.z = Math.sin(FX.time * 3 + drone.id) * 0.08;
}
