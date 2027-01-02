// What kills and hits earn: XP, levels, combos, seeds and drops.
import { pick } from '../math.js';
import { _v1, _v2, _v3 } from '../vectors.js';
import { KILL_WORDS } from '../config/enemies.js';
import { VIALS } from '../config/upgrades.js';
import { $ } from '../ui/dom.js';
import { camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { Screen } from '../render/screen-effects.js';
import { floatText } from '../ui/callouts.js';
import { Hud } from '../ui/hud.js';
import { Pickups } from '../entities/pickups.js';
import { Player } from '../player/player.js';
import { Game } from './game.js';

const COMBO_WORDS = [
  [10, '10 HIT COMBO!', '#ffd23f'],
  [20, '20 HIT COMBO!', '#8dff4a'],
  [35, 'UNSTOPPABLE!', '#ff8a1f'],
  [50, '50 HIT COMBO!', '#ff4fa3'],
  [80, 'MAXIMUM PERIL!', '#6ff7ff'],
];

export function onKill(e, o) {
  Game.stats.kills++;
  Game.runSeeds += e.def.seeds + Math.floor(Game.combo / 20);
  const c = e.center.clone();
  const xpVal = 1 + 0.15 * (Player.mut.magnet || 0);
  Pickups.pellet(c, e.def.xp, xpVal);
  if (e.type === 'brute') {
    Pickups.addIvPouch(c);
    Pickups.addLettuce(c);
    if (Math.random() < 0.5) Pickups.addVial(pick(Object.keys(VIALS)), e.pos.x, e.pos.z, false);
  } else if (e.type === 'tech' && Math.random() < 0.04) Pickups.addIvPouch(c);
  else if (Math.random() < 0.06) Pickups.addLettuce(c);
  if (Player.mut.fangs) Player.heal(3 * Player.mut.fangs);
  if (o.heavy || o.crit || Math.random() < 0.3)
    floatText(c.add(_v1.set(0, 0.9, 0)).clone(), pick(KILL_WORDS), 'word', {
      color: pick(['#ffd23f', '#fff3d6', '#ff4fa3', '#6ff7ff', '#8dff4a']),
      scale: o.heavy ? 1.12 : 1,
      ko: true,
    });
  Hud.hitmark(true);
}

export function addXp(v) {
  Game.xp += v;
  while (Game.xp >= Game.xpNext) {
    Game.xp -= Game.xpNext;
    Game.level++;
    Game.pending++;
    Game.xpNext = Math.round(Game.xpNext * 1.27 + 6);
    Sound.levelUp();
    $('lvl').classList.remove('pop');
    void $('lvl').offsetWidth;
    $('lvl').classList.add('pop');
    floatText(
      _v1
        .copy(camera.position)
        .add(Player.forward(_v2).multiplyScalar(3))
        .add(_v3.set(0, 0.6, 0))
        .clone(),
      'LEVEL UP!',
      'crit-word',
      { color: '#8dff4a', life: 1.2 },
    );
    Screen.flash(0x8dff4a, 0.25);
  }
}

export function addCombo() {
  Game.combo++;
  Game.comboT = 2.6;
  Game.stats.bestCombo = Math.max(Game.stats.bestCombo, Game.combo);
  const c = $('combo');
  c.classList.remove('bump');
  void c.offsetWidth;
  c.classList.add('bump');
  for (const [n, w, col] of COMBO_WORDS)
    if (Game.combo === n) {
      Hud.announce(w, `${n} hit combo · +${Math.floor(n / 10)} seeds`, col, 1.6);
      Game.runSeeds += Math.floor(n / 10);
      Sound.levelUp();
    }
}

export function resetCombo() {
  Game.combo = 0;
  Game.comboT = 0;
}
