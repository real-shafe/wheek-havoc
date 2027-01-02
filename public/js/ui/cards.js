// The mutation cards between waves.
import { randi } from '../math.js';
import { isTouch } from '../device.js';
import { MUTATIONS } from '../config/upgrades.js';
import { $ } from './dom.js';
import { Sound } from '../audio/sound.js';
import { clearInput } from '../input/state.js';
import { Screen } from '../render/screen-effects.js';
import { Hud } from './hud.js';
import { Player } from '../player/player.js';
import { afterCleared } from '../game/waves.js';
import { Game } from '../game/game.js';
import { requestLock, exitLock } from '../input/pointer-lock.js';

export function openCards() {
  Game.state = 'cards';
  exitLock();
  clearInput();
  const avail = MUTATIONS.filter((m) => (Player.mut[m.id] || 0) < m.max);
  const choices = [];
  const pool = avail.slice();
  while (choices.length < 3 && pool.length) choices.push(pool.splice(randi(0, pool.length - 1), 1)[0]);
  Game.choices = choices;
  const colors = {
    POWER: '#ff3d55',
    SPEED: '#6ff7ff',
    HEALTH: '#8dff4a',
    MOBILITY: '#6fe3ff',
    SUSTAIN: '#8dff4a',
    CHAOS: '#ff8a1f',
    SHOUT: '#ffd23f',
    VIALS: '#ff4fa3',
    SLAM: '#ffe2b0',
    UTILITY: '#b69bff',
    DEFENSE: '#9db8b0',
  };
  $('cardsSub').textContent =
    `UNAUTHORIZED EVOLUTION · LEVEL ${Game.level} · ${Game.pending > 1 ? Game.pending + ' PICKS WAITING · ' : ''}${isTouch ? 'TAP TO CHOOSE' : 'PRESS 1, 2 OR 3'}`;
  $('mutGrid').innerHTML = choices
    .map((m, i) => {
      const c = colors[m.kind] || '#ffd23f',
        owned = Player.mut[m.id] || 0;
      return `<button class="mut" data-i="${i}" style="--d:${i * 0.08}s;--r:${[-2, 1, 2.5][i]}deg">
      <span class="num">${i + 1}</span>
      <svg class="vialart" viewBox="0 0 40 64" aria-hidden="true"><path d="M14 4h12v10l-1 2v29c9 13-23 13-14 0V16l-1-2Z" fill="${c}" fill-opacity=".18" stroke="#170c07" stroke-width="2.5"/><path d="M12 32h16v14c6 9-22 9-16 0Z" fill="${c}" stroke="#170c07" stroke-width="2"/><path d="M11 4h18" stroke="#170c07" stroke-width="4" stroke-linecap="round"/></svg>
      <span class="kind" style="background:${c};color:#170c07">${m.kind}</span>
      <h3>${m.name}</h3><p>${m.desc}</p>
      <span class="stack">${owned ? `OWNED ${owned} / ${m.max}` : 'NEW MUTATION'}</span></button>`;
    })
    .join('');
  $('mutGrid')
    .querySelectorAll('.mut')
    .forEach((b) => {
      b.onclick = () => pickCard(+b.dataset.i);
      b.onmouseenter = () => Sound.uiHover();
    });
  $('cards').classList.remove('hidden');
  Sound.muffle(true);
}

export function pickCard(i) {
  const m = Game.choices && Game.choices[i];
  if (!m || Game.state !== 'cards') return;
  Player.mut[m.id] = (Player.mut[m.id] || 0) + 1;
  if (m.id === 'vitc') {
    Player.maxHp += 25;
    Player.heal(Player.maxHp * 0.5);
  }
  if (m.id === 'nerves') {
    Player.dashCharges = Player.dashMax;
    Hud.buildPips();
  }
  Game.choices = null;
  Game.pending--;
  Sound.vial();
  Screen.flash(0x8dff4a, 0.3);
  $('cards').classList.add('hidden');
  Sound.muffle(false);
  if (Game.pending > 0) {
    setTimeout(() => openCards(), 180);
    return;
  }
  Game.state = 'play';
  requestLock();
  Hud.announce(m.name.toUpperCase(), m.desc, '#8dff4a', 1.6);
  if (Game.phase === 'cleared') afterCleared();
}
