// Saved progress. Players have saves from earlier versions, so these keep loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import './fake-browser.mjs';

const KEY = 'wheek-havoc-3d-v1';
let visits = 0;
// The save is read once, when the module loads, so every visit needs a fresh copy of it.
const visit = (stored) => {
  if (stored !== undefined) localStorage.setItem(KEY, stored);
  return import(`../../public/js/save.js?visit=${++visits}`);
};

test('a first visit starts from nothing', async () => {
  const { SAVE } = await visit();
  assert.deepEqual([SAVE.seeds, SAVE.runs, SAVE.wins, SAVE.settings.quality], [0, 0, 0, 'auto']);
});

test('an older save keeps its progress and gains the newer fields', async () => {
  const { SAVE } = await visit('{"seeds":120,"runs":9,"wins":2,"hints":["punch"],"perks":{"fluff":3},"settings":{"vol":0.2}}');
  assert.deepEqual([SAVE.seeds, SAVE.runs, SAVE.wins, SAVE.hints], [120, 9, 2, ['punch']]);
  assert.deepEqual(SAVE.perks, { fluff: 3, bite: 0, nerves: 0, whiskers: 0, headstart: 0 });
  assert.equal(SAVE.settings.vol, 0.2);
  assert.equal(SAVE.settings.fov, 84);
  assert.equal(SAVE.bestKills, 0);
});

test('progress is there on the next visit', async () => {
  const first = await visit('{"seeds":5}');
  first.SAVE.seeds = 77;
  first.SAVE.perks.bite = 1;
  first.persist();
  const { SAVE } = await visit();
  assert.deepEqual([SAVE.seeds, SAVE.perks.bite], [77, 1]);
});

test('an unreadable save does not stop the game', async () => {
  for (const broken of ['', 'null', '{"seeds":', '[]', '3']) {
    const { SAVE } = await visit(broken);
    assert.deepEqual([SAVE.seeds, SAVE.perks.fluff, SAVE.settings.sens], [0, 0, 1], `saved as ${broken}`);
  }
});

test('blocked storage does not stop the game', async (t) => {
  const blocked = () => {
    throw new Error('blocked');
  };
  t.mock.method(localStorage, 'getItem', blocked);
  t.mock.method(localStorage, 'setItem', blocked);
  const { SAVE, persist } = await visit();
  persist();
  assert.equal(SAVE.seeds, 0);
});
