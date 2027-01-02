// Pausing and resuming.
import { MUTATIONS } from '../config/upgrades.js';
import { $ } from './dom.js';
import { Sound } from '../audio/sound.js';
import { clearInput } from '../input/state.js';
import { Player } from '../player/player.js';
import { Game } from '../game/game.js';
import { requestLock, exitLock } from '../input/pointer-lock.js';

export function pauseGame() {
  if (Game.state !== 'play') return;
  Game.state = 'pause';
  exitLock();
  clearInput();
  Sound.laserOn(false);
  const muts = Object.entries(Player.mut)
    .map(([k, n]) => {
      const m = MUTATIONS.find((x) => x.id === k);
      return m ? `${m.name}${n > 1 ? ' ×' + n : ''}` : '';
    })
    .filter(Boolean);
  $('pauseMuts').textContent = muts.length ? 'Mutations: ' + muts.join(' · ') : 'Mutations: none yet.';
  $('pause').classList.remove('hidden');
  Sound.muffle(true);
}

export function resumeGame() {
  if (Game.state !== 'pause' || !$('settingsPanel').classList.contains('hidden')) return;
  $('pause').classList.add('hidden');
  Sound.muffle(false);
  Game.state = 'play';
  requestLock();
}
