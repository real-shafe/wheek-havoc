// The first- and third-person cameras, with bob, recoil and shake.
import { clamp, damp } from '../math.js';
import { _v1, _v2, _v3 } from '../vectors.js';
import { SAVE } from '../save.js';
import { $ } from '../ui/dom.js';
import { camera } from './scene.js';
import { Sound } from '../audio/sound.js';
import { World } from '../world/world.js';
import { FX } from './fx.js';
import { Paws } from './paws.js';
import { animatePigPlay } from './pig.js';
import { Player } from '../player/player.js';
import { Game } from '../game/game.js';

export const CameraRig = {
  mode: 'first',
  dist: 4.4,

  setMode(mode) {
    this.mode = mode === 'third' ? 'third' : 'first';
    this.apply();
  },
  toggle() {
    this.setMode(this.mode === 'first' ? 'third' : 'first');
    Sound.uiClick();
  },
  apply() {
    const third = this.mode === 'third';
    if (Game.state === 'play' || Game.state === 'intro' || Game.state === 'dying' || Game.state === 'pause') {
      if (Game.pig) Game.pig.visible = third;
      Paws.root.visible = !third;
    }
    const lbl = $('camLbl');
    if (lbl) lbl.textContent = third ? '3RD DIORAMA' : '1ST PERSON';
  },
  update(rdt) {
    const P = Player;
    FX.trauma = Math.max(0, FX.trauma - rdt * 1.7);
    const sh = FX.trauma * FX.trauma,
      t = FX.time;
    const n1 = Math.sin(t * 37.3) * 0.6 + Math.sin(t * 21.1 + 1.7) * 0.4;
    const n2 = Math.sin(t * 33.7 + 2.1) * 0.6 + Math.sin(t * 25.9 + 0.3) * 0.4;
    const n3 = Math.sin(t * 29.3 + 4.2) * 0.6 + Math.sin(t * 19.7 + 2.9) * 0.4;
    FX.kick.pitch = damp(FX.kick.pitch, 0, 14, rdt);
    FX.kick.yaw = damp(FX.kick.yaw, 0, 14, rdt);
    FX.kick.roll = damp(FX.kick.roll, 0, 10, rdt);
    FX.fovKick = damp(FX.fovKick, 0, 5, rdt);
    P.landDip = damp(P.landDip, 0, 9, rdt);
    const hsp = Math.hypot(P.vel.x, P.vel.z),
      moving = P.onGround && hsp > 1;
    const bobAmp = moving ? Math.min(1, hsp / 8.6) * (P.giant > 0.5 ? 0.085 : 0.023) * SAVE.settings.shake : 0;
    const bobY = Math.sin(P.bobT * (P.giant > 0.5 ? 1.85 : 5.8)) * bobAmp;
    const rightX = Math.cos(P.yaw),
      rightZ = -Math.sin(P.yaw);
    const lat = (P.vel.x * rightX + P.vel.z * rightZ) / 9;
    const strafeRoll = -clamp(lat, -1, 1) * 0.018 * SAVE.settings.shake;
    if (this.mode === 'third' && Game.pig) {
      animatePigPlay(Game.pig, rdt || 0.016, t, P);
      const wantDist = 3.85 + P.giant * 2.8;
      const pitch = clamp(P.pitch, -0.68, 0.55);
      // Slight 3/4 over-the-shoulder offset so you see Subject 007's cute ear/cheek/paws instead of straight-on butt!
      const pivot = _v1.set(P.pos.x + rightX * 0.42, P.pos.y + 0.98 + P.giant * 1.0, P.pos.z + rightZ * 0.42);
      const back = _v2.set(Math.sin(P.yaw) * Math.cos(pitch), 0.34 - Math.sin(pitch) * 0.72, Math.cos(P.yaw) * Math.cos(pitch)).normalize();
      const maxD = Math.max(1.3, World.raycast(pivot, back, wantDist) - 0.4);
      this.dist = damp(this.dist, Math.min(wantDist, maxD), rdt ? 14 : 999, rdt || 0.016);
      camera.position.copy(pivot).addScaledVector(back, this.dist);
      camera.position.x += sh * 0.14 * n2;
      camera.position.y = Math.max(0.5, camera.position.y + sh * 0.14 * n1);
      camera.position.z += sh * 0.14 * n3;
      const fwd = P.forward(_v3);
      const lookTarget = _v2.set(P.pos.x, P.pos.y + P.eye, P.pos.z).addScaledVector(fwd, 18);
      camera.lookAt(lookTarget);
      if (camera.near !== 0.28) {
        camera.near = 0.28;
        camera.updateProjectionMatrix();
      }
      let fov = Math.max(48, SAVE.settings.fov - 14) + FX.fovKick + (P.vials.zoomies > 0 ? 10 : 0) + P.giant * 4;
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = damp(camera.fov, fov, 10, rdt || 0.016);
        camera.updateProjectionMatrix();
      }
    } else {
      if (camera.near !== 0.05) {
        camera.near = 0.05;
        camera.updateProjectionMatrix();
      }
      camera.position.set(P.pos.x + sh * 0.12 * n2, P.pos.y + P.eye + bobY - P.landDip + sh * 0.12 * n1, P.pos.z + sh * 0.12 * n3);
      camera.rotation.set(
        P.pitch + FX.kick.pitch + sh * 0.045 * n2,
        P.yaw + FX.kick.yaw + sh * 0.045 * n1,
        strafeRoll + FX.kick.roll + sh * 0.06 * n3 + P.roll,
      );
      let fov = SAVE.settings.fov + FX.fovKick + (P.vials.zoomies > 0 ? 14 : 0) + P.giant * 6;
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = damp(camera.fov, fov, 10, rdt || 0.016);
        camera.updateProjectionMatrix();
      }
    }
  },
};
