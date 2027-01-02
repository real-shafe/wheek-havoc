// Capturing the mouse, with free look as the fallback where the browser refuses.
import { isTouch } from '../device.js';
import { $, canvas } from '../ui/dom.js';
import { input } from './state.js';
import { Game } from '../game/game.js';
import { pauseGame } from '../ui/pause.js';

function lockFail() {
  if (input.everLocked) {
    $('clickLock').classList.remove('hidden');
    return;
  }
  input.lockFailed = true;
  $('lockNote').textContent =
    'Mouse capture is blocked in this window, so free-look mode is on: move the mouse to look, and push the cursor to a screen edge to keep turning. Opening the game in its own browser tab gives the best controls.';
  if (Game.state === 'play') $('clickLock').classList.add('hidden');
}

export function requestLock() {
  if (isTouch || input.lockFailed || document.pointerLockElement === canvas) return;
  let r = null;
  try {
    r = canvas.requestPointerLock({ unadjustedMovement: true });
  } catch (e) {
    lockFail();
    return;
  }
  if (r && r.then) {
    input.promiseLock = true;
    r.catch(() => {
      let r2 = null;
      try {
        r2 = canvas.requestPointerLock();
      } catch (e) {
        lockFail();
        return;
      }
      if (r2 && r2.catch) r2.catch(lockFail);
    });
  } else input.promiseLock = false;
}

export function exitLock() {
  if (document.pointerLockElement) {
    input.selfExit = true;
    document.exitPointerLock();
  }
}

export function initPointerLock() {
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === canvas;
    if (input.locked) {
      input.everLocked = true;
      $('clickLock').classList.add('hidden');
    } else if (input.selfExit) input.selfExit = false;
    else if (Game.state === 'play') pauseGame();
  });
  document.addEventListener('pointerlockerror', () => {
    if (!input.promiseLock) lockFail();
  });
}
