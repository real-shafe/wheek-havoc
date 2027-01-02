// Surfaces painted on canvases: floors, walls, faces, fur and bump maps.
import * as THREE from 'three';
import { rand, pick, TAU } from '../math.js';

export function canvasTex(w, h, draw, { repeat = null, srgb = true, mips = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.anisotropy = 4;
  if (!mips) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  return t;
}

function speckle(g, w, h, n, colors, rmin = 0.5, rmax = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = pick(colors);
    g.globalAlpha = rand(0.04, 0.16);
    g.beginPath();
    g.arc(rand(0, w), rand(0, h), rand(rmin, rmax), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

export function makeFloorTex(base, alt, grout) {
  return canvasTex(
    1024,
    1024,
    (c, w, h) => {
      c.fillStyle = grout;
      c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 256)
        for (let x = 0; x < w; x += 256) {
          const shade = c.createLinearGradient(x, y, x + 240, y + 240);
          shade.addColorStop(0, base);
          shade.addColorStop(1, alt);
          c.fillStyle = shade;
          c.beginPath();
          c.roundRect(x + 2, y + 2, 252, 252, 10);
          c.fill();
          c.strokeStyle = '#c8eff927';
          c.lineWidth = 2;
          c.stroke();
          for (const i of [15, 241])
            for (const j of [15, 241]) {
              c.fillStyle = '#081a3444';
              c.beginPath();
              c.arc(x + i, y + j, 3, 0, TAU);
              c.fill();
              c.fillStyle = '#a7e3ed36';
              c.fillRect(x + i - 2, y + j + 2, 4, 2);
            }
          if ((x + y) % 512 === 0) {
            c.fillStyle = '#15293948';
            for (let i = 0; i < 6; i++) c.fillRect(x + 101 + i * 10, y + 228, 4, 12);
          }
        }
      speckle(c, w, h, 2400, ['#bed3df', '#192334'], 0.6, 1.5);
    },
    { repeat: [4, 4] },
  );
}

export function makeWallTex(accent) {
  return canvasTex(
    512,
    1024,
    (c, w, h) => {
      const wall = c.createLinearGradient(0, 0, 0, h);
      for (const [t, col] of [
        [0, '#081728'],
        [0.25, '#33475d'],
        [0.49, '#243347'],
        [0.56, '#7693a2'],
        [0.85, '#364961'],
        [1, '#0c192d'],
      ])
        wall.addColorStop(t, col);
      c.fillStyle = wall;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#101f31';
      c.fillRect(0, 164, w, 326);
      c.fillStyle = accent;
      c.fillRect(0, 480, w, 52);
      c.fillRect(0, 923, w, 15);
      // Observation windows. Reflections and louvres are baked into a single atlas.
      for (let x = 0; x < w; x += 256) {
        const glass = c.createLinearGradient(0, 180, 0, 462);
        glass.addColorStop(0, '#101731');
        glass.addColorStop(0.84, accent);
        glass.addColorStop(1, '#203047');
        c.fillStyle = glass;
        c.fillRect(x + 12, 186, 232, 266);
        c.fillStyle = '#0b1a34aa';
        c.fillRect(x + 12, 186, 232, 266);
        c.fillStyle = '#c8faff';
        c.fillRect(x + 33, 212, 190, 6);
        c.fillStyle = '#ccfbff11';
        c.beginPath();
        c.moveTo(x + 147, 187);
        c.lineTo(x + 217, 187);
        c.lineTo(x + 94, 451);
        c.lineTo(x + 24, 451);
        c.fill();
        c.fillStyle = '#05152599';
        for (let y = 0; y < 9; y++) c.fillRect(x + 12, 244 + y * 22, 232, 4);
        c.fillRect(x, 0, 5, h);
        c.fillRect(x, 756, 256, 4);
        c.fillStyle = '#def2ff33';
        c.fillRect(x + 6, 0, 2, h);
        c.fillStyle = '#0b192c88';
        c.fillRect(x + 48, 871, 160, 3);
        for (let i = 0; i < 11; i++) c.fillRect(x + 54 + i * 14, 812, 6, 50);
        c.fillStyle = '#8fb2c380';
        c.fillRect(x + 42, 625, 46, 8);
        c.fillRect(x + 42, 641, 29, 4);
      }
      speckle(c, w, h, 1700, ['#ffffff', '#192234'], 0.5, 1.6);
    },
    { repeat: [6, 1] },
  );
}

export const hazardTex = canvasTex(
  256,
  64,
  (g, w, h) => {
    g.fillStyle = '#ffcc1a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#16191a';
    for (let x = -h; x < w + h; x += 48) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 24, 0);
      g.lineTo(x + 24 - h, h);
      g.lineTo(x - h, h);
      g.fill();
    }
    speckle(g, w, h, 300, ['#000', '#fff'], 0.5, 1.5);
  },
  { repeat: [20, 1] },
);

// robot faces: 0 calm, 1 angry, 2 hurt, 3 dead, 4 dizzy
export const FACE = { calm: 0, angry: 1, hurt: 2, dead: 3, dizzy: 4, nervous: 5 };

export const faceTex = [0, 1, 2, 3, 4, 5].map((k) =>
  canvasTex(
    128,
    96,
    (g, w, h) => {
      g.fillStyle = '#071214';
      g.fillRect(0, 0, w, h);
      const col = k === 1 ? '#ff3d3d' : k === 3 ? '#9aa6a8' : k === 2 ? '#ffd23f' : k === 4 ? '#c69bff' : '#6ff7ff';
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.shadowColor = col;
      g.shadowBlur = 10;
      const ex = [38, 90],
        ey = 44;
      if (k === 0)
        ex.forEach((x) => {
          g.beginPath();
          g.ellipse(x, ey, 10, 15, 0, 0, TAU);
          g.fill();
        });
      if (k === 5)
        ex.forEach((x) => {
          g.beginPath();
          g.ellipse(x, ey, 8, 11, 0, 0, TAU);
          g.fill();
          g.beginPath();
          g.moveTo(x - 12, ey - 24);
          g.lineTo(x + 12, ey - 20);
          g.stroke();
        });
      if (k === 1) {
        [
          [24, 30, 52, 44],
          [104, 30, 76, 44],
        ].forEach(([a, b, c, d]) => {
          g.beginPath();
          g.moveTo(a, b);
          g.lineTo(c, d);
          g.stroke();
        });
        ex.forEach((x) => {
          g.beginPath();
          g.arc(x, ey + 8, 8, 0, TAU);
          g.fill();
        });
      }
      if (k === 2) {
        [
          [28, 34, 46, 46, 28, 58],
          [100, 34, 82, 46, 100, 58],
        ].forEach(([a, b, c, d, e, f]) => {
          g.beginPath();
          g.moveTo(a, b);
          g.lineTo(c, d);
          g.lineTo(e, f);
          g.stroke();
        });
      }
      if (k === 3)
        ex.forEach((x) => {
          g.beginPath();
          g.moveTo(x - 11, ey - 11);
          g.lineTo(x + 11, ey + 11);
          g.moveTo(x + 11, ey - 11);
          g.lineTo(x - 11, ey + 11);
          g.stroke();
        });
      if (k === 4)
        ex.forEach((x) => {
          g.lineWidth = 5;
          g.beginPath();
          for (let a = 0; a < 14; a += 0.3) {
            const r = a * 1.1;
            g.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r);
          }
          g.stroke();
        });
      // mouth
      g.lineWidth = 6;
      g.beginPath();
      if (k === 0) {
        g.arc(64, 70, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      } else if (k === 1) {
        g.moveTo(46, 80);
        g.lineTo(82, 80);
      } else if (k === 2 || k === 5) {
        g.moveTo(46, 80);
        for (let x = 46; x <= 82; x += 6) g.lineTo(x, 78 + ((x / 6) % 2 ? 4 : -4));
      } else if (k === 3) {
        g.arc(64, 86, 12, 1.15 * Math.PI, 1.85 * Math.PI);
      } else {
        g.ellipse(64, 78, 8, 6, 0, 0, TAU);
      }
      g.stroke();
      // scanlines
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(0,0,0,0.28)';
      for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
    },
    { mips: false },
  ),
);

function makeFurTex(base, dark, light) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const x = rand(0, w),
          y = rand(0, h),
          l = rand(4, 11),
          a = rand(-0.5, 0.5) + Math.PI / 2;
        g.strokeStyle = Math.random() < 0.5 ? dark : light;
        g.globalAlpha = rand(0.12, 0.4);
        g.lineWidth = rand(0.8, 1.8);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      g.globalAlpha = 1;
    },
    { repeat: [2, 2] },
  );
}

export const furGinger = makeFurTex('#d9853f', '#8a4a1c', '#f5c38a');
export const furWhite = makeFurTex('#f2e8da', '#b9a68e', '#ffffff');
const furBrown = makeFurTex('#5b3a24', '#2c1a0f', '#8c6040');

export const splatTex = canvasTex(
  128,
  128,
  (g, w, h) => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(64, 64, 30, 0, TAU);
    g.fill();
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU),
        d = rand(26, 52),
        r = rand(4, 13);
      g.beginPath();
      g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      const a = rand(0, TAU);
      g.lineWidth = rand(3, 7);
      g.strokeStyle = '#fff';
      g.beginPath();
      g.moveTo(64, 64);
      g.lineTo(64 + Math.cos(a) * rand(40, 60), 64 + Math.sin(a) * rand(40, 60));
      g.stroke();
    }
  },
  { srgb: false },
);

export const glowTex = canvasTex(
  128,
  128,
  (g, w, h) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  },
  { srgb: false },
);

/* Rich procedural bump & grain textures for glossy miniature toy-diorama surfaces */
export const plasticBump = canvasTex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3800; i++) {
      const v = 104 + Math.floor(rand(0, 48));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.globalAlpha = 0.25;
      g.beginPath();
      g.arc(rand(0, w), rand(0, h), rand(0.6, 2.2), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  },
  { repeat: [3, 3], srgb: false },
);

export const metalBump = canvasTex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const v = 108 + Math.floor(rand(0, 40));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.globalAlpha = 0.35;
      g.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 600; i++) {
      const v = rand(0, 1) > 0.5 ? 165 : 90;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.globalAlpha = 0.16;
      g.fillRect(rand(0, w), rand(0, h), rand(14, 52), 1);
    }
    g.globalAlpha = 1;
  },
  { repeat: [2, 2], srgb: false },
);

export const coatBump = canvasTex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = '#868686';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#6f6f6f';
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
    for (let x = 0; x < w; x += 6) {
      g.globalAlpha = 0.4;
      g.fillRect(x, 0, 2, h);
    }
    g.globalAlpha = 1;
    g.strokeStyle = '#484848';
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 20);
  },
  { repeat: [2, 2], srgb: false },
);

export const hazmatBump = canvasTex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = '#929292';
    g.fillRect(0, 0, w, h);
    // Quilted puffy vinyl ribs & molded panel seams
    for (let y = 0; y < h; y += 32) {
      const gr = g.createLinearGradient(0, y, 0, y + 32);
      gr.addColorStop(0, '#444');
      gr.addColorStop(0.25, '#c4c4c4');
      gr.addColorStop(0.75, '#b8b8b8');
      gr.addColorStop(1, '#444');
      g.fillStyle = gr;
      g.fillRect(0, y, w, 32);
    }
    g.strokeStyle = '#363636';
    g.lineWidth = 4;
    for (let x = 0; x < w; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
  },
  { repeat: [2, 2], srgb: false },
);

export const woodBump = canvasTex(
  256,
  256,
  (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const v = 95 + Math.floor(rand(0, 65));
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.globalAlpha = 0.35;
      g.lineWidth = rand(1, 3);
      const y = rand(0, h);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.33, y + rand(-6, 6), w * 0.66, y + rand(-6, 6), w, y);
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  { repeat: [2, 2], srgb: false },
);

export const floorBump = canvasTex(
  512,
  512,
  (g, w, h) => {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128)
      for (let x = 0; x < w; x += 128) {
        g.fillStyle = '#c8c8c8';
        g.beginPath();
        g.roundRect(x + 4, y + 4, 120, 120, 10);
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 4;
        g.stroke();
        g.fillStyle = '#555555';
        for (const i of [14, 114])
          for (const j of [14, 114]) {
            g.beginPath();
            g.arc(x + i, y + j, 3, 0, TAU);
            g.fill();
          }
      }
  },
  { repeat: [4, 4], srgb: false },
);
