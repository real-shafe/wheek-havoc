// Graphics level and resolution. On "auto" they follow the frame rate.
import { SAVE } from '../save.js';
import { canvas } from '../ui/dom.js';
import { camera, vmCamera, sun } from './scene.js';
import { renderer } from './renderer.js';
import { bloomPass, finalPass } from './passes.js';
import { composer, antiAlias } from './postprocessing.js';

export const Quality = {
  pr: Math.min(devicePixelRatio || 1, 1.5),
  frameTimes: [],
  lastAdjust: 0,
  level: 2,
  apply() {
    const q = SAVE.settings.quality;
    if (q === 'low') this.level = 0;
    else if (q === 'high') this.level = 2;
    renderer.shadowMap.enabled = this.level >= 1;
    sun.castShadow = this.level >= 1;
    bloomPass.enabled = this.level >= 1;
    antiAlias.enabled = this.level === 2;
    resize();
  },
  sample(dt) {
    if (SAVE.settings.quality !== 'auto') return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 90) this.frameTimes.shift();
    const t = performance.now();
    if (t - this.lastAdjust < 2500 || this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    if (avg > 0.024 && this.pr > 0.8) {
      this.pr = Math.max(0.8, this.pr - 0.15);
      this.lastAdjust = t;
      resize();
    } else if (avg > 0.03 && this.level > 0) {
      this.level--;
      this.lastAdjust = t;
      this.apply();
    } else if (avg > 0.033 && this.pr > 0.6) {
      this.pr = Math.max(0.6, this.pr - 0.1);
      this.lastAdjust = t;
      resize();
    } else if (avg < 0.0135 && this.pr < Math.min(devicePixelRatio || 1, 1.5)) {
      this.pr = Math.min(Math.min(devicePixelRatio || 1, 1.5), this.pr + 0.1);
      this.lastAdjust = t;
      resize();
    }
  },
};

export function resize() {
  const w = innerWidth,
    h = innerHeight;
  const pr = SAVE.settings.quality === 'low' ? Math.min(Quality.pr, 0.85) : Quality.pr;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  antiAlias.uniforms.resolution.value.set(1 / canvas.width, 1 / canvas.height);
  finalPass.uniforms.uRes.value.set(Math.max(1, canvas.width), Math.max(1, canvas.height));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  vmCamera.aspect = w / h;
  // keep paws framed on tall/narrow screens
  vmCamera.fov = w / h < 1 ? 67 : 58;
  vmCamera.updateProjectionMatrix();
}
