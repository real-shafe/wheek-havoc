// Floating page text that follows points in the 3D scene.
import { rand, lerp, easeOutBack } from '../math.js';
import { _v1 } from '../vectors.js';
import { reducedMotion } from '../device.js';
import { camera } from './scene.js';

/* screen-space text: damage numbers, comic words, barks */
export class TextPool {
  constructor(layer) {
    this.layer = layer;
    this.items = [];
    this.free = [];
  }
  spawn(pos, text, cls = 'dmg', o = {}) {
    let el = this.free.pop();
    if (!el) {
      el = document.createElement('div');
      this.layer.appendChild(el);
    }
    el.className = 'ft ' + cls;
    el.textContent = text;
    el.style.display = 'block';
    if (o.color) el.style.setProperty('--c', o.color);
    else el.style.removeProperty('--c');
    const it = {
      el,
      pos: pos.clone(),
      vy: o.vy ?? 2.2,
      vx: o.vx ?? rand(-0.8, 0.8),
      life: o.life ?? 0.75,
      max: o.life ?? 0.75,
      rot: o.rot ?? rand(-12, 12),
      scale: o.scale ?? 1,
      follow: o.follow || null,
      fy: o.fy || 0,
    };
    // Keep one comic caption per impact. Every target still gets a damage number.
    it.caption = cls === 'word';
    if (o.impact || o.ko) {
      const active = this.items.find((item) => item.impact && item.max - item.life < 0.34);
      if (active) {
        if (o.ko) {
          active.ko = (active.ko || 0) + 1;
          active.el.textContent = active.ko > 1 ? active.ko + '× K.O.!' : text;
          active.life = active.max;
        }
        el.style.display = 'none';
        this.free.push(el);
        return active;
      }
      it.impact = true;
      it.ko = o.ko ? 1 : 0;
    }
    this.items.push(it);
    if (this.items.length > 60) this.kill(0);
    return it;
  }
  kill(i) {
    const it = this.items[i];
    it.el.style.display = 'none';
    this.free.push(it.el);
    this.items.splice(i, 1);
  }
  clear() {
    while (this.items.length) this.kill(0);
  }
  update(dt) {
    const w = innerWidth,
      h = innerHeight;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      if (it.life <= 0) {
        this.kill(i);
        continue;
      }
      if (it.follow && (it.follow.dead || it.follow.removed)) {
        this.kill(i);
        continue;
      }
      if (it.follow) {
        it.pos.copy(it.follow.pos);
        it.pos.y += it.fy;
      } else {
        it.pos.y += it.vy * dt;
        it.pos.x += it.vx * dt * 0.3;
        it.vy -= 3.5 * dt;
      }
      _v1.copy(it.pos).project(camera);
      if (_v1.z > 1 || _v1.z < -1) {
        it.el.style.opacity = 0;
        continue;
      }
      const x = (_v1.x * 0.5 + 0.5) * w,
        y = (-_v1.y * 0.5 + 0.5) * h;
      const age = 1 - it.life / it.max;
      const pop = age < 0.12 && !reducedMotion.matches ? lerp(it.caption ? 1.22 : 1.5, 1, easeOutBack(age / 0.12)) : 1;
      const s = it.scale * pop * (it.life < 0.2 ? it.life / 0.2 : 1);
      it.el.style.opacity = Math.min(1, it.life / 0.18);
      it.el.style.transform = `translate(${x}px, ${y}px) translate(-50%,-50%) rotate(${it.rot}deg) scale(${s})`;
    }
  }
}
