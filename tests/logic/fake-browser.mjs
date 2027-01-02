// Just enough of a browser to run the game in Node: page elements that remember their classes and text,
// canvases that ignore drawing, and saved progress. Import it before any module of the game.
// There is no WebGL, so these tests break if the rules of the game start to depend on the renderer.

const nothing = () => {};

function classList() {
  const names = new Set();
  return {
    add: (...list) => list.forEach((name) => names.add(name)),
    remove: (...list) => list.forEach((name) => names.delete(name)),
    contains: (name) => names.has(name),
    toggle(name, on = !names.has(name)) {
      if (on) names.add(name);
      else names.delete(name);
      return on;
    },
  };
}

// The game paints its textures while it loads. Only the calls that return something need an answer.
function context2d(canvas) {
  const gradient = { addColorStop: nothing };
  const pixels = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
  const answers = {
    canvas,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createImageData: pixels,
    getImageData: (x, y, width, height) => pixels(width, height),
    measureText: (text) => ({ width: text.length * 8 }),
  };
  return new Proxy(answers, { get: (target, name) => target[name] ?? nothing });
}

function element() {
  return {
    classList: classList(),
    style: { setProperty: nothing, removeProperty: nothing },
    dataset: {},
    children: [],
    textContent: '',
    innerHTML: '',
    addEventListener: nothing,
    appendChild: nothing,
    remove: nothing,
    querySelectorAll: () => [],
    getContext(kind) {
      return kind === '2d' ? context2d(this) : null;
    },
    requestPointerLock: nothing,
  };
}

const byId = new Map();
const storage = new Map();
const globals = {
  window: globalThis,
  innerWidth: 1024,
  innerHeight: 640,
  matchMedia: () => ({ matches: false }),
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  },
  document: {
    body: element(),
    fonts: { ready: Promise.resolve() },
    pointerLockElement: null,
    addEventListener: nothing,
    createElement: element,
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, element());
      return byId.get(id);
    },
  },
};
// Newer versions of Node have some of these, as properties that cannot simply be assigned.
for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

// Sounds that follow each other too quickly are skipped. With a clock that ticks whenever someone looks at it,
// that does not depend on how fast the computer is.
let now = 0;
performance.now = () => ++now;

// Makes Math.random repeat itself, so that a test which fails once fails every time.
export function seedRandom(seed) {
  let a = seed;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
