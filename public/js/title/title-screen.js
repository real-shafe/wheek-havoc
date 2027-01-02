// The title screen: Subject 007 on the scale, with the first robots waiting behind.
import { reducedMotion } from '../device.js';
import { SAVE } from '../save.js';
import { HALF } from '../config/arena.js';
import { $ } from '../ui/dom.js';
import { scene, camera } from '../render/scene.js';
import { Sound } from '../audio/sound.js';
import { Music } from '../audio/music.js';
import { clearInput } from '../input/state.js';
import { World } from '../world/world.js';
import { FX } from '../render/fx.js';
import { Paws } from '../render/paws.js';
import { buildPig, animatePig } from '../render/pig.js';
import { Hud } from '../ui/hud.js';
import { Enemy } from '../entities/enemy.js';
import { Player } from '../player/player.js';
import { makeChamber, lightSet } from './chamber.js';
import { Game } from '../game/game.js';
import { smooth, clamp } from '../math.js';

export const Title = {
  bots: [],
  t: 0,
  chamber: null,
  introT: 0,
  startFov: 0,
  startOffset: [0, 0],
  startPos: null, // the camera when a run starts

  show() {
    Game.state = 'title';
    Game.clearEntities();
    clearInput();
    Game.vacuum = false;
    Hud.hintShowing = false;
    Hud.hints.length = 0;
    Hud.hintT = 0;
    $('objective').classList.add('hidden');
    World.build(0);
    if (!Game.pig) {
      Game.pig = buildPig();
      this.chamber = makeChamber();
      scene.add(this.chamber);
    }
    this.chamber.visible = true;
    World.group.visible = false;
    lightSet(true);
    scene.add(Game.pig);
    Game.pig.scale.setScalar(1);
    Game.pig.userData.shadow.visible = true;
    Game.pig.position.set(0, 0.62, HALF - 6.04);
    Game.pig.rotation.y = Math.PI - 0.42;
    Game.pig.visible = true;
    const pk = Game.pig.userData.poke;
    if (pk) {
      pk.t = 0;
      pk.holdT = 0;
      pk.scootX = pk.scootZ = pk.gx = pk.gz = pk.sx0 = pk.sz0 = 0;
    }
    this.t = 0;
    this.frame(0);
    animatePig(Game.pig, 0, 0);
    this.bots = [];
    for (const [type, x, z, variant] of [
      ['tech', -2.59, HALF - 2.38, 0],
      ['tech', 4.6, HALF - 2.32, 3],
      ['intern', 1.99, HALF - 2.36, 1],
      ['drone', 2.85, HALF - 4.2, 0],
    ]) {
      const e = new Enemy(type, x, z, { walkIn: true, variant });
      if (type === 'drone') e.pos.y = 2.85;
      e.group.visible = type === 'drone';
      this.bots.push(e);
    }
    Paws.root.visible = false;
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    $('title').classList.remove('hidden');
    ['end', 'pause', 'cards', 'shop', 'settingsPanel', 'clickLock'].forEach((id) => $(id).classList.add('hidden'));
    Game.alarm = false;
    Music.setIntensity(0);
    Sound.muffle(false);
    this.renderStats();
    Player.reset();
    FX.reset();
  },
  leave() {
    this.introT = 0;
    this.startFov = camera.fov;
    this.startOffset = camera.projectionMatrix.elements.slice(8, 10);
    this.startPos = camera.position.clone();
    document.body.style.cursor = '';
    $('title').classList.add('hidden');
  },
  // A quick lens push and shutter cut avoids rotating through the hero mesh. Returns true when it is over.
  updateIntro(rdt) {
    this.introT += rdt;
    const k = reducedMotion.matches ? 1 : smooth(clamp(this.introT / 0.44, 0, 1));
    animatePig(Game.pig, rdt, (this.t += rdt));
    camera.position.copy(this.startPos);
    camera.position.z += 1.15 * k;
    camera.fov = this.startFov * (1 - 0.19 * k);
    this.offsetLens(-this.startOffset[0] * (1 - k), -this.startOffset[1] * (1 - k));
    const curtain = $('fade');
    curtain.style.transition = 'none';
    curtain.style.opacity = smooth(clamp((k - 0.38) / 0.48, 0, 1));
    if (k < 1) return false;
    camera.rotation.set(0, 0, 0);
    camera.fov = SAVE.settings.fov;
    camera.updateProjectionMatrix();
    curtain.classList.add('intro');
    curtain.style.opacity = '';
    curtain.style.transition = '';
    return true;
  },
  renderStats() {
    $('titleStats').innerHTML =
      `<span><b>${SAVE.seeds}</b> SEEDS</span><span><b>${SAVE.runs}</b> ATTEMPTS</span><span><b>${SAVE.wins}</b> ESCAPES</span>`;
  },
  frame(t) {
    const aspect = innerWidth / innerHeight;
    const portrait = aspect <= 1.08;
    const target = Game.pig.position;
    camera.position.set(target.x + Math.sin(t * 0.35) * 0.12, 2.28 + Math.sin(t * 0.52) * 0.05, target.z - 5.65);
    camera.lookAt(target.x, 1.32, target.z);
    // Off-axis lens keeps the character round, including on ultrawide displays.
    const height = portrait ? Math.max(6.2, 3.4 / aspect) : Math.max(4.15, 5.2 / aspect);
    camera.fov = (2 * Math.atan(height / 10.5) * 180) / Math.PI;
    this.offsetLens(portrait ? 0 : 0.455, portrait ? 0.56 : 0.035);
  },
  offsetLens(x, y) {
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -x;
    camera.projectionMatrix.elements[9] = -y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  },
  update(rdt) {
    const t = (this.t += reducedMotion.matches ? 0 : rdt);
    animatePig(Game.pig, rdt, t);
    this.frame(t);
    if (this.chamber && this.chamber.userData.barMat) {
      const p = 0.95 + Math.sin(t * 3.4) * 0.42;
      this.chamber.userData.barMat.color.setRGB(p * 1.4, p * 0.3, p * 0.42);
    }
    for (const e of this.bots) {
      e.yaw = Math.atan2(camera.position.x - e.pos.x, camera.position.z - e.pos.z);
      e.group.rotation.y = e.yaw;
      if (e.def.fly) {
        e.group.visible = camera.aspect > 1.35;
        e.pos.y = 2.62 + Math.sin(t * 2.4) * 0.14;
        if (e.parts.wings)
          e.parts.wings.forEach(({ w, s }) => {
            w.rotation.z = s * (0.22 + Math.sin(t * 44) * 0.5);
          });
      } else e.animateBiped(rdt, 0, false);
    }
  },
};
