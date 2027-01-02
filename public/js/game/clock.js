// Steps of game time.
import { damp } from '../math.js';
import { input } from '../input/state.js';
import { FX } from '../render/fx.js';
import { Screen } from '../render/screen-effects.js';
import { Hud } from '../ui/hud.js';
import { Player } from '../player/player.js';
import { Game } from './game.js';

// Hit-stop freezes the action, slow motion stretches it, and the Time Dilator slows everything but the player.
export function tick(rdt) {
  let dt = rdt;
  if (FX.freeze > 0) {
    FX.freeze -= rdt;
    dt = 0;
  }
  if (FX.slowT > 0) {
    FX.slowT -= rdt;
    FX.timeScale = FX.slowScale;
  } else FX.timeScale = damp(FX.timeScale, 1, 5, rdt);
  dt *= FX.timeScale;
  Game.update(dt, dt * (Player.vials.chrono > 0 ? 0.3 : 1), rdt);
  input.dx = 0;
  input.dy = 0;
  input.pressed.clear();
  input.mousePressed.fill(false);
}

// Plays at 60 frames a second without drawing, for the tests. `each` runs before every frame.
export function simulate(seconds, each) {
  for (let i = 0; i < seconds * 60; i++) {
    each?.(i);
    tick(1 / 60);
    Screen.update(1 / 60, 0);
    Hud.refresh();
  }
}
