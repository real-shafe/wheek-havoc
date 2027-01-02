// Text that floats in the world: damage numbers, comic words and what the robots say.
import { rand, pick } from '../math.js';
import { _v1 } from '../vectors.js';
import { BARKS } from '../config/enemies.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';
import { Hud } from './hud.js';
import { Player } from '../player/player.js';
import { Game } from '../game/game.js';

export function floatText(pos, str, cls = 'dmg', o = {}) {
  return FX.text.spawn(pos, str, cls, o);
}

export function damageNumber(e, dmg, crit, color) {
  if (!dmg || dmg < 0.5) return;
  Game.stats.damage += dmg;
  const p = e.center.clone().add(_v1.set(rand(-0.4, 0.4), (e.def.fly ? 0.5 : e.def.h * 0.45) + rand(0, 0.3), rand(-0.4, 0.4)));
  floatText(p, String(Math.round(dmg)), crit ? 'crit' : 'dmg', { color, scale: 0.85 + Math.min(0.7, dmg / 80), life: crit ? 0.9 : 0.7 });
  Hud.hitmark(crit);
}

export function bark(e, title = false) {
  if (!title && (Game.barkT > 0 || e.pos.distanceTo(Player.pos) < 3)) return;
  Game.barkT = 4;
  const lines = BARKS[e.type];
  if (!lines) return;
  floatText(e.center, pick(lines), 'bark', { follow: e, fy: (e.def.fly ? 0.7 : e.def.h) + 0.66, life: 1.55, rot: 0, vy: 0 });
  if (Sound.ctx) Sound.babble();
}

export function bossBark(str) {
  if (Game.boss) {
    floatText(Game.boss.center, str, 'bossbark', { follow: Game.boss, fy: 4.6, life: 1.6, rot: rand(-4, 4), vy: 0 });
    Sound.babble();
  }
}
