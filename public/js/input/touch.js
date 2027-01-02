// On-screen stick and buttons.
import { isTouch } from '../device.js';
import { $ } from '../ui/dom.js';
import { Sound } from '../audio/sound.js';
import { input } from './state.js';
import { pauseGame } from '../ui/pause.js';

export function initTouch() {
  if (!isTouch) return;
  document.body.classList.add('touch');
  let stickId = null,
    sx = 0,
    sy = 0,
    lookId = null,
    lx = 0,
    ly = 0;
  const stick = $('stick'),
    knob = $('stickKnob');
  $('stickZone').addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      Sound.init();
      const t = e.changedTouches[0];
      stickId = t.identifier;
      sx = t.clientX;
      sy = t.clientY;
      stick.style.display = 'block';
      stick.style.left = sx + 'px';
      stick.style.top = sy + 'px';
    },
    { passive: false },
  );
  $('lookZone').addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      Sound.init();
      const t = e.changedTouches[0];
      lookId = t.identifier;
      lx = t.clientX;
      ly = t.clientY;
    },
    { passive: false },
  );
  addEventListener(
    'touchmove',
    (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          const dx = t.clientX - sx,
            dy = t.clientY - sy;
          const l = Math.min(50, Math.hypot(dx, dy)),
            a = Math.atan2(dy, dx);
          input.touch.mx = (Math.cos(a) * l) / 50;
          input.touch.my = (Math.sin(a) * l) / 50;
          knob.style.transform = `translate(${Math.cos(a) * l}px, ${Math.sin(a) * l}px)`;
        }
        if (t.identifier === lookId) {
          input.dx += (t.clientX - lx) * 2.1;
          input.dy += (t.clientY - ly) * 2.1;
          lx = t.clientX;
          ly = t.clientY;
        }
      }
    },
    { passive: false },
  );
  const endT = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        stickId = null;
        input.touch.mx = input.touch.my = 0;
        stick.style.display = 'none';
        knob.style.transform = '';
      }
      if (t.identifier === lookId) lookId = null;
    }
  };
  addEventListener('touchend', endT);
  addEventListener('touchcancel', endT);
  // The attacking thumb can steer while the other thumb keeps moving.
  $('tPunch').addEventListener(
    'touchstart',
    (e) => {
      if (lookId !== null) return;
      const t = e.changedTouches[0];
      lookId = t.identifier;
      lx = t.clientX;
      ly = t.clientY;
    },
    { passive: true },
  );
  const btn = (id, down, up) => {
    const b = $(id);
    b.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        Sound.init();
        down();
      },
      { passive: false },
    );
    if (up) {
      b.addEventListener('touchend', (e) => {
        e.preventDefault();
        up();
      });
      b.addEventListener('touchcancel', up);
    }
  };
  input.resetTouch = () => {
    stickId = lookId = null;
    stick.style.display = 'none';
    knob.style.transform = '';
  };
  btn(
    'tPunch',
    () => {
      input.touch.punch = input.mousePressed[0] = true;
    },
    () => (input.touch.punch = false),
  );
  btn(
    'tJump',
    () => {
      input.touch.jump = true;
      input.touch.jumpHeld = true;
    },
    () => (input.touch.jumpHeld = false),
  );
  btn('tDash', () => (input.touch.dash = true));
  btn('tWheek', () => (input.touch.wheek = true));
  btn('tFlop', () => (input.touch.flop = true));
  btn('tPause', () => pauseGame());
}
