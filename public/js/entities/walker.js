// How the robots on foot (techs, interns and brutes) drop in, chase, wind up and hit.
import { rand, clamp, damp, wrapAngle, dist2 } from '../math.js';
import { Player } from '../player/player.js';
import { FX } from '../render/fx.js';
import { Sound } from '../audio/sound.js';
import { bark, floatText } from '../ui/callouts.js';
import { slamWave } from '../game/blasts.js';
import { Game } from '../game/game.js';
import { _v2 } from '../vectors.js';
import { World } from '../world/world.js';

// Where the robot wants to go this frame. One object, reused for every robot.
const go = { speed: 0, dir: 0, face: 0 };
const ACT = { chase, windup, attack, charge };

export function updateWalker(robot, dt) {
  const dx = Player.pos.x - robot.pos.x,
    dz = Player.pos.z - robot.pos.z,
    dist = Math.hypot(dx, dz);
  const toP = Math.atan2(dx, dz);
  if (robot.state === 'drop') return dropIn(robot, dt, toP, dist);
  const stunned = robot.stun > 0 || robot.hitstun > 0;
  if (robot.stun > 0) robot.stun -= dt;
  robot.cd -= dt;
  robot.hopCd = (robot.hopCd || 0) - dt;
  go.speed = 0;
  go.dir = go.face = toP;
  if (!stunned) ACT[robot.state]?.(robot, dt, toP, dist);
  // face direction
  const turn = robot.state === 'charge' ? 2 : stunned ? 0 : 7;
  robot.yaw += wrapAngle(go.face - robot.yaw) * Math.min(1, turn * dt);
  robot.group.rotation.y = robot.yaw;
  walk(robot, dt, toP, dist, stunned);
  robot.integrate(dt);
  if (robot.state === 'charge' && robot.hitWall) hitTheWall(robot);
  robot.animateBiped(dt, Math.hypot(robot.vel.x, robot.vel.z), stunned);
}

function dropIn(robot, dt, toP, dist) {
  robot.vel.y -= 38 * dt;
  robot.pos.y += robot.vel.y * dt;
  robot.group.rotation.y = robot.yaw = toP;
  if (robot.pos.y <= robot.ground) {
    robot.pos.y = robot.ground;
    robot.state = 'chase';
    robot.stateT = 0;
    robot.sqv = -14;
    robot.vel.set(0, 0, 0);
    FX.dust(robot.pos.x, robot.pos.z, robot.type === 'brute' ? 16 : 8, 1.2);
    FX.ring(robot.pos.x, 0.06, robot.pos.z, 0xffffff, robot.type === 'brute' ? 4 : 2.2, 0.35);
    if (dist < 14) {
      FX.shake(robot.type === 'brute' ? 0.35 : 0.08);
      Sound.land(robot.type === 'brute' ? 1.5 : 0.6);
    }
    if (Math.random() < 0.3) bark(robot);
  }
}

// Can this robot's arms reach the player's height?
function inReach(robot) {
  return Player.pos.y - robot.pos.y < robot.def.h + 0.7 && robot.pos.y - Player.pos.y < 2.2;
}

function chase(robot, dt, toP, dist) {
  const d = robot.def;
  // surround the player instead of queueing
  const perched = Player.pos.y > robot.pos.y + 0.55;
  const flankAng = !perched && dist > 3.2 ? robot.flank * clamp((dist - 3) / 6, 0, 1) * 0.9 : 0;
  go.dir = toP + flankAng;
  go.speed = d.speed * robot.speedMul * (robot.chill > 0 ? 0.45 : 1);
  if (robot.type === 'brute' && dist < 11 && dist > 4 && robot.cd <= 0 && !perched) {
    robot.state = 'windup';
    robot.stateT = 0;
    robot.mode = 'charge';
    robot.chargeYaw = toP;
    Sound.beep();
    FX.puff(robot.center, 0xffffff, 4, 0.4, 2);
  } else if (dist < d.range + 0.3 && robot.cd <= 0 && inReach(robot)) {
    robot.state = 'windup';
    robot.stateT = 0;
    robot.mode = robot.type === 'brute' ? 'slam' : 'swing';
    Sound.beep();
  }
  // Brake before entering the player's camera. Leave a window to read the wind-up.
  if (dist < d.range + 0.5 && !perched) go.speed *= clamp((dist - d.range * 0.88) / 0.85, 0, 1);
  if (Math.random() < dt * 0.02) bark(robot);
}

function windup(robot, dt, toP) {
  const d = robot.def;
  const wu = d.windup * (robot.mode === 'charge' ? 1.1 : 1);
  if (robot.mode === 'charge') {
    if (robot.stateT < wu * 0.7) robot.chargeYaw = toP;
    go.face = robot.chargeYaw;
    if (Math.random() < dt * 8) FX.dust(robot.pos.x, robot.pos.z, 2, 0.6);
  }
  if (robot.stateT > wu) {
    robot.state = robot.mode === 'charge' ? 'charge' : 'attack';
    robot.stateT = 0;
    robot.hitDone = false;
    if (robot.mode === 'swing') {
      robot.vel.x += Math.sin(toP) * 2.85;
      robot.vel.z += Math.cos(toP) * 2.85;
    }
    if (robot.mode === 'charge') {
      Sound.stomp();
      FX.shake(0.15);
    }
  }
}

function attack(robot, dt, toP, dist) {
  const d = robot.def;
  if (!robot.hitDone && robot.stateT > 0.07) {
    robot.hitDone = true;
    if (robot.mode === 'slam') {
      slamWave(robot.pos.x, robot.pos.z, 3.6, d.dmg * 0.8, 0xffc81e);
      Sound.stomp();
      FX.shake(0.3);
    } else {
      const fwdDot = Math.cos(wrapAngle(toP - robot.yaw));
      if (dist < d.range + 0.9 && fwdDot > 0.2 && inReach(robot)) Player.hurt(d.dmg, robot);
      Sound.whoosh(0.6);
    }
  }
  if (robot.stateT > 0.4) {
    robot.state = 'chase';
    robot.cd = d.cd * rand(0.8, 1.3);
  }
}

function charge(robot, dt, toP, dist) {
  const d = robot.def;
  go.dir = go.face = robot.chargeYaw;
  go.speed = 15;
  if (Math.random() < dt * 20) FX.dust(robot.pos.x, robot.pos.z, 1, 0.8);
  if (!robot.hitDone && dist < d.r + 0.9 && Math.abs(Player.pos.y - robot.pos.y) < 2.5) {
    robot.hitDone = true;
    Player.hurt(d.dmg, robot, 16);
  }
  for (const e of Game.enemies)
    if (
      e !== robot &&
      !e.dead &&
      e.type !== 'boss' &&
      dist2(e.pos.x, e.pos.z, robot.pos.x, robot.pos.z) < d.r + e.def.r + 0.2 &&
      e.bowlCd <= 0
    ) {
      e.bowlCd = 0.5;
      _v2.set(Math.sin(robot.chargeYaw), 0, Math.cos(robot.chargeYaw));
      e.damage(25, { dir: _v2, knock: 14, up: 7, heavy: true, launch: true });
      Sound.punch(1.2);
      FX.sparkBurst(e.center, 0xffd23f, 8);
    }
  if (robot.stateT > 1.3) {
    robot.state = 'chase';
    robot.cd = d.cd;
  }
}

function walk(robot, dt, toP, dist, stunned) {
  const d = robot.def;
  const onGround = robot.pos.y <= robot.ground + 0.01 && robot.vel.y <= 0;
  if (onGround && !stunned) {
    const perched = robot.state === 'chase' && Player.pos.y > robot.pos.y + 0.55;
    const aheadBlocked =
      go.speed > 0 &&
      World.blocked(robot.pos.x + Math.sin(go.dir) * (d.r + 0.8), robot.pos.z + Math.cos(go.dir) * (d.r + 0.8), d.r * 0.8, robot.pos.y);
    // Hop right up onto crates, books, cages, or benches when the player perches above!
    if (perched && robot.hopCd <= 0 && (dist < 6.0 || aheadBlocked)) {
      const dy = clamp(Player.pos.y - robot.pos.y, 0.8, 5.0);
      robot.vel.y = Math.sqrt(2 * 32 * (dy + 0.85));
      robot.vel.x = Math.sin(toP) * (d.speed * 0.95);
      robot.vel.z = Math.cos(toP) * (d.speed * 0.95);
      robot.hopCd = rand(0.85, 1.45);
      robot.sqv += 10;
      FX.dust(robot.pos.x, robot.pos.z, 5, 0.7);
    } else {
      let tx = Math.sin(go.dir) * go.speed,
        tz = Math.cos(go.dir) * go.speed;
      // obstacle avoidance: feel ahead (skip sidestepping if jumping onto player's perch)
      if (aheadBlocked && !(perched && dist < 4.5)) {
        const side = World.blocked(
          robot.pos.x + Math.sin(go.dir + 1) * 1.6,
          robot.pos.z + Math.cos(go.dir + 1) * 1.6,
          d.r * 0.8,
          robot.pos.y,
        )
          ? -1
          : 1;
        tx = Math.sin(go.dir + side * 1.3) * go.speed;
        tz = Math.cos(go.dir + side * 1.3) * go.speed;
      }
      const acc = robot.state === 'charge' ? 6 : 9;
      robot.vel.x += (tx - robot.vel.x) * Math.min(1, acc * dt);
      robot.vel.z += (tz - robot.vel.z) * Math.min(1, acc * dt);
    }
  } else if (!onGround && !stunned && robot.state === 'chase' && Player.pos.y > robot.pos.y - 0.5) {
    // Gentle air steering onto the prop top so hops land cleanly on crates/benches
    robot.vel.x = damp(robot.vel.x, Math.sin(toP) * d.speed * 0.9, 3.2, dt);
    robot.vel.z = damp(robot.vel.z, Math.cos(toP) * d.speed * 0.9, 3.2, dt);
  } else {
    const fr = Math.exp(-(onGround ? 7 : 0.6) * dt);
    robot.vel.x *= fr;
    robot.vel.z *= fr;
  }
}

function hitTheWall(robot) {
  robot.stun = 2.2;
  robot.state = 'chase';
  robot.cd = robot.def.cd + 2.2;
  FX.shake(0.35);
  Sound.clang();
  FX.sparkBurst(robot.center, 0xffd23f, 18, 10);
  floatText(robot.center, 'DAZED!', 'word', { color: '#ffd23f' });
  robot.ensureStars();
}
