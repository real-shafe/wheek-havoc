// Hitting, getting hit, and dying for good.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startRun, playUntil } from './game.mjs';
import { ENEMY_TYPES } from '../../public/js/config/enemies.js';
import { Game } from '../../public/js/game/game.js';
import { simulate } from '../../public/js/game/clock.js';
import { spawnBoss, spawnEnemy } from '../../public/js/game/waves.js';
import { input } from '../../public/js/input/state.js';
import { Player } from '../../public/js/player/player.js';
import { World } from '../../public/js/world/world.js';

// An empty arena with the player in the middle, facing north. No waves come.
function emptyArena(mutations = {}) {
  startRun();
  Game.clearEntities();
  Game.phase = 'idle';
  World.colliders = [];
  Player.pos.set(0, 0, 0);
  Player.hp = Player.maxHp = 1000;
  Player.mut = mutations;
}

// Puts a weak robot in front of the player, in the middle of an attack.
function attacking(robot, distance, attack) {
  Object.assign(robot, { hp: 20, stateT: 0, hitDone: false, stun: 0, hitstun: 0 }, attack);
  robot.pos.set(0, robot.def.fly ? 1.9 : 0, -distance);
  return robot;
}

test('a punch hits the robot in front and not the one behind', () => {
  emptyArena();
  const [front, behind] = [-2, 2].map((z) => {
    const robot = spawnEnemy('tech');
    robot.pos.set(0, 0, z);
    robot.state = 'chase';
    return robot;
  });
  input.mousePressed[0] = true;
  simulate(0.3);
  assert.ok(front.hp < front.maxHp);
  assert.equal(behind.hp, behind.maxHp);
});

test('a hit leaves a moment of safety, and dashing avoids it altogether', () => {
  emptyArena();
  Player.hurt(10);
  Player.hurt(10);
  assert.equal(Player.hp, 990);
  simulate(1);
  input.pressed.add('ShiftLeft');
  simulate(0.05);
  Player.hurt(10);
  assert.equal(Player.hp, 990);
});

test('no robot comes back from the dead', () => {
  for (const type of Object.keys(ENEMY_TYPES)) {
    emptyArena();
    if (type === 'boss') spawnBoss();
    else spawnEnemy(type);
    const robot = Game.enemies[0];
    robot.pos.y = 0;
    robot.damage(1e5, { heavy: true });
    assert.equal(robot.dead, true, type);
    for (const state of ['chase', 'windup', 'attack', 'dive', 'charge', 'stunned']) robot.state = state;
    assert.ok(['ragdoll', 'bossdeath'].includes(robot.state), `${type} went on to ${robot.state}`);
    assert.equal(robot.damage(50), 0);
    simulate(8);
    assert.deepEqual([robot.removed, Game.enemies.length, Game.stats.kills], [true, 0, 1], type);
  }
});

// Reactive Spines hurt whoever hits the player, so they can kill a robot in the middle of its own attack.
// It used to carry on with that attack and could no longer be hurt.
test('a wasp killed by Reactive Spines during its dive is gone', () => {
  emptyArena({ thorns: 1 });
  const wasp = attacking(spawnEnemy('drone'), 2.5, { state: 'dive' });
  playUntil(() => Player.hp < 1000);
  const { hp } = Player;
  simulate(4);
  assert.deepEqual([wasp.dead, wasp.removed], [true, true]);
  simulate(10);
  assert.ok(Player.hp >= hp, 'nothing is left to hurt the player');
});

test('a brute killed by Reactive Spines on the last frame of its charge is gone', () => {
  for (let i = 0; i < 12; i++) {
    emptyArena({ thorns: 1 });
    const brute = attacking(spawnEnemy('brute'), 1.8, { state: 'charge', mode: 'charge', stateT: 1.3, chargeYaw: 0 });
    playUntil(() => Player.hp < 1000);
    simulate(4);
    assert.deepEqual([brute.dead, brute.removed], [true, true]);
  }
});

test('a boss killed by Reactive Spines as it runs into a wall still ends the fight', () => {
  emptyArena({ thorns: 1 });
  spawnBoss();
  const boss = attacking(Game.boss, 3.2, { state: 'attack', mode: 'charge', stateT: 0.2, chargeYaw: 0, enraged: true, hitWall: true });
  playUntil(() => Player.hp < 1000);
  simulate(10);
  assert.deepEqual([boss.dead, boss.removed], [true, true]);
  assert.notEqual(Game.phase, 'boss');
});
