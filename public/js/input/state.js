// What the player is pressing. The listeners in this folder write it, Player reads it.
import { Player } from '../player/player.js';

export const input = {
  keys: new Set(),
  pressed: new Set(), // edge-triggered this frame
  mouseDown: [false, false, false],
  mousePressed: [false, false, false],
  dx: 0,
  dy: 0,
  locked: false,
  lockFailed: false,
  cursorX: 0.5,
  cursorY: 0.5,
  cursorIn: false,
  touch: { mx: 0, my: 0, punch: false, jumpHeld: false },
};

export function keyHeld(...codes) {
  for (const c of codes) if (input.keys.has(c)) return true;
  return false;
}

export function keyPressed(...codes) {
  for (const c of codes) if (input.pressed.has(c)) return true;
  return false;
}

export function clearInput() {
  input.keys.clear();
  input.pressed.clear();
  input.mouseDown.fill(false);
  input.mousePressed.fill(false);
  input.dx = input.dy = Player.punchBuf = Player.flopBuf = Player.dashBuf = Player.jumpBuf = 0;
  input.touch = { mx: 0, my: 0 };
  input.resetTouch?.();
}
