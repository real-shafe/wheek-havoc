// Starts the game.
import { SAVE } from './save.js';
import { camera } from './render/scene.js';
import { Quality, resize } from './render/quality.js';
import { Sound } from './audio/sound.js';
import { input } from './input/state.js';
import { World } from './world/world.js';
import { FX } from './render/fx.js';
import { Paws } from './render/paws.js';
import { Lasers } from './render/lasers.js';
import { Pickups } from './entities/pickups.js';
import { Player } from './player/player.js';
import { Title } from './title/title-screen.js';
import { Game } from './game/game.js';
import { initPointerLock } from './input/pointer-lock.js';
import { initMenus } from './ui/menus.js';
import { initKeyboard } from './input/keyboard.js';
import { initMouse } from './input/mouse.js';
import { initTouch } from './input/touch.js';
import { startLoop, simulate } from './loop.js';
import { warmup } from './warmup.js';

initPointerLock();
initKeyboard();
initMouse();
initTouch();
initMenus();
addEventListener('resize', resize);

FX.init();
Paws.init();
Pickups.init();
Lasers.init();
Quality.apply();
resize();
Title.show();
startLoop();
// For the browser tests and for poking at the game from the console.
window.__wheek = { Game, Player, input, FX, World, Paws, SAVE, camera, Sound, sim: simulate };
warmup();
