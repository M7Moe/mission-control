// Synthesized sound effects (Web Audio, no files). Respects the mute setting.
import * as store from '../store.js';

let ctx = null;
let master = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// iOS needs a user gesture before audio can start
export function unlockAudio() {
  const once = () => { ac(); window.removeEventListener('pointerdown', once); };
  window.addEventListener('pointerdown', once, { once: true });
}

const enabled = () => store.setting('sound') !== false;
const pack = () => store.setting('equipped')?.sound || 'classic';

function tone({ f = 440, f2 = null, type = 'sine', t = 0, dur = 0.12, vol = 0.5, attack = 0.005 }) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + t;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise({ t = 0, dur = 0.4, vol = 0.4, from = 1200, to = 80 }) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + t;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(from, t0);
  filt.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt).connect(g).connect(master);
  src.start(t0);
}

const PACKS = {
  classic: { wave: 'triangle', base: 880 },
  crystal: { wave: 'sine', base: 1318 },
  arcade: { wave: 'square', base: 660 },
};

export const sfx = {
  tick() {
    if (!enabled()) return;
    const p = PACKS[pack()] || PACKS.classic;
    tone({ f: p.base, f2: p.base * 1.5, type: p.wave, dur: 0.09, vol: 0.35 });
    tone({ f: p.base * 2, type: 'sine', t: 0.05, dur: 0.18, vol: 0.18 });
  },
  untick() {
    if (!enabled()) return;
    tone({ f: 520, f2: 330, type: 'sine', dur: 0.12, vol: 0.18 });
  },
  tap() {
    if (!enabled()) return;
    tone({ f: 1200, type: 'sine', dur: 0.035, vol: 0.12 });
  },
  xp() {
    if (!enabled()) return;
    tone({ f: 1568, type: 'sine', dur: 0.08, vol: 0.12 });
  },
  chime() {
    if (!enabled()) return;
    [784, 988, 1175].forEach((f, i) => tone({ f, type: 'triangle', t: i * 0.07, dur: 0.35, vol: 0.25 }));
  },
  levelup() {
    if (!enabled()) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, type: 'sawtooth', t: i * 0.09, dur: 0.5, vol: 0.14 }));
    [1047, 1568].forEach((f, i) => tone({ f, type: 'sine', t: 0.5 + i * 0.12, dur: 1.2, vol: 0.22 }));
    noise({ dur: 1.2, vol: 0.12, from: 6000, to: 300 });
  },
  unlock() {
    if (!enabled()) return;
    tone({ f: 220, f2: 880, type: 'sawtooth', dur: 0.6, vol: 0.12 });
    [880, 1320].forEach((f, i) => tone({ f, type: 'sine', t: 0.55 + i * 0.1, dur: 0.8, vol: 0.2 }));
  },
  hit() {
    if (!enabled()) return;
    noise({ dur: 0.18, vol: 0.5, from: 3000, to: 200 });
    tone({ f: 160, f2: 60, type: 'square', dur: 0.15, vol: 0.25 });
  },
  boom() {
    if (!enabled()) return;
    noise({ dur: 1.4, vol: 0.9, from: 2000, to: 40 });
    tone({ f: 90, f2: 30, type: 'sine', dur: 1.0, vol: 0.7 });
    [523, 784, 1047].forEach((f, i) => tone({ f, type: 'triangle', t: 0.6 + i * 0.1, dur: 0.7, vol: 0.18 }));
  },
  loot() {
    if (!enabled()) return;
    [1319, 1568, 2093, 2637].forEach((f, i) => tone({ f, type: 'sine', t: i * 0.06, dur: 0.4, vol: 0.16 }));
  },
  breathIn() {
    if (!enabled()) return;
    tone({ f: 196, f2: 294, type: 'sine', dur: 4, vol: 0.06, attack: 1.5 });
  },
  breathOut() {
    if (!enabled()) return;
    tone({ f: 294, f2: 196, type: 'sine', dur: 4, vol: 0.06, attack: 0.5 });
  },
  gong() {
    if (!enabled()) return;
    [110, 220, 331, 441].forEach((f, i) => tone({ f, type: 'sine', dur: 3 - i * 0.4, vol: 0.18 / (i + 1), attack: 0.01 }));
  },
};
