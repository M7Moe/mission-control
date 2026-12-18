// Visual effects: particle bursts, XP fly-to-bar, screen shake, starfield.
import { h } from './h.js';

const reduced = () => document.documentElement.classList.contains('reduce-motion');

// ---------------- particles ----------------
let canvas, g, parts = [], raf = 0, dpr = 1;

function ensureCanvas() {
  if (canvas) return;
  canvas = h('canvas');
  document.getElementById('fx').append(canvas);
  g = canvas.getContext('2d');
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  };
  resize();
  addEventListener('resize', resize);
}

function loop() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  g.globalCompositeOperation = 'lighter';
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.life -= 1;
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.grav;
    p.x += p.vx;
    p.y += p.vy;
    const a = Math.max(0, p.life / p.max);
    g.globalAlpha = a;
    g.fillStyle = p.color;
    if (p.shape === 'spark') {
      g.strokeStyle = p.color;
      g.lineWidth = p.size * 0.6;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
      g.stroke();
    } else if (p.shape === 'ring') {
      g.strokeStyle = p.color;
      g.lineWidth = 2 * a;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (1 - a) * 3 + 4, 0, Math.PI * 2);
      g.stroke();
    } else {
      g.beginPath();
      g.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  if (parts.length) raf = requestAnimationFrame(loop);
  else raf = 0;
}

function spawn(list) {
  if (reduced()) return;
  ensureCanvas();
  parts.push(...list);
  if (!raf) raf = requestAnimationFrame(loop);
}

/** Burst at a point or an element's center. */
export function burst(at, color = '#5ce1ff', { count = 26, power = 5, spread = Math.PI * 2, angle = 0, ring = true } = {}) {
  const { x, y } = pointOf(at);
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = power * (0.35 + Math.random() * 0.9);
    const life = 34 + Math.random() * 26;
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.93, grav: 0.08, life, max: life, size: 1.5 + Math.random() * 2.2, color, shape: Math.random() < 0.5 ? 'spark' : 'dot' });
  }
  if (ring) list.push({ x, y, vx: 0, vy: 0, drag: 1, grav: 0, life: 26, max: 26, size: 10, color, shape: 'ring' });
  spawn(list);
}

/** Big multi-color explosion (boss defeat, level up). */
export function explode(at, colors = ['#ffd166', '#ff6b9a', '#5ce1ff', '#ffffff'], count = 140) {
  const { x, y } = pointOf(at);
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 2 + Math.random() * 12;
    const life = 50 + Math.random() * 60;
    list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.95, grav: 0.12, life, max: life, size: 1.5 + Math.random() * 3.5, color: colors[i % colors.length], shape: Math.random() < 0.6 ? 'spark' : 'dot' });
  }
  for (let r = 0; r < 3; r++) list.push({ x, y, vx: 0, vy: 0, drag: 1, grav: 0, life: 30 + r * 12, max: 30 + r * 12, size: 30 + r * 20, color: colors[r % colors.length], shape: 'ring' });
  spawn(list);
}

/** Gentle confetti rain from the top (graduation). */
export function confetti(colors = ['#ffd166', '#9b8cff', '#3df5a7', '#5cd6ff', '#ff6b9a']) {
  const list = [];
  for (let i = 0; i < 160; i++) {
    const life = 120 + Math.random() * 80;
    list.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, drag: 0.995, grav: 0.03, life, max: life, size: 2 + Math.random() * 3, color: colors[i % colors.length], shape: 'dot' });
  }
  spawn(list);
}

function pointOf(at) {
  if (!at) return { x: innerWidth / 2, y: innerHeight / 2 };
  if (at instanceof Element) {
    const r = at.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return at;
}

// ---------------- XP flyers ----------------
/** Fly a "+N XP" label from an element into the XP bar. Returns a promise resolved on arrival. */
export function flyXp(fromEl, text, color = '#ffd166') {
  const target = [...document.querySelectorAll('[data-xp-target]')].find((el) => el.offsetParent !== null);
  const from = pointOf(fromEl || { x: innerWidth / 2, y: innerHeight * 0.6 });
  const el = h('div.xp-fly', { style: { '--c': color, left: '0px', top: '0px' } }, text);
  document.body.append(el);
  const w = el.offsetWidth;
  const startX = from.x - w / 2;
  const startY = from.y - 20;
  if (reduced() || !target) {
    el.animate([{ transform: `translate(${startX}px, ${startY}px)`, opacity: 1 }, { transform: `translate(${startX}px, ${startY - 30}px)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => el.remove();
    return Promise.resolve();
  }
  const tr = target.getBoundingClientRect();
  const endX = tr.left + tr.width * 0.5 - w / 2;
  const endY = tr.top + tr.height / 2 - 10;
  const midX = (startX + endX) / 2 + (Math.random() - 0.5) * 120;
  const midY = Math.min(startY, endY) - 60;
  const anim = el.animate(
    [
      { transform: `translate(${startX}px, ${startY}px) scale(0.6)`, opacity: 0 },
      { transform: `translate(${startX}px, ${startY - 26}px) scale(1.15)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${midX}px, ${midY}px) scale(1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${endX}px, ${endY}px) scale(0.5)`, opacity: 0.2 },
    ],
    { duration: 1000, easing: 'cubic-bezier(.5,0,.3,1)' },
  );
  return new Promise((res) => {
    anim.onfinish = () => {
      el.remove();
      target.closest('.bar, [data-xp-pulse]')?.classList.remove('pulse');
      const bar = target.matches('.bar') ? target : target.querySelector('.bar');
      if (bar) {
        void bar.offsetWidth;
        bar.classList.add('pulse');
      }
      burst({ x: tr.left + tr.width * 0.5, y: tr.top + tr.height / 2 }, color, { count: 10, power: 3, ring: false });
      res();
    };
  });
}

export function shake(el = document.querySelector('.shell')) {
  if (reduced() || !el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 500);
}

export function haptic(ms = 10) {
  try { navigator.vibrate?.(ms); } catch {}
}

// ---------------- Starfield ----------------
export function startStarfield(getTier) {
  const c = document.getElementById('stars');
  if (!c) return;
  const ctx = c.getContext('2d');
  let stars = [];
  let w = 0, hgt = 0, d = 1, last = 0, tier = -1;
  const build = () => {
    d = Math.min(2, devicePixelRatio || 1);
    w = c.width = innerWidth * d;
    hgt = c.height = innerHeight * d;
    tier = getTier();
    const n = Math.round((innerWidth * innerHeight) / (5200 - tier * 900));
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * hgt, z: Math.random(), tw: Math.random() * Math.PI * 2,
      hue: Math.random() < 0.12 ? (Math.random() < 0.5 ? '#9b8cff' : '#5cd6ff') : '#ffffff',
    }));
  };
  build();
  addEventListener('resize', build);
  const frame = (t) => {
    requestAnimationFrame(frame);
    if (t - last < 50) return; // ~20fps is plenty for drift; saves battery
    last = t;
    if (getTier() !== tier) build();
    const motion = !reduced();
    ctx.clearRect(0, 0, w, hgt);
    for (const s of stars) {
      if (motion) {
        s.y += (0.04 + s.z * 0.22) * d;
        s.x += 0.02 * d * s.z;
        if (s.y > hgt) (s.y = -2), (s.x = Math.random() * w);
        s.tw += 0.05 + s.z * 0.05;
      }
      const a = 0.25 + s.z * 0.6 * (0.7 + 0.3 * Math.sin(s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = s.hue;
      const r = (0.4 + s.z * 1.1) * d;
      ctx.fillRect(s.x, s.y, r, r);
    }
  };
  requestAnimationFrame(frame);
}
