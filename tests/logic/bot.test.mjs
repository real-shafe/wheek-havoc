// A bot plays whole runs while every frame is checked for robots that nobody can get rid of.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startRun, living } from './game.mjs';
import { HALF } from '../../public/js/config/arena.js';
import { simulate } from '../../public/js/game/clock.js';
import { Game } from '../../public/js/game/game.js';
import { input } from '../../public/js/input/state.js';
import { pick } from '../../public/js/math.js';
import { Player } from '../../public/js/player/player.js';
import { pickCard } from '../../public/js/ui/cards.js';

const FRAME = 1 / 60;
let sidestep = null;

// Walks up to the nearest robot and punches it, and heads for the exit when it opens.
function play() {
  const { pos } = Player;
  Player.hp = Player.maxHp; // cannot die, so that every run gets to the end
  input.keys.clear();
  input.mouseDown[0] = false;
  if (Game.state === 'cards') return pickCard(Math.floor(Math.random() * 3));
  const nearest = living().sort((a, b) => pos.distanceTo(a.pos) - pos.distanceTo(b.pos))[0];
  const leaving = Game.phase === 'exit' || Game.phase === 'pre_breach';
  const goal = leaving ? { x: 0, y: Player.eye, z: -HALF - 6 } : nearest?.center;
  if (!goal) return;
  const dx = goal.x - pos.x;
  const dz = goal.z - pos.z;
  const distance = Math.hypot(dx, dz);
  Player.yaw = Math.atan2(-dx, -dz);
  Player.pitch = Math.atan2(goal.y - pos.y - Player.eye, Math.max(0.3, distance));
  input.mouseDown[0] = !leaving && distance < 5.5;
  if (distance > 2) input.keys.add('KeyW');
  // Sidesteps and jumps also get it around the furniture.
  if (Math.random() < FRAME) sidestep = pick([null, null, 'KeyA', 'KeyD']);
  if (sidestep) input.keys.add(sidestep);
  if (Math.random() < 2 * FRAME) input.pressed.add(pick(['Space', 'Space', 'ShiftLeft', 'KeyQ', 'KeyC']));
}

function check(robot, where) {
  const name = `${robot.type} (${robot.state})`;
  const numbers = [robot.hp, ...robot.pos.toArray(), ...robot.vel.toArray()];
  assert.ok(numbers.every(Number.isFinite), `a ${name} has no proper position or health, ${where}`);
  if (robot.dead) assert.ok(['ragdoll', 'bossdeath'].includes(robot.state), `a dead ${name} carries on, ${where}`);
  else if (robot.state !== 'drop' && !robot.breaching)
    assert.ok(Math.max(Math.abs(robot.pos.x), Math.abs(robot.pos.z)) < HALF, `a ${name} is outside the lab, ${where}`);
}

for (const [seed, mutations] of [
  [1, {}],
  [2, { thorns: 2 }],
  [3, { thorns: 2, volatile: 2 }],
])
  test(`run ${seed} can be finished, with ${Object.keys(mutations).join(' and ') || 'no mutations'} from the start`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    startRun(seed);
    Object.assign(Player.mut, mutations);
    let time = 0;
    let before = '';
    let changed = 0;
    while (Game.state !== 'end') {
      simulate(1, () => {
        time += FRAME;
        t.mock.timers.tick(1000 * FRAME);
        play();
        const where = `sector ${Game.sector + 1}, wave ${Game.wave + 1}, after ${Math.round(time)} s`;
        for (const robot of Game.enemies) if (!robot.removed) check(robot, where);
      });
      const now = [Game.state, Game.phase, Game.sector, Game.wave, Game.queue.length, ...living().map((e) => e.hp)].join();
      if (now !== before) changed = time;
      before = now;
      assert.ok(time - changed < 40, `nothing has changed for 40 s in ${Game.phase}, sector ${Game.sector + 1}, wave ${Game.wave + 1}`);
    }
    assert.equal(Game.sector, 3);
    t.diagnostic(`${Math.round(time)} s of play, ${Game.stats.kills} robots`);
  });
