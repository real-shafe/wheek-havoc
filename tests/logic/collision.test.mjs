// Moving through the arena: furniture, walls and the exit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collision } from '../../public/js/world/collision.js';
import { HALF } from '../../public/js/config/arena.js';

const PLAYER = { r: 0.42, h: 1.6 };
const arena = () => ({ ...collision, colliders: [] });
const walk = (world, x, y, z, allowExit = false) => {
  const pos = { x, y, z };
  const ground = world.resolve(pos, PLAYER.r, PLAYER.h, 0.35, allowExit);
  return { ...pos, ground, hitWall: world.hitWall };
};

test('furniture pushes you out through its nearest side', () => {
  const world = arena();
  world.addBox(0, 0, 2, 1, 0, 1.5);
  assert.deepEqual(walk(world, 0.5, 0, 0.9), { x: 0.5, y: 0, z: 1 + PLAYER.r, ground: 0, hitWall: true });
  world.colliders = [];
  world.addCirc(5, 5, 1, 0, 2);
  assert.deepEqual(walk(world, 6, 0, 5), { x: 6 + PLAYER.r, y: 0, z: 5, ground: 0, hitWall: true });
});

test('you can stand on a bench and walk under it', () => {
  const world = arena();
  world.addBox(0, 0, 2, 1, 2, 2.2);
  assert.deepEqual(walk(world, 0, 2.2, 0), { x: 0, y: 2.2, z: 0, ground: 2.2, hitWall: false });
  assert.deepEqual(walk(world, 0, 0, 0), { x: 0, y: 0, z: 0, ground: 0, hitWall: false });
  assert.equal(world.ceilingAbove(0, 0, 1.6), 2);
});

test('the walls hold, and only an open exit lets the player out', () => {
  const world = arena();
  const inside = HALF - 0.4 - PLAYER.r;
  assert.equal(walk(world, 99, 0, 0).x, inside);
  assert.equal(walk(world, 0, 0, -HALF, true).z, -inside);
  world.exitOpen = true;
  assert.equal(walk(world, 0, 0, -HALF, true).z, -HALF);
  assert.equal(walk(world, 0, 0, -HALF).z, -inside, 'a robot stays in');
  assert.equal(walk(world, 8, 0, -HALF, true).z, -inside, 'beside the door is still wall');
});

test('a ray stops at the first thing in its way', () => {
  const world = arena();
  const north = { x: 0, y: 0, z: -1 };
  assert.equal(world.raycast({ x: 0, y: 1, z: 0 }, north), HALF);
  world.addBox(0, -10, 1, 1, 0, 2);
  world.addCirc(0, -5, 1, 0, 2);
  assert.equal(world.raycast({ x: 0, y: 1, z: 0 }, north), 4);
  assert.equal(world.raycast({ x: 0, y: 3, z: 0 }, north), HALF, 'over the top of both');
});
