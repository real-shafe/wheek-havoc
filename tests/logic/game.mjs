// Starts the game without a browser, for the tests in this folder.
import assert from 'node:assert/strict';
import { seedRandom } from './fake-browser.mjs';
import { Title } from '../../public/js/title/title-screen.js';
import { simulate } from '../../public/js/game/clock.js';
import { Game } from '../../public/js/game/game.js';

Game.init();

// Starts a run from the title screen and plays until the first wave stands in front of the player.
export function startRun(seed = 1) {
  seedRandom(seed);
  Title.show();
  Game.startRun();
  simulate(1);
  assert.equal(Game.state, 'play');
}

// Plays until something is the case, and fails if that takes too long.
export function playUntil(condition, limit = 30) {
  for (let time = 0; time < limit; time += 0.1) {
    if (condition()) return;
    simulate(0.1);
  }
  assert.fail(`Waited ${limit} s for ${condition}`);
}

export const living = () => Game.enemies.filter((e) => !e.dead);
