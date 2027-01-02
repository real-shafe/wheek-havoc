// The arena of the current sector: walls, doors, furniture and everything in it that moves.
import * as THREE from 'three';
import { SECTORS } from '../config/arena.js';
import { scene, hemi, sun, rim, alarmLights } from '../render/scene.js';
import { geo } from '../render/meshes.js';
import { consolidate } from '../render/merge.js';
import { collision } from './collision.js';
import { buildRoom } from './room.js';
import { buildExit, updateExit } from './exit.js';
import { furnish } from './furnish.js';
import { Game } from '../game/game.js';

export const World = {
  ...collision,
  group: null,
  sector: 0,
  tankSpots: [],
  exitDoor: null,
  beacons: [],
  liquidMeshes: [],
  fans: [],

  build(sectorIdx) {
    if (this.group) {
      scene.remove(this.group);
      this.group.traverse((o) => {
        if (o.geometry && !Object.values(geo).includes(o.geometry)) o.geometry.dispose();
      });
    }
    const S = SECTORS[sectorIdx];
    this.sector = sectorIdx;
    this.colliders = [];
    this.beacons = [];
    this.liquidMeshes = [];
    this.fans = [];
    this.exitOpen = false;
    const g = (this.group = new THREE.Group());
    scene.add(g);
    scene.fog.color.setHex(S.fog);
    scene.background.setHex(S.fog);
    hemi.color.setHex(S.sky);
    hemi.groundColor.setHex(S.ground);
    sun.color.setHex(S.sun);
    rim.color.setHex(S.rim);

    buildRoom(this, S, sectorIdx);
    buildExit(this, sectorIdx);
    furnish(this, S, sectorIdx);
    this.bake();
  },
  // Merge everything that never moves into a handful of draw calls.
  bake() {
    const dyn = new Set();
    this.liquidMeshes.forEach((m) => dyn.add(m));
    this.fans.forEach((f) => f.traverse((o) => dyn.add(o)));
    this.beacons.forEach((b) => {
      dyn.add(b.dome);
      dyn.add(b.beam);
    });
    const d = this.exitDoor;
    d.left.traverse((o) => dyn.add(o));
    d.right.traverse((o) => dyn.add(o));
    dyn.add(d.light);
    dyn.add(d.sign);
    dyn.add(d.glow);
    consolidate(
      this.group,
      (o) => dyn.has(o) || (o.material.transparent && o.material.depthWrite === false && o.material.blending === THREE.AdditiveBlending),
    );
  },
  update(dt, time) {
    for (const b of this.beacons) {
      const on = Game.alarm;
      b.beam.visible = on;
      b.beam.rotation.z = Math.sin(time * 3 + b.phase) * 0.9;
      b.beam.rotation.x = Math.cos(time * 3 + b.phase) * 0.9;
      b.dome.material.color.setRGB(on ? 2.5 + Math.sin(time * 10) * 1.5 : 0.5, on ? 0.1 : 0.05, on ? 0.1 : 0.05);
    }
    alarmLights.forEach((l, i) => {
      l.intensity = Game.alarm ? 40 + Math.sin(time * 6 + i * 2) * 35 : 0;
    });
    for (const l of this.liquidMeshes) l.scale.y += Math.sin(time * 2 + l.position.x) * 0.0005;
    for (const f of this.fans) f.rotation.y += dt * 7.5;
    updateExit(this, dt, time);
  },
};
