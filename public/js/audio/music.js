// The generated soundtrack. setIntensity() goes from -1 (off) to 2 (boss).
import { Sound } from './sound.js';

export const Music = (() => {
  let timer = null,
    step = 0,
    nextT = 0,
    intensity = 0,
    attached = false,
    bpm = 128;
  // progression: Dm | Bb | Gm | A  (the A major is the campy dramatic turn)
  const roots = [38, 34, 31, 33];
  const chords = [
    [62, 65, 69],
    [58, 62, 65],
    [55, 58, 62],
    [57, 61, 64],
  ];
  const lead = [
    [0, 69, 7],
    [8, 74, 8],
    [16, 77, 6],
    [22, 76, 2],
    [24, 74, 8],
    [32, 70, 8],
    [40, 79, 6],
    [46, 77, 2],
    [48, 76, 4],
    [52, 74, 4],
    [56, 73, 8],
  ];
  const leadB = [
    [0, 74, 4],
    [4, 77, 4],
    [8, 81, 6],
    [14, 79, 2],
    [16, 77, 4],
    [20, 74, 4],
    [24, 70, 8],
    [32, 79, 4],
    [36, 77, 4],
    [40, 74, 4],
    [44, 70, 4],
    [48, 73, 6],
    [54, 76, 2],
    [56, 81, 8],
  ];
  let loopCount = 0;
  let thereminOsc = null,
    thereminGain = null;

  function attach() {
    attached = true;
  }
  function dest() {
    return Sound.ctx && Sound.ctx.destination ? undefined : undefined;
  }
  function stepDur() {
    return 60 / bpm / 4;
  }
  function setIntensity(v) {
    intensity = v;
    bpm = v >= 2 ? 146 : 128;
    if (!timer && Sound.ctx) start();
  }
  function start() {
    if (timer || !Sound.ctx) return;
    nextT = Sound.ctx.currentTime + 0.1;
    step = 0;
    timer = setInterval(schedule, 25);
  }
  function schedule() {
    const ctx = Sound.ctx;
    if (!ctx) return;
    while (nextT < ctx.currentTime + 0.12) {
      play(step, nextT);
      nextT += stepDur();
      step = (step + 1) % 64;
      if (step === 0) loopCount++;
    }
  }
  // music voices go through the music bus — get it via a tiny trick: Sound.tone with dest
  function mt(type, f0, f1, dur, vol, o = {}) {
    o.dest = musicDest();
    Sound.tone(type, f0, f1, dur, vol, o);
  }
  function mn(dur, vol, o = {}) {
    o.dest = musicDest();
    Sound.noise(dur, vol, o);
  }
  let _md = null;
  function musicDest() {
    return _md;
  }
  function setDest(node) {
    _md = node;
  }

  function play(s, t) {
    if (intensity < 0 || !_md) return;
    const bar = Math.floor(s / 16),
      b = s % 16,
      sd = stepDur();
    const root = roots[bar];
    const drums = intensity >= 1,
      boss = intensity >= 2;
    // drums
    if (drums) {
      if (b % 4 === 0) {
        mt('sine', 150, 42, 0.16, 0.55, { at: t });
        mn(0.02, 0.12, { at: t, type: 'highpass', f0: 3000 });
      }
      if (b === 4 || b === 12) {
        mn(0.14, 0.32, { at: t, type: 'bandpass', f0: 1900, q: 0.7 });
        mt('triangle', 220, 160, 0.08, 0.12, { at: t });
      }
      if (b % 2 === 1 || (boss && b % 4 === 2)) mn(0.03, b % 4 === 3 ? 0.08 : 0.05, { at: t, type: 'highpass', f0: 7500 });
      if (boss && s === 0) mn(1.2, 0.18, { at: t, type: 'highpass', f0: 5000 });
    } else if (intensity >= 0 && b % 8 === 0) {
      mt('sine', 130, 45, 0.18, 0.28, { at: t });
    }
    // bass: octave bounce
    if (intensity >= 0) {
      const pat = [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1];
      if (pat[b] && (drums || b % 4 === 0)) {
        const up = b % 4 === 2 || b === 15;
        const n = root + (up ? 12 : 0) + (b === 15 ? -1 : 0);
        mt(boss ? 'square' : 'sawtooth', Sound.midi(n), Sound.midi(n), sd * 1.6, drums ? 0.16 : 0.1, {
          at: t,
          filter: ['lowpass', boss ? 1400 : 1100, 3, 260],
          dist: boss,
        });
      }
    }
    // organ-ish stabs on downbeats (combat)
    if (drums && (b === 0 || b === 6 || b === 10)) {
      chords[bar].forEach((n) => mt('square', Sound.midi(n), Sound.midi(n), sd * 1.4, 0.022, { at: t, filter: ['lowpass', 2400, 1] }));
    }
    // arps in boss
    if (boss && b % 2 === 0) {
      const ch = chords[bar];
      const n = ch[(b / 2) % 3] + 12;
      mt('square', Sound.midi(n), Sound.midi(n), sd * 0.9, 0.018, { at: t, filter: ['lowpass', 3200, 2] });
    }
    // theremin lead (glides!)
    if (intensity >= 0) {
      const mel = loopCount % 2 === 1 && drums ? leadB : lead;
      for (const [st, n, len] of mel) {
        if (st === s) theremin(Sound.midi(n + (boss ? 12 : 0)), t, len * sd, drums ? 0.075 : 0.06);
      }
    }
  }
  function theremin(f, t, dur, vol) {
    const ctx = Sound.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    const prev = theremin.lastF || f;
    o.frequency.setValueAtTime(prev, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    o2.frequency.setValueAtTime(prev * 2, t);
    o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.09);
    theremin.lastF = f;
    const l = ctx.createOscillator(),
      lg = ctx.createGain();
    l.frequency.value = 5.6;
    lg.gain.value = f * 0.012;
    l.connect(lg);
    lg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
    g.gain.setValueAtTime(vol, t + Math.max(0.07, dur - 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(_md);
    [o, o2, l].forEach((x) => {
      x.start(t);
      x.stop(t + dur + 0.2);
    });
  }
  return {
    attach,
    setIntensity,
    start,
    setDest,
    get intensity() {
      return intensity;
    },
  };
})();
