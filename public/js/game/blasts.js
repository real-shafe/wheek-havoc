// Damage to everything within a radius.
import * as THREE from 'three';
import { rand, dist2 } from '../math.js';
import { _v1, _v2 } from '../vectors.js';
import { Sound } from '../audio/sound.js';
import { FX } from '../render/fx.js';
import { damageNumber } from '../ui/callouts.js';
import { Player } from '../player/player.js';
import { addCombo } from './rewards.js';
import { Game } from './game.js';

export function explosion(pos, radius, dmg, o = {}) {
  const col = o.color || 0xff7a2a;
  if (!o.popcorn) {
    FX.blast(pos.x, pos.y, pos.z, col, radius * (o.small ? 0.5 : 0.7), 0.32);
    FX.sparkBurst(pos, col, o.small ? 12 : 30, 14, 0.07);
    FX.puff(pos, o.cryo ? 0xd8f8ff : 0x2f3436, o.small ? 4 : 12, o.small ? 0.5 : 0.9, 4, 1.1);
    if (!o.flop) FX.debris(pos, null, o.small ? 3 : 10, o.cryo ? [0x8ef7ff, 0xe8f9ff, 0x2ea8f0] : [0xd8302b, 0x9aa6aa, 0x333333], 12);
    if (!o.flop) FX.decal(pos.x, pos.z, o.cryo ? 0x62d4ff : 0x0d0d0d, radius * 0.8);
    FX.light(pos, col, o.big ? 220 : 90, 0.3, radius * 4);
    FX.shake(o.big ? 0.65 : o.small ? 0.2 : 0.35);
    if (!o.flop) Sound.explosion(o.big ? 1.3 : 0.7);
  } else {
    FX.sparkBurst(pos, 0xfff4d8, 8, 8);
    Sound.pop();
    FX.shake(0.12);
  }
  FX.ring(pos.x, Math.max(0.08, pos.y - 0.25), pos.z, col, radius * 1.05, 0.4);
  if (o.flop) FX.dust(pos.x, pos.z, 20, radius * 0.6);
  if (!o.noEnemies)
    for (const e of Game.enemies) {
      if (e.removed || e === o.fromEnemy) continue;
      const d = e.center.distanceTo(pos) - e.def.r;
      if (d > radius) continue;
      const fall = 1 - (Math.max(0, d) / radius) * 0.5;
      const dir = new THREE.Vector3(e.pos.x - pos.x, 0, e.pos.z - pos.z);
      if (dir.lengthSq() < 0.01) dir.set(rand(-1, 1), 0, rand(-1, 1));
      dir.normalize();
      const dealt = e.damage(dmg * fall, {
        dir,
        knock: 14 * fall,
        up: (o.launch || 9) * fall,
        heavy: true,
        launch: true,
        stun: o.cryo ? 1.5 : 0,
      });
      if (o.cryo && !e.dead) {
        e.chill = Math.max(e.chill, 3.5);
        e.ensureStars();
      }
      if (dealt) damageNumber(e, dealt, false, o.cryo ? '#6ceeff' : '#ff8a1f');
      if (o.flop || o.popcorn) addCombo();
    }
  for (const t of Game.tanks)
    if (!t.exploded && t.center.distanceTo(pos) < radius + 0.5 && t.state !== 'flying') {
      _v1.set(t.pos.x - pos.x, 0, t.pos.z - pos.z).normalize();
      t.ignite(_v1, 10);
      t.fuse = 0.15;
    }
  if (!o.noPlayer && !Player.dead) {
    const d = _v1.set(Player.pos.x, Player.pos.y + 0.8, Player.pos.z).distanceTo(pos);
    if (d < radius * 0.85) Player.hurt(o.big ? 18 : dmg, null, 10, _v2.set(Player.pos.x - pos.x, 0, Player.pos.z - pos.z).normalize());
  }
}

export function slamWave(x, z, r, dmg, color) {
  FX.ring(x, 0.1, z, color, r, 0.4);
  FX.dust(x, z, 14, r * 0.5);
  if (dist2(Player.pos.x, Player.pos.z, x, z) < r && Player.pos.y < 0.6 + Player.ground)
    Player.hurt(dmg, null, 9, _v1.set(Player.pos.x - x, 0, Player.pos.z - z).normalize());
}
