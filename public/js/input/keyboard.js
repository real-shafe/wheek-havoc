// Keyboard listeners, and pausing when the window loses focus.
import { SAVE, persist } from '../save.js';
import { $ } from '../ui/dom.js';
import { Sound } from '../audio/sound.js';
import { input } from './state.js';
import { CameraRig } from '../render/camera-rig.js';
import { Game } from '../game/game.js';
import { pickCard } from '../ui/cards.js';
import { pauseGame, resumeGame } from '../ui/pause.js';

export function initKeyboard() {
  addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if ((tag === 'INPUT' || tag === 'SELECT') && e.code !== 'Escape') return;
    const c = e.code;
    if (Game.state === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
    Sound.init();
    if (!e.repeat) input.pressed.add(c);
    input.keys.add(c);
    if (e.repeat && (c === 'Escape' || c === 'KeyP' || c === 'KeyM' || c === 'KeyV')) return;
    if (c === 'KeyV' && Game.state === 'play') {
      CameraRig.toggle();
      return;
    }
    if (c === 'Escape' || c === 'KeyP') {
      if (Game.state === 'play') pauseGame();
      else if (Game.state === 'pause' && c === 'KeyP') resumeGame();
    }
    if (Game.state === 'cards' && /^(Digit|Numpad)[123]$/.test(c)) pickCard(+c.slice(-1) - 1);
    if (c === 'Escape') {
      for (const [panel, back] of [
        ['guide', 'guideBack'],
        ['shop', 'shopBack'],
        ['settingsPanel', 'setBack'],
      ]) {
        if (!$(panel).classList.contains('hidden')) {
          $(back).click();
          break;
        }
      }
    }
    if (c === 'Enter' && !e.repeat && tag !== 'BUTTON' && Game.state === 'title' && !$('title').classList.contains('hidden'))
      Game.startRun();
    if (c === 'KeyM') {
      SAVE.settings.vol = SAVE.settings.vol > 0 ? 0 : 0.8;
      Sound.setVolume(SAVE.settings.vol);
      persist();
    }
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown.fill(false);
    if (Game.state === 'play') pauseGame();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Game.state === 'play') pauseGame();
  });
}
