// Mouse listeners.
import { clamp } from '../math.js';
import { isTouch } from '../device.js';
import { $, canvas } from '../ui/dom.js';
import { Sound } from '../audio/sound.js';
import { input } from './state.js';
import { pigUnder, pokePig } from '../title/poke.js';
import { Game } from '../game/game.js';
import { requestLock } from './pointer-lock.js';
import { pauseGame } from '../ui/pause.js';

export function initMouse() {
  canvas.addEventListener('mousedown', (e) => {
    Sound.init();
    if (Game.state !== 'play') return;
    if (!input.locked && !input.lockFailed && !isTouch) {
      requestLock();
      return;
    }
    input.mouseDown[e.button] = true;
    input.mousePressed[e.button] = true;
  });
  addEventListener('mouseup', (e) => {
    input.mouseDown[e.button] = false;
  });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', pokePig);
  addEventListener('click', pokePig);
  addEventListener('mousemove', (e) => {
    input.cursorX = e.clientX / innerWidth;
    input.cursorY = e.clientY / innerHeight;
    input.cursorIn = true;
    if (Game.state === 'title' && !isTouch) {
      const onBtn = e.target && e.target.closest && e.target.closest('button, a, input, select');
      document.body.style.cursor = !onBtn && pigUnder(e.clientX, e.clientY) ? 'pointer' : '';
    }
    if (Game.state !== 'play' || isTouch) return;
    if (input.locked || input.lockFailed) {
      input.dx += clamp(e.movementX || 0, -260, 260);
      input.dy += clamp(e.movementY || 0, -260, 260);
    }
  });
  document.addEventListener('mouseleave', () => {
    input.cursorIn = false;
    if (input.lockFailed && Game.state === 'play') pauseGame();
  });
  $('clickLock').addEventListener('click', () => {
    requestLock();
  });
}

// Without mouse capture, holding the cursor near the left or right edge keeps turning.
export function edgeTurn(rdt) {
  if (!input.lockFailed || Game.state !== 'play' || !input.cursorIn || isTouch) return;
  const ex = input.cursorX,
    z = 0.07;
  if (ex < z) input.dx -= (1 - ex / z) * 1100 * rdt;
  else if (ex > 1 - z) input.dx += (1 - (1 - ex) / z) * 1100 * rdt;
}
