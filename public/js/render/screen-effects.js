// Full-screen effects: colour fringes, damage and heal flashes, tints and the miniature blur.
import * as THREE from 'three';
import { damp } from '../math.js';
import { _c1 } from '../vectors.js';
import { reducedMotion } from '../device.js';
import { bloomPass, finalPass } from './passes.js';
import { FX } from './fx.js';
import { CameraRig } from './camera-rig.js';
import { Player } from '../player/player.js';
import { Game } from '../game/game.js';

export const Screen = {
  chroma: 0,
  dmgFlash: 0,
  radial: 0,
  flashAmt: 0,
  flashCol: new THREE.Color(),

  flash(color, amt) {
    this.flashCol.set(color);
    this.flashAmt = Math.max(this.flashAmt, amt);
  },
  // Writes the effects into the final shader. `quality` is the graphics level, 0 to 2.
  update(rdt, quality) {
    const P = Player,
      u = finalPass.uniforms;
    this.chroma = damp(this.chroma, 0, 6, rdt);
    this.dmgFlash = damp(this.dmgFlash, 0, 4, rdt);
    this.radial = damp(this.radial, 0, 5, rdt);
    this.flashAmt = damp(this.flashAmt, 0, 7, rdt);
    u.uTime.value = FX.time;
    bloomPass.strength = Game.state === 'title' || Game.state === 'intro' ? 0.38 : 0.32;
    u.uChroma.value = this.chroma + (P.vials.chrono > 0 ? 0.6 : 0);
    u.uDmg.value = this.dmgFlash * 0.75;
    const low = P.hp / P.maxHp;
    u.uLow.value =
      Game.state === 'play' && low < 0.3 ? (0.25 + Math.sin(FX.time * 7) * 0.2) * (1 - low / 0.3) : Game.state === 'dying' ? 0.8 : 0;
    u.uRadial.value = this.radial + (P.vials.zoomies > 0 && Math.hypot(P.vel.x, P.vel.z) > 8 ? 0.7 : 0) + (P.flopping ? 0.8 : 0);
    let tint = null,
      amt = 0;
    if (P.vials.chrono > 0) {
      tint = 0xb69bff;
      amt = 0.38;
    } else if (P.vials.laser > 0) {
      tint = 0xff4fa3;
      amt = 0.14;
    } else if (P.vials.whey > 0) {
      tint = 0xffa65c;
      amt = 0.12;
    } else if (P.vials.wings > 0) {
      tint = 0xffe98a;
      amt = 0.12;
    } else if (P.vials.tesla > 0) {
      tint = 0xd4ff4a;
      amt = 0.08;
    } else if (P.vials.zoomies > 0) {
      tint = 0x6fe3ff;
      amt = 0.1;
    } else if (P.vials.popcorn > 0) {
      tint = 0xfff1c9;
      amt = 0.08;
    }
    if (tint) u.uTint.value.lerp(_c1.set(tint), Math.min(1, rdt * 5));
    u.uTintAmt.value = damp(u.uTintAmt.value, amt, 4, rdt);
    u.uSat.value = damp(
      u.uSat.value,
      P.vials.chrono > 0 ? 0.58 : Game.state === 'dying' || Game.state === 'end' ? 0.38 : Game.state === 'title' ? 1.24 : 1.18,
      4,
      rdt,
    );
    u.uVig.value = Game.state === 'title' ? 0.58 : 0.45;
    u.uFlash.value = this.flashAmt * 0.6;
    u.uFlashCol.value.copy(this.flashCol);
    // Miniature diorama tilt-shift depth-of-field (keeps Subject 007 + combat ring sharp in 3rd-person!)
    const tiltEnabled = quality >= 1 && !reducedMotion.matches;
    const isThird = Game.state !== 'title' && CameraRig.mode === 'third';
    u.uTiltFocus.value = Game.state === 'title' ? 0.44 : isThird ? 0.38 : 0.52;
    u.uTiltBand.value = Game.state === 'title' ? 0.25 : isThird ? 0.24 : 0.22;
    u.uTiltAmt.value = damp(u.uTiltAmt.value, tiltEnabled ? (Game.state === 'title' ? 0.72 : isThird ? 0.72 : 0.65) : 0.0, 5, rdt);
  },
};
