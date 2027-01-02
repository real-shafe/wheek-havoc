// How a run goes: which robots come, when a wave is over, and the way from sector 01 to the boss and out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startRun, playUntil, living } from './game.mjs';
import { SAVE } from '../../public/js/save.js';
import { WAVES } from '../../public/js/config/waves.js';
import { HALF } from '../../public/js/config/arena.js';
import { Game } from '../../public/js/game/game.js';
import { simulate } from '../../public/js/game/clock.js';
import { startWave } from '../../public/js/game/waves.js';
import { pickCard } from '../../public/js/ui/cards.js';
import { Player } from '../../public/js/player/player.js';

const count = (list) => list.reduce((sum, type) => ({ ...sum, [type]: (sum[type] || 0) + 1 }), {});
const killAll = () => living().forEach((e) => e.state !== 'drop' && e.damage(1e5));

test('each wave brings the robots it announces, and never opens with a brute', () => {
  startRun();
  WAVES.forEach((waves, sector) =>
    waves.forEach((robots, wave) => {
      if (robots.boss) return;
      Game.sector = sector;
      startWave(wave);
      const queued = count(Game.queue);
      // The first three stand in the lab from the title screen on.
      if (!sector && !wave) for (const e of living()) queued[e.type]++;
      assert.deepEqual(queued, robots, `sector ${sector + 1}, wave ${wave + 1}`);
      assert.notEqual(Game.queue[0], 'brute');
    }),
  );
});

test('a wave ends when its last robot falls, and not before', () => {
  startRun();
  playUntil(() => Game.phase === 'fight');
  Game.queue = [];
  Player.hp = Player.maxHp = 1e6;
  const [last, ...others] = living();
  others.forEach((e) => e.damage(1e5));
  simulate(5);
  assert.equal(Game.phase, 'fight');
  last.damage(1e5);
  simulate(0.1);
  assert.equal(Game.phase, 'cleared');
});

test('mutations earned in a wave are picked after it, one by one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  startRun();
  playUntil(() => Game.phase === 'fight');
  Game.queue = [];
  Game.pending = 2;
  killAll();
  playUntil(() => Game.state === 'cards');
  const offered = Game.choices.map((m) => m.id);
  assert.equal(new Set(offered).size, 3);
  pickCard(1);
  assert.equal(Player.mut[offered[1]], 1);
  assert.equal(Game.state, 'cards', 'one more to pick');
  t.mock.timers.tick(200);
  pickCard(0);
  assert.deepEqual([Game.state, Game.phase, Game.pending], ['play', 'countdown', 0]);
});

test('the run goes through four sectors, past the boss and out', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = { ...SAVE };
  startRun(2);
  const visited = new Set();
  let boss = false;
  for (let i = 0; i < 1400 && Game.state !== 'end'; i++) {
    visited.add(`${Game.sector + 1}.${Game.wave + 1}`);
    boss ||= Game.phase === 'boss';
    t.mock.timers.tick(200);
    if (Game.state === 'cards') pickCard(0);
    if (Game.phase === 'pre_breach') Player.pos.set(0, 0, 8 - HALF);
    if (Game.phase === 'exit') Player.pos.set(0, 0, -HALF - 4);
    killAll();
    simulate(0.2);
  }
  assert.deepEqual([...visited], ['1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '3.1', '3.2', '3.3', '4.1']);
  assert.equal(boss, true);
  assert.equal(Game.state, 'end');
  assert.equal(SAVE.wins, before.wins + 1);
  assert.ok(SAVE.seeds > before.seeds);
  assert.equal(SAVE.bestSector, 4);
});

test('dying ends the run and banks its seeds', () => {
  const { seeds, wins } = SAVE;
  startRun();
  Game.runSeeds = 12;
  Player.hurt(1e5);
  simulate(3);
  assert.deepEqual([Game.state, SAVE.seeds, SAVE.wins], ['end', seeds + 12, wins]);
  startRun();
  assert.deepEqual([Game.sector, Game.runSeeds, Player.hp, living().length], [0, 0, Player.maxHp, 3], 'the next run starts clean');
});
