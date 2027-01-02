// The screen after a run.
import { fmtTime } from '../math.js';
import { $ } from './dom.js';
import { Game } from '../game/game.js';

export function showEnd(won, seeds) {
  $('endKick').textContent = won ? 'ESCAPE COMPLETE' : 'RUN ENDED';
  $('endTitle').innerHTML = won ? 'ESCAPED THE <span>LAB.</span>' : 'BACK TO THE <span>CAGE.</span>';
  $('endCopy').textContent = won ? 'All four sectors cleared. Seeds banked.' : 'Recaptured. Your collected seeds have been banked.';
  $('runStats').innerHTML = [
    [fmtTime(Game.time), 'TIME AT LARGE'],
    [Game.stats.kills, 'ROBOTS RETIRED'],
    [Game.stats.bestCombo, 'BEST COMBO'],
    [`+${seeds}`, 'SEEDS BANKED'],
  ]
    .map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`)
    .join('');
  $('end').classList.remove('hidden');
}
