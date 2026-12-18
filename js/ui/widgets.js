// Reusable UI pieces.
import { h, svg, esc } from './h.js';
import { icon } from './icons.js';
import { addDays, weekStart, daysBetween, MONTH_LABEL, parseDay } from '../core/dates.js';

// ---------- rings ----------
export function ringSvg(size, stroke, pct) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, pct)));
  return svg(`<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/>
    <circle class="fill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
  </svg>`);
}

export function progressRing({ size = 64, stroke = 5, pct = 0, color = 'var(--accent)', label = null, cls = '' }) {
  return h('div.ring', { class: cls, style: { '--c': color, width: `${size}px`, height: `${size}px` } }, ringSvg(size, stroke, pct), label != null ? h('div.ring-label', label) : null);
}

/** One-tap check button. pct = habit strength (outer ring). */
export function ringButton({ done, pct = 0, color, onTap, label = 'Complete' }) {
  return h('button.ring-btn', {
    class: done ? 'done' : '', style: { '--c': color }, 'aria-pressed': String(!!done), 'aria-label': label,
    onclick: (e) => {
      e.stopPropagation();
      const b = e.currentTarget;
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
      setTimeout(() => b.classList.remove('pop'), 450);
      onTap?.(b);
    },
  }, ringSvg(52, 3, pct), h('span.core', icon('check')));
}

// ---------- bars ----------
export function bar(pct, { color = 'var(--xp)', cls = '', ticks = false, attrs = {} } = {}) {
  return h('div.bar', { class: `${cls} ${ticks ? 'ticks' : ''}`, style: { '--p': Math.max(0, Math.min(1, pct)), '--c': color }, ...attrs }, h('i'));
}

// ---------- chips ----------
export function statChip(stat) {
  return h('span.chip', { style: { '--c': stat.color } }, h('span.dot'), stat.name);
}

// ---------- heatmap ----------
/** GitHub-style year heatmap. history: day -> status. */
export function heatmap(history, today, { color = 'var(--accent)', weeks = 53 } = {}) {
  const end = addDays(weekStart(today), 6);
  const start = addDays(weekStart(today), -(weeks - 1) * 7);
  const wrap = h('div.heatmap', { style: { '--c': color }, role: 'img', 'aria-label': 'Completion heatmap' });
  for (const d of daysBetween(start, end)) {
    const st = d > today ? 'future' : history[d] || 'blank';
    wrap.append(h('i', { class: st === 'off' ? 'blank' : st, title: `${d}: ${st}` }));
  }
  requestAnimationFrame(() => (wrap.scrollLeft = wrap.scrollWidth));
  return wrap;
}

export function monthLabels(today, weeks = 53) {
  const start = addDays(weekStart(today), -(weeks - 1) * 7);
  const row = h('div.row', { style: { gap: '0', fontSize: '10px', color: 'var(--text-2)' } });
  let lastM = -1;
  for (let i = 0; i < weeks; i++) {
    const m = parseDay(addDays(start, i * 7)).m;
    row.append(h('span', { style: { width: '14px', flex: 'none' } }, m !== lastM ? MONTH_LABEL[m - 1] : ''));
    lastM = m;
  }
  return row;
}

// ---------- radar ----------
export function radar(stats, values, { size = 260, max = null } = {}) {
  const n = stats.length;
  const cx = size / 2, cy = size / 2, R = size / 2 - 34;
  const m = max || Math.max(1, ...values);
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  let grid = '';
  for (let k = 1; k <= 4; k++) {
    grid += `<polygon points="${stats.map((_, i) => pt(i, (R * k) / 4).join(',')).join(' ')}" fill="none" stroke="rgba(148,176,255,${k === 4 ? 0.25 : 0.1})" stroke-width="1"/>`;
  }
  const axes = stats.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}" stroke="rgba(148,176,255,.12)"/>`).join('');
  const poly = stats.map((_, i) => pt(i, Math.max(0.06, values[i] / m) * R).join(',')).join(' ');
  const dots = stats.map((s, i) => { const [x, y] = pt(i, Math.max(0.06, values[i] / m) * R); return `<circle cx="${x}" cy="${y}" r="4" fill="${s.color}" style="filter:drop-shadow(0 0 6px ${s.color})"/>`; }).join('');
  const labels = stats.map((s, i) => { const [x, y] = pt(i, R + 20); return `<text x="${x}" y="${y}" fill="${s.color}" font-size="11" font-weight="800" letter-spacing="1.5" text-anchor="middle" dominant-baseline="middle" font-family="var(--font-display)">${esc(s.name)}</text>`; }).join('');
  return svg(`<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size}px;margin:0 auto" role="img" aria-label="Life stats radar">
    <defs><radialGradient id="rg"><stop offset="0" stop-color="var(--accent)" stop-opacity=".45"/><stop offset="1" stop-color="var(--accent-2)" stop-opacity=".15"/></radialGradient></defs>
    ${grid}${axes}
    <polygon points="${poly}" fill="url(#rg)" stroke="var(--accent)" stroke-width="1.5" stroke-linejoin="round" style="filter:drop-shadow(0 0 10px color-mix(in srgb,var(--accent) 50%,transparent))"/>
    ${dots}${labels}
  </svg>`);
}

// ---------- sparkline ----------
export function sparkline(values, { w = 120, hgt = 32, color = 'var(--accent)' } = {}) {
  const m = Math.max(1, ...values);
  const step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(hgt - 2 - (v / m) * (hgt - 4)).toFixed(1)}`).join(' ');
  return svg(`<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
}

// ---------- sheet ----------
let openCount = 0;
/** Opens a bottom sheet (mobile) / modal (desktop). content: Node or (close) => Node. Returns close(). */
export function openSheet(content, { label = 'Dialog', onClose } = {}) {
  const root = document.getElementById('overlay');
  const layer = h('div', { style: { position: 'absolute', inset: '0' } });
  const scrim = h('div.scrim');
  const sheet = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    layer.classList.remove('overlay-open');
    openCount--;
    if (!openCount) root.style.pointerEvents = 'none';
    removeEventListener('keydown', onKey);
    setTimeout(() => layer.remove(), 360);
    onClose?.();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  addEventListener('keydown', onKey);
  scrim.addEventListener('click', close);
  sheet.append(typeof content === 'function' ? content(close) : content);
  layer.append(scrim, sheet);
  root.append(layer);
  root.style.pointerEvents = 'auto';
  openCount++;
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('overlay-open')));
  setTimeout(() => sheet.querySelector('[autofocus]')?.focus({ preventScroll: true }), 80);
  return close;
}

// ---------- toast ----------
export function toast(text, { icon: ic = '✦', color = 'var(--accent)', ms = 2600, action = null } = {}) {
  const root = document.getElementById('toasts');
  const t = h('div.toast', { style: { '--c': color }, role: 'status' }, h('span.t-icon', ic), h('div.grow', text), action ? h('button.btn.small.ghost', { onclick: () => { action.fn(); dismiss(); } }, action.label) : null);
  const dismiss = () => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 300);
  };
  root.append(t);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(dismiss, ms);
  return dismiss;
}

// ---------- full-screen moment ----------
/** opts: {kicker, big, title, sub, color, body:Node, actions:[{label, primary, fn}], ms} → Promise on close */
export function moment({ kicker = '', big = '', title = '', sub = '', color = 'var(--accent)', body = null, actions = null, ms = 0, rays = true }) {
  return new Promise((resolve) => {
    const m = h('div.moment', { style: { '--mc': color }, role: 'dialog', 'aria-label': title || kicker },
      rays ? h('div.rays') : null,
      h('div.moment-inner',
        kicker ? h('div.kicker', kicker) : null,
        big ? h('div.big', big) : null,
        title ? h('div.title', title) : null,
        sub ? h('div.sub', sub) : null,
        body,
        h('div.actions', (actions || [{ label: 'Continue', primary: true }]).map((a) => h(`button.btn${a.primary ? '.primary' : '.ghost'}`, { onclick: () => close(a) }, a.label))),
      ),
    );
    let done = false;
    const close = (a) => {
      if (done) return;
      done = true;
      m.classList.add('out');
      setTimeout(() => m.remove(), 280);
      a?.fn?.();
      resolve(a);
    };
    document.body.append(m);
    setTimeout(() => m.querySelector('.btn.primary')?.focus({ preventScroll: true }), 700);
    if (ms) setTimeout(() => close(null), ms);
  });
}

/** Simple sequential queue so moments never stack on top of each other. */
let chain = Promise.resolve();
export function queueMoment(fnReturningPromise) {
  chain = chain.then(() => fnReturningPromise()).catch(console.error);
  return chain;
}

export function emptyState(title, text) {
  return h('div.empty', h('b', title), text);
}

export function lockedTease(feature) {
  return h('div.locked-tease', h('span.lock', icon('lock')), h('div.grow', h('div', { style: { color: 'var(--text-1)', fontWeight: 600 } }, feature.title), `Unlocks at level ${feature.level}`));
}
