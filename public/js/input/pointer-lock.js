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
  // Ask for raw mouse movement first. Where that is refused, ask again without it.
  let r;
  try {
    r = canvas.requestPointerLock({ unadjustedMovement: true });
  } catch {
    return lockFail();
  }
  input.promiseLock = !!(r && r.then);
  if (!input.promiseLock) return;
  r.catch(() => {
    try {
      canvas.requestPointerLock()?.catch?.(lockFail);
    } catch {
      lockFail();
    }
  });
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
