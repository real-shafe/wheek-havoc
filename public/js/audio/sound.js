// Sound effects, all generated. Silent until init() runs after the first click or key press.
import { rand, randi, clamp } from '../math.js';
import { SAVE } from '../save.js';
import { Music } from './music.js';

export const Sound = (() => {
  let ctx = null,
    master,
    comp,
    sfxBus,
    musicBus,
    musicFilter,
    noiseBuf,
    revSend,
    distCurve;
  const lastPlay = {};
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function makeIR(seconds, decay) {
    const rate = ctx.sampleRate,
      len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return;
    }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;
    master = ctx.createGain();
    master.gain.value = SAVE.settings.vol;
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 16000;
    musicFilter.Q.value = 0.7;
    musicBus = ctx.createGain();
    musicBus.gain.value = SAVE.settings.music * 0.55;
    musicBus.connect(musicFilter);
    musicFilter.connect(master);
    const rev = ctx.createConvolver();
    rev.buffer = makeIR(1.8, 2.6);
    revSend = ctx.createGain();
    revSend.gain.value = 0.32;
    revSend.connect(rev);
    rev.connect(master);
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    distCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      distCurve[i] = Math.tanh(x * 3.2);
    }
    Music.setDest(musicBus);
    Music.start();
  }
  const now = () => (ctx ? ctx.currentTime : 0);
  function throttle(name, gap) {
    const t = performance.now();
    if (lastPlay[name] && t - lastPlay[name] < gap) return false;
    lastPlay[name] = t;
    return true;
  }
  function env(g, t0, attack, dur, vol) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function tone(type, f0, f1, dur, vol, o = {}) {
    if (!ctx) return null;
    const t0 = (o.at ?? now()) + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t0);
    if (f1 !== f0) {
      if (o.lin) osc.frequency.linearRampToValueAtTime(f1, t0 + dur);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur * (o.bend || 1));
    }
    if (o.detune) osc.detune.value = o.detune;
    let node = osc;
    if (o.vib) {
      const l = ctx.createOscillator(),
        lg = ctx.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1];
      l.connect(lg);
      lg.connect(osc.frequency);
      l.start(t0);
      l.stop(t0 + dur + 0.05);
    }
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter[0];
      f.frequency.setValueAtTime(o.filter[1], t0);
      f.Q.value = o.filter[2] || 1;
      if (o.filter[3]) f.frequency.exponentialRampToValueAtTime(o.filter[3], t0 + dur);
      node.connect(f);
      node = f;
    }
    if (o.dist) {
      const ws = ctx.createWaveShaper();
      ws.curve = distCurve;
      node.connect(ws);
      node = ws;
    }
    const g = ctx.createGain();
    env(g, t0, o.attack || 0.004, dur, vol);
    node.connect(g);
    g.connect(o.dest || sfxBus);
    if (o.rev) {
      const s = ctx.createGain();
      s.gain.value = o.rev;
      g.connect(s);
      s.connect(revSend);
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
    return osc;
  }
  function noise(dur, vol, o = {}) {
    if (!ctx) return;
    const t0 = (o.at ?? now()) + (o.delay || 0);
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.playbackRate.value = o.rate || rand(0.85, 1.15);
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f0 || 1200, t0);
    f.Q.value = o.q || 0.8;
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + dur);
    const g = ctx.createGain();
    env(g, t0, o.attack || 0.002, dur, vol);
    s.connect(f);
    f.connect(g);
    g.connect(o.dest || sfxBus);
    if (o.rev) {
      const r = ctx.createGain();
      r.gain.value = o.rev;
      g.connect(r);
      r.connect(revSend);
    }
    s.start(t0, rand(0, 1.4));
    s.stop(t0 + dur + 0.06);
  }

  const S = {
    init,
    get ctx() {
      return ctx;
    },
    setVolume(v) {
      if (master) master.gain.setTargetAtTime(v, now(), 0.05);
    },
    setMusic(v) {
      if (musicBus) musicBus.gain.setTargetAtTime(v * 0.55, now(), 0.05);
    },
    muffle(on) {
      if (musicFilter) musicFilter.frequency.setTargetAtTime(on ? 650 : 16000, now(), 0.12);
    },
    whoosh(p = 1) {
      if (!throttle('whoosh', 40)) return;
      noise(0.16 + 0.05 * p, 0.16 * p, { type: 'bandpass', f0: 500, f1: 2400, q: 1.4 });
    },
    punch(power = 1, crit = false) {
      if (!throttle('punch', 25)) return;
      const r = rand(0.92, 1.08);
      tone('sine', 170 * r, 42, 0.16, 0.85 * Math.min(1.4, power));
      noise(0.05, 0.4, { type: 'lowpass', f0: 4200 });
      // robot metal clank: inharmonic partials
      [523, 1187, 1731, 2610].forEach((f, i) =>
        tone(i % 2 ? 'square' : 'sine', f * r, f * r * 0.97, 0.14 + 0.05 * power, (0.035 / (i + 1)) * (1 + power * 0.4), {
          filter: ['highpass', 400, 0.7],
          rev: 0.15,
        }),
      );
      if (power > 1.4) tone('sawtooth', 90, 30, 0.25, 0.25, { dist: true, filter: ['lowpass', 900, 1] });
      if (crit) {
        tone('sine', 1760, 1760, 0.45, 0.09, { rev: 0.5 });
        tone('sine', 2637, 2600, 0.38, 0.06, { rev: 0.5 });
        tone('triangle', 400, 1600, 0.12, 0.08);
      }
    },
    robotPop(big = false) {
      if (!throttle('pop', 30)) return;
      noise(big ? 0.9 : 0.45, big ? 0.75 : 0.5, { type: 'lowpass', f0: 2600, f1: 120, rev: 0.25 });
      tone('square', 340, 50, 0.28, 0.08, { filter: ['lowpass', 1500, 1] });
      tone('sine', 110, 35, 0.3, 0.6);
      for (let i = 0; i < 5; i++) tone('sine', rand(2400, 5200), rand(2000, 4000), 0.05, 0.035, { delay: rand(0.08, 0.5) });
      // descending "power down" chirp, campy
      tone('square', 900, 120, 0.35, 0.03, { delay: 0.04, filter: ['lowpass', 2500, 1] });
    },
    explosion(big = 1) {
      if (!throttle('boom', 35)) return;
      noise(0.9 * big, 0.85, { type: 'lowpass', f0: 1800, f1: 70, rev: 0.4 });
      tone('sine', 95, 28, 0.6 * big, 0.95);
      tone('sawtooth', 60, 30, 0.4, 0.2, { dist: true, filter: ['lowpass', 500, 1] });
    },
    wheek(big = false) {
      // guinea pig "wheek": rising, whistly squeals
      const reps = big ? 3 : 2;
      for (let i = 0; i < reps; i++) {
        const d = i * (big ? 0.15 : 0.12),
          last = i === reps - 1;
        const f0 = 1100 + i * 120,
          f1 = last && big ? 2500 : 1900 + i * 100,
          dur = last && big ? 0.5 : 0.13;
        tone('sawtooth', f0, f1, dur, big ? 0.12 : 0.07, { delay: d, vib: [28, 55], filter: ['bandpass', 2000, 3], dist: big, rev: 0.25 });
        tone('sine', f0, f1, dur, big ? 0.14 : 0.09, { delay: d, vib: [28, 40] });
      }
      if (big) noise(0.5, 0.25, { type: 'bandpass', f0: 1200, f1: 3800, q: 1.2, rev: 0.3 });
    },
    squeak() {
      tone('sine', 1700, 2700, 0.07, 0.11, { vib: [35, 70] });
      tone('sine', 2700, 1500, 0.09, 0.08, { delay: 0.07 });
    },
    poke() {
      const p = 0.94 + Math.random() * 0.14;
      tone('sine', 320 * p, 520 * p, 0.06, 0.05);
      tone('sine', 1280 * p, 1920 * p, 0.065, 0.04, { delay: 0.03 });
    },
    dash() {
      noise(0.22, 0.32, { type: 'bandpass', f0: 700, f1: 4200, q: 1.1 });
      tone('sine', 180, 620, 0.16, 0.12);
    },
    jump() {
      tone('sine', 300, 680, 0.1, 0.07, { vib: [18, 30] });
    },
    boing() {
      tone('sine', 180, 720, 0.22, 0.14, { vib: [14, 60] });
    },
    land(h = 1) {
      if (!throttle('land', 60)) return;
      tone('sine', 130, 45, 0.12, 0.25 * clamp(h, 0.3, 1.6));
      noise(0.08, 0.14 * clamp(h, 0.2, 1.5), { f0: 500 });
    },
    step(giant = false) {
      if (giant) {
        tone('sine', 80, 28, 0.32, 0.75);
        noise(0.22, 0.35, { f0: 260 });
        return;
      }
      noise(0.025, 0.05, { type: 'highpass', f0: rand(2200, 3800) });
    },
    pellet(i = 0) {
      if (!throttle('pellet', 28)) return;
      const f = 660 * Math.pow(2, Math.min(i, 24) / 12);
      tone('triangle', f, f * 1.01, 0.09, 0.07);
      tone('sine', f * 2, f * 2, 0.06, 0.03, { delay: 0.02 });
    },
    vial() {
      for (let i = 0; i < 3; i++) tone('sine', 260 + i * 60, 720 + i * 80, 0.07, 0.12, { delay: i * 0.085 });
      [0, 4, 7, 12, 16].forEach((n, i) =>
        tone('sawtooth', midi(57 + n), midi(57 + n), 0.9, 0.035, { delay: 0.25 + i * 0.035, filter: ['lowpass', 300, 2, 6000], rev: 0.5 }),
      );
      tone('sine', 400, 1600, 0.5, 0.08, { delay: 0.25, rev: 0.4 });
    },
    hurt() {
      tone('sine', 240, 55, 0.28, 0.6);
      noise(0.12, 0.35, { f0: 1500 });
      tone('sine', 2100, 1300, 0.12, 0.1, { vib: [40, 90], delay: 0.03 });
    },
    beep() {
      if (!throttle('beep', 70)) return;
      tone('square', 990, 990, 0.06, 0.035);
      tone('square', 740, 740, 0.07, 0.035, { delay: 0.08 });
    },
    babble() {
      if (!throttle('babble', 400)) return;
      const n = randi(4, 7);
      for (let i = 0; i < n; i++)
        tone('square', rand(180, 520), rand(180, 520), 0.06, 0.028, { delay: i * 0.07, filter: ['bandpass', 1200, 4] });
    },
    pew() {
      if (!throttle('pew', 50)) return;
      tone('square', 1500, 260, 0.14, 0.05, { filter: ['lowpass', 4000, 1] });
    },
    zap() {
      if (!throttle('zap', 45)) return;
      noise(0.14, 0.22, { type: 'highpass', f0: 3200 });
      tone('sawtooth', 70, 140, 0.14, 0.12, { dist: true });
      tone('square', rand(1800, 3000), 400, 0.08, 0.04);
    },
    ding() {
      tone('sine', 2093, 2093, 0.35, 0.1, { rev: 0.4 });
      tone('sine', 3136, 3136, 0.3, 0.06, { rev: 0.4 });
    },
    levelUp() {
      [0, 4, 7, 12, 16, 19].forEach((n, i) => tone('triangle', midi(72 + n), midi(72 + n), 0.22, 0.07, { delay: i * 0.055, rev: 0.3 }));
    },
    waveClear() {
      [
        [62, 66, 69],
        [64, 67, 71],
        [66, 69, 74],
      ].forEach((ch, i) =>
        ch.forEach((n) => tone('square', midi(n), midi(n), 0.22, 0.035, { delay: i * 0.14, filter: ['lowpass', 3000, 1], rev: 0.3 })),
      );
      tone('sine', midi(86), midi(86), 0.6, 0.06, { delay: 0.42, rev: 0.5 });
    },
    bossRoar() {
      tone('sawtooth', 75, 38, 1.4, 0.35, { dist: true, filter: ['lowpass', 900, 1.5], rev: 0.5 });
      tone('sawtooth', 79, 40, 1.4, 0.25, { dist: true, filter: ['lowpass', 700, 1.5] });
      noise(1.1, 0.4, { type: 'bandpass', f0: 600, f1: 200, q: 0.8, rev: 0.4 });
      tone('sine', 1900, 2100, 0.9, 0.06, { vib: [7, 60], delay: 0.2, rev: 0.6 });
    },
    whistle() {
      tone('sine', 1750, 1950, 0.7, 0.06, { vib: [9, 40], rev: 0.4 });
      noise(0.6, 0.12, { type: 'highpass', f0: 3500 });
    },
    hiss() {
      if (!throttle('hiss', 120)) return;
      noise(0.5, 0.12, { type: 'highpass', f0: 3000, f1: 5000 });
    },
    stomp() {
      if (!throttle('stomp', 80)) return;
      tone('sine', 72, 26, 0.35, 0.8);
      noise(0.25, 0.3, { f0: 300 });
    },
    pop() {
      if (!throttle('popc', 30)) return;
      noise(0.06, 0.3, { type: 'bandpass', f0: 1500, q: 2 });
      tone('sine', 700, 180, 0.07, 0.15);
    },
    heartbeat() {
      tone('sine', 62, 40, 0.12, 0.45);
      tone('sine', 58, 38, 0.12, 0.35, { delay: 0.16 });
    },
    clang() {
      [180, 410, 655].forEach((f) => tone('triangle', f, f * 0.98, 0.5, 0.06, { rev: 0.4 }));
    },
    alarm() {
      for (let i = 0; i < 2; i++) {
        tone('sawtooth', 600, 900, 0.3, 0.04, { delay: i * 0.4, filter: ['lowpass', 2500, 1], lin: true });
        tone('sawtooth', 900, 600, 0.1, 0.04, { delay: i * 0.4 + 0.3, filter: ['lowpass', 2500, 1], lin: true });
      }
    },
    timeSlow() {
      tone('sawtooth', 600, 60, 0.9, 0.1, { filter: ['lowpass', 2000, 2, 200], rev: 0.5 });
    },
    flap() {
      if (!throttle('flap', 140)) return;
      noise(0.12, 0.12, { type: 'bandpass', f0: 900, f1: 300, q: 0.9 });
    },
    shatter() {
      for (let i = 0; i < 6; i++) tone('sine', rand(3000, 6000), rand(2000, 5000), 0.08, 0.04, { delay: i * 0.025 });
      noise(0.2, 0.2, { type: 'highpass', f0: 4000 });
    },
    uiHover() {
      if (!throttle('hover', 50)) return;
      tone('triangle', 1320, 1320, 0.04, 0.03);
    },
    uiClick() {
      tone('triangle', 880, 1760, 0.07, 0.07);
    },
    // looping laser hum
    laser: { nodes: null },
    laserOn(on) {
      if (!ctx) return;
      const L = S.laser;
      if (on && !L.nodes) {
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        g.gain.setTargetAtTime(0.09, now(), 0.03);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 2400;
        f.Q.value = 4;
        const o1 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o1.frequency.value = 196;
        const o2 = ctx.createOscillator();
        o2.type = 'sawtooth';
        o2.frequency.value = 199.5;
        const o3 = ctx.createOscillator();
        o3.type = 'square';
        o3.frequency.value = 784;
        const lfo = ctx.createOscillator(),
          lg = ctx.createGain();
        lfo.frequency.value = 22;
        lg.gain.value = 900;
        lfo.connect(lg);
        lg.connect(f.frequency);
        const g3 = ctx.createGain();
        g3.gain.value = 0.25;
        o3.connect(g3);
        g3.connect(f);
        o1.connect(f);
        o2.connect(f);
        f.connect(g);
        g.connect(sfxBus);
        [o1, o2, o3, lfo].forEach((o) => o.start());
        L.nodes = { g, os: [o1, o2, o3, lfo] };
      } else if (!on && L.nodes) {
        const n = L.nodes;
        L.nodes = null;
        n.g.gain.setTargetAtTime(0.0001, now(), 0.04);
        n.os.forEach((o) => o.stop(now() + 0.25));
      }
    },
    midi,
    tone,
    noise,
  };
  return S;
})();
