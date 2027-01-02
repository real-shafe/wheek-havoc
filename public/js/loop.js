// The frame loop.
import { composer } from './render/postprocessing.js';
import { Quality } from './render/quality.js';
import { Screen } from './render/screen-effects.js';
import { Hud } from './ui/hud.js';
import { Game } from './game/game.js';
import { tick } from './game/clock.js';
import { edgeTurn } from './input/mouse.js';

let last = performance.now(),
  hudT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  Quality.sample(rdt);
  edgeTurn(rdt);
  tick(rdt);
  Screen.update(rdt, Quality.level);
  hudT -= rdt;
  if (hudT <= 0) {
    Hud.refresh();
    hudT = 1 / 30;
    document.body.classList.toggle('playing', Game.state === 'play');
  }
  composer.render(rdt);
}

export function startLoop() {
  requestAnimationFrame(frame);
}
