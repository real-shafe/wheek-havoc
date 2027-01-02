// Signs, labels, tags and screens painted on canvases.
import { TAU } from '../math.js';
import { canvasTex } from './textures.js';

function drawPig(g, x, y, s, fill = '#d9853f', patch = '#f2e8da') {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(0, 0, 60, 38, 0, 0, TAU);
  g.fill();
  g.fillStyle = patch;
  g.beginPath();
  g.ellipse(-30, 4, 30, 30, 0, 0, TAU);
  g.fill();
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(-54, -10, 26, 24, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#e59a8a';
  g.beginPath();
  g.ellipse(-44, -36, 12, 8, -0.4, 0, TAU);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(-62, -14, 5, 0, TAU);
  g.fill();
  g.fillStyle = '#f08a8a';
  g.beginPath();
  g.arc(-79, -4, 4, 0, TAU);
  g.fill();
  g.restore();
}

export const monitorTex = canvasTex(512, 288, (g, w, h) => {
  g.fillStyle = '#04110f';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2bff9a';
  g.lineWidth = 3;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#2bff9a';
  g.font = 'bold 28px monospace';
  g.fillText('CONTAINMENT ALERT · SECTOR 01', 36, 60);
  g.font = '20px monospace';
  g.fillText('SPECIMEN: 007 (CAVIA PORCELLUS)', 36, 102);
  g.fillText('ENCLOSURE STATUS: UNLATCHED', 36, 134);
  g.fillText('PROTOCOL: BIOLOGICAL RETRIEVAL', 36, 166);
  g.fillText('CLEARANCE: LEVEL II VIVARIUM', 36, 198);
  drawPig(g, 395, 228, 0.86, '#2bff9a', '#118a55');
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
});

export const posterTex = canvasTex(256, 360, (g, w, h) => {
  g.fillStyle = '#f2ede1';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b85d6';
  g.fillRect(0, 0, w, 62);
  g.fillStyle = '#ffffff';
  g.font = 'bold 24px monospace';
  g.textAlign = 'center';
  g.fillText('VIVARIUM NOTICE', w / 2, 40);
  g.fillStyle = '#fffaf0';
  g.fillRect(28, 84, w - 56, 148);
  g.strokeStyle = '#1b3042';
  g.lineWidth = 4;
  g.strokeRect(28, 84, w - 56, 148);
  drawPig(g, w / 2 + 14, 162, 1.1);
  g.fillStyle = '#14222c';
  g.font = 'bold 22px monospace';
  g.fillText('SPECIMEN 007', w / 2, 266);
  g.font = '15px monospace';
  g.fillText('CAVIA PORCELLUS', w / 2, 294);
  g.fillText('REPORT SIGHTINGS', w / 2, 318);
});

export function labelTex(lines, bg = '#d6332f', fg = '#fff') {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = 'center';
    lines.forEach((l, i) => {
      g.font = i === 0 ? 'bold 44px Impact, sans-serif' : 'bold 18px monospace';
      g.fillText(l, w / 2, i === 0 ? 56 : 56 + i * 28);
    });
  });
}

export const tankLabel = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#c82824';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#f5f2ea';
  g.fillRect(0, 0, w, 16);
  g.fillRect(0, h - 16, w, 16);
  g.save();
  g.translate(54, h / 2);
  g.rotate(Math.PI / 4);
  g.fillStyle = '#f5f2ea';
  g.fillRect(-24, -24, 48, 48);
  g.fillStyle = '#c82824';
  g.fillRect(-20, -20, 40, 40);
  g.restore();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = 'bold 20px monospace';
  g.fillText('2', 54, h / 2 + 7);
  g.textAlign = 'left';
  g.font = 'bold 42px Impact, sans-serif';
  g.fillText('H₂', 102, 62);
  g.font = 'bold 16px monospace';
  g.fillText('FLAMMABLE GAS', 102, 86);
  g.font = '13px monospace';
  g.fillText('UN 1049 · 2200 PSI', 102, 104);
});

export const bookTex = canvasTex(512, 128, (g, w, h) => {
  const titles = ['VIVARIUM LOG 04', 'PHARMACOLOGY VOL. II', 'BIOSAFETY MANUAL', 'SPECIMEN PROTOCOLS', 'LAB INSTRUMENTATION'];
  const cols = ['#7b2d26', '#1d4e5f', '#4a5a32', '#3e2a5c', '#7a5212'];
  for (let i = 0; i < 5; i++) {
    g.fillStyle = cols[i];
    g.fillRect(0, (i * h) / 5, w, h / 5);
    g.fillStyle = '#e8d9a8';
    g.font = 'bold 15px Georgia, serif';
    g.fillText(titles[i], 16, (i * h) / 5 + 18);
    g.fillRect(w - 60, (i * h) / 5 + 4, 3, h / 5 - 8);
    g.fillRect(w - 50, (i * h) / 5 + 4, 3, h / 5 - 8);
  }
});

export const gaugeTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f1e6';
  g.beginPath();
  g.arc(128, 128, 120, 0, TAU);
  g.fill();
  g.strokeStyle = '#222';
  g.lineWidth = 10;
  g.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i * Math.PI * 1.5) / 10;
    g.lineWidth = 5;
    g.strokeStyle = i > 7 ? '#d22' : '#222';
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    g.stroke();
  }
  g.fillStyle = '#222';
  g.font = 'bold 22px monospace';
  g.textAlign = 'center';
  g.fillText('PSI', 128, 190);
  g.strokeStyle = '#d22';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(128 + Math.cos(-0.4) * 90, 128 + Math.sin(-0.4) * 90);
  g.stroke();
});

export const nameTagTex = canvasTex(128, 48, (g, w, h) => {
  g.fillStyle = '#f4f7f8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b85d6';
  g.fillRect(0, 0, w, 14);
  g.fillStyle = '#142029';
  g.font = 'bold 20px monospace';
  g.textAlign = 'center';
  g.fillText('TRAINEE', w / 2, 39);
});

export const jrTagTex = canvasTex(128, 48, (g, w, h) => {
  g.fillStyle = '#f4f7f8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1bb8cc';
  g.fillRect(0, 0, w, 14);
  g.fillStyle = '#142029';
  g.font = 'bold 22px monospace';
  g.textAlign = 'center';
  g.fillText('JR-02', w / 2, 40);
});

export const bio4TagTex = canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#ffc81e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1b1d1e';
  g.lineWidth = 6;
  g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#1b1d1e';
  g.font = 'bold 30px monospace';
  g.textAlign = 'center';
  g.fillText('BSL-4', w / 2, 44);
});

export const rxLabelTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#f5f4ef';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b85d6';
  g.fillRect(0, 0, w, 26);
  g.fillStyle = '#fff';
  g.font = 'bold 16px monospace';
  g.fillText('RX · LAB COMPOUND 09', 14, 19);
  g.fillStyle = '#182229';
  g.font = 'bold 34px sans-serif';
  g.fillText('Rx', 16, 74);
  g.font = '15px monospace';
  g.fillText('DOSAGE: 50 MG', 78, 62);
  g.fillText('STORE AT 4°C', 78, 86);
  g.fillStyle = '#d93636';
  g.fillRect(14, 102, w - 28, 10);
});

export const tag007SilverTex = canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = '#dce6ec';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#5c7382';
  g.lineWidth = 6;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#142029';
  g.font = 'bold 34px monospace';
  g.textAlign = 'center';
  g.fillText('007', w / 2, 44);
});

export const specimen007CardTex = canvasTex(128, 96, (g, w, h) => {
  g.fillStyle = '#f4f7f8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1bb8cc';
  g.fillRect(0, 0, w, 24);
  g.fillStyle = '#fff';
  g.font = 'bold 14px monospace';
  g.textAlign = 'center';
  g.fillText('VIVARIUM', w / 2, 17);
  g.fillStyle = '#142029';
  g.font = 'bold 34px monospace';
  g.fillText('007', w / 2, 64);
  g.font = '12px monospace';
  g.fillText('CAVIA PORCELLUS', w / 2, 84);
});

export const exitSignTex = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#072416';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#39ff8a';
  g.lineWidth = 6;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#39ff8a';
  g.font = 'bold 58px sans-serif';
  g.textAlign = 'center';
  g.fillText('EXIT', w / 2, 68);
});

export const scaleScreenTex = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#071b18';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2fe0b8';
  g.lineWidth = 4;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#39ffc8';
  g.font = 'bold 42px monospace';
  g.fillText('0.94 KG', 18, 52);
  g.fillStyle = '#9be8ff';
  g.font = 'bold 16px monospace';
  g.fillText('SUBJECT 007 · LIVE', 18, 78);
});

export const cryoLabelTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#e8f7ff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1888cc';
  g.fillRect(0, 0, w, 20);
  g.fillRect(0, h - 20, w, 20);
  g.save();
  g.translate(52, h / 2);
  g.rotate(Math.PI / 4);
  g.fillStyle = '#1888cc';
  g.fillRect(-22, -22, 44, 44);
  g.fillStyle = '#e8f7ff';
  g.fillRect(-18, -18, 36, 36);
  g.restore();
  g.fillStyle = '#12649a';
  g.textAlign = 'center';
  g.font = 'bold 20px monospace';
  g.fillText('2', 52, h / 2 + 7);
  g.textAlign = 'left';
  g.fillStyle = '#0f3654';
  g.font = 'bold 40px Impact, sans-serif';
  g.fillText('LN₂', 96, 62);
  g.font = 'bold 15px monospace';
  g.fillText('CRYOGENIC GAS', 96, 86);
  g.font = '13px monospace';
  g.fillText('-196°C · UN 1977', 96, 104);
});

export const oscilloTex = canvasTex(256, 144, (g, w, h) => {
  g.fillStyle = '#07191c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(64,237,255,0.22)';
  g.lineWidth = 1;
  for (let x = 24; x < w; x += 28) {
    g.beginPath();
    g.moveTo(x, 8);
    g.lineTo(x, h - 8);
    g.stroke();
  }
  for (let y = 24; y < h; y += 28) {
    g.beginPath();
    g.moveTo(8, y);
    g.lineTo(w - 8, y);
    g.stroke();
  }
  g.strokeStyle = '#39ff9c';
  g.lineWidth = 3.5;
  g.beginPath();
  for (let x = 10; x < w - 10; x += 3) {
    const y = h / 2 + Math.sin(x * 0.085) * 34 * Math.cos(x * 0.02);
    if (x === 10) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = '#ffd23f';
  g.font = 'bold 13px monospace';
  g.fillText('CH1 12.4V · SERVO BUS', 14, 22);
});
