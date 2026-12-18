// Focus Reactor: Pomodoro timer that survives navigation and reloads.
import { h, svg } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { sparkline, statChip, openSheet, toast } from '../ui/widgets.js';
import { burst } from '../ui/fx.js';
import { sfx } from '../ui/sound.js';
import { emit } from '../events.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { now, today } from '../clock.js';
import { addDays, daysBetween } from '../core/dates.js';

const KEY = 'mc.focus';
const BASE_TITLE = 'Focus · Mission Control';
const MODES = { work: 'Focus', short: 'Short break', long: 'Long break' };
const R = 128;
const C = 2 * Math.PI * R;

// ---------- persisted timer state ----------
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { s = {}; }
  return { mode: 'work', endsAt: null, pausedRemaining: null, taskId: null, stat: 'craft', round: 1, sid: null, dur: null, counted: null, ...s };
}
const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));
const cfg = () => ({ work: 25, short: 5, long: 15, rounds: 4, ...(store.setting('focus') || {}) });
const modeMs = (mode, c = cfg()) => Math.max(1, c[mode]) * 60000;
const fullMs = (s) => s.dur || modeMs(s.mode);
const status = (s) => (s.endsAt ? 'running' : s.pausedRemaining != null ? 'paused' : 'idle');
function remaining(s) {
  if (s.endsAt) return Math.max(0, s.endsAt - now());
  if (s.pausedRemaining != null) return s.pausedRemaining;
  return modeMs(s.mode);
}
const fmt = (ms) => {
  const t = Math.ceil(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const modeColor = (s) => (s.mode === 'work' ? sel.statById(s.stat).color : s.mode === 'short' ? 'var(--good)' : 'var(--accent-2)');

// ---------- transitions ----------
function nextAfter(s) {
  const c = cfg();
  if (s.mode === 'work') return { ...s, mode: s.round >= c.rounds ? 'long' : 'short' };
  return { ...s, mode: 'work', round: s.mode === 'long' ? 1 : s.round + 1 };
}
const clearRun = (s) => ({ ...s, endsAt: null, pausedRemaining: null, sid: null, dur: null });

/** Complete the running block. Safe to call repeatedly: guarded by session id. */
function finish(celebrate = true) {
  let s = load();
  if (!s.endsAt || s.endsAt > now()) return;
  const wasWork = s.mode === 'work';
  const sid = s.sid;
  const minutes = Math.max(1, Math.round(fullMs(s) / 60000));
  const alreadyCounted = sid && s.counted === sid;
  s = nextAfter(clearRun({ ...s, counted: wasWork ? sid : s.counted }));
  save(s);
  if (wasWork && !alreadyCounted) {
    const prev = load();
    actions.completeFocus({ minutes, taskId: prev.taskId, stat: prev.stat, el: document.querySelector('.rx-core-btn') });
  }
  if (celebrate) {
    sfx.chime();
    const ring = document.querySelector('.reactor');
    if (ring) burst(ring, wasWork ? sel.statById(s.stat).color : '#3df5a7', { count: 44, power: 7 });
    toast(wasWork ? `Focus complete. ${s.mode === 'long' ? 'Long' : 'Short'} break ready.` : 'Break over. Ready when you are.', { icon: wasWork ? '✦' : '◉', color: wasWork ? 'var(--xp)' : 'var(--good)' });
  }
  emit('rerender');
}

function start() {
  let s = load();
  const ms = s.pausedRemaining != null ? s.pausedRemaining : modeMs(s.mode);
  if (s.pausedRemaining == null) s.dur = ms;
  s.sid = s.sid || `s_${now()}_${Math.random().toString(36).slice(2, 7)}`;
  s.endsAt = now() + ms;
  s.pausedRemaining = null;
  save(s);
  sfx.tap();
  emit('rerender');
}
function pause() {
  const s = load();
  if (!s.endsAt) return;
  s.pausedRemaining = Math.max(0, s.endsAt - now());
  s.endsAt = null;
  save(s);
  sfx.tap();
  emit('rerender');
}
function reset() {
  save(clearRun(load()));
  emit('rerender');
}
function skip() {
  save(nextAfter(clearRun(load())));
  sfx.tap();
  emit('rerender');
}
function setMode(mode) {
  const s = load();
  if (status(s) !== 'idle') return;
  save({ ...s, mode });
  emit('rerender');
}
function patch(p) {
  save({ ...load(), ...p });
  emit('rerender');
}

// ---------- settings sheet ----------
function stepper(label, value, min, max, unit, onChange) {
  const val = h('b.num.fx-step-val', `${value}`);
  let v = value;
  const set = (n) => { v = Math.max(min, Math.min(max, n)); val.textContent = String(v); onChange(v); };
  return h('div.fx-step',
    h('div.grow', h('div.fx-step-label', label), h('span.muted', { style: { fontSize: '12px' } }, unit)),
    h('button.icon-btn.fx-step-btn', { 'aria-label': `Decrease ${label}`, onclick: () => set(v - 1) }, '−'),
    val,
    h('button.icon-btn.fx-step-btn', { 'aria-label': `Increase ${label}`, onclick: () => set(v + 1) }, '+'),
  );
}
function openSettings() {
  openSheet((close) => {
    const c = { ...cfg() };
    const upd = (k) => (v) => { c[k] = v; store.setSetting('focus', { ...c }); };
    return h('div.stack',
      h('h2', 'Reactor settings'),
      stepper('Focus', c.work, 1, 120, 'minutes', upd('work')),
      stepper('Short break', c.short, 1, 60, 'minutes', upd('short')),
      stepper('Long break', c.long, 1, 90, 'minutes', upd('long')),
      stepper('Rounds', c.rounds, 1, 12, 'focus blocks before a long break', upd('rounds')),
      h('button.btn.primary.block', { onclick: close }, 'Done'),
    );
  }, { label: 'Focus settings' });
}

// ---------- views ----------
function reactor(s) {
  const st = status(s);
  const rem = remaining(s);
  const frac = st === 'idle' ? 1 : rem / fullMs(s);
  const color = modeColor(s);
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r1 = 150 - (big ? 9 : 5), r2 = 150;
    ticks += `<line x1="${(160 + Math.sin(a) * r1).toFixed(1)}" y1="${(160 - Math.cos(a) * r1).toFixed(1)}" x2="${(160 + Math.sin(a) * r2).toFixed(1)}" y2="${(160 - Math.cos(a) * r2).toFixed(1)}" stroke-opacity="${big ? 0.5 : 0.2}"/>`;
  }
  const art = svg(`<svg class="rx-svg" viewBox="0 0 320 320" aria-hidden="true">
    <g class="rx-ticks" stroke="currentColor" stroke-width="1.5">${ticks}</g>
    <circle class="rx-track" cx="160" cy="160" r="${R}" fill="none" stroke-width="10"/>
    <circle class="rx-fill" cx="160" cy="160" r="${R}" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - frac)).toFixed(2)}" transform="rotate(-90 160 160)"/>
  </svg>`);
  return h('div.reactor', { class: `${st} m-${s.mode}`, style: { '--c': color }, role: 'timer', 'aria-label': `${MODES[s.mode]} timer` },
    h('div.rx-glow'),
    h('div.rx-core'),
    art,
    h('div.rx-center',
      h('div.rx-mode', MODES[s.mode]),
      h('div.rx-time.num', fmt(rem)),
      h('div.rx-sub', s.mode === 'work' ? `Round ${s.round} of ${cfg().rounds}` : 'No XP for rest. Recover.'),
    ),
  );
}

function controls(s) {
  const st = status(s);
  return h('div.rx-controls',
    h('button.btn.ghost.rx-side', { onclick: reset, disabled: st === 'idle', 'aria-label': 'Reset' }, icon('reset'), 'Reset'),
    st === 'running'
      ? h('button.btn.primary.rx-main.rx-core-btn', { onclick: pause }, icon('pause'), 'Pause')
      : h('button.btn.primary.rx-main.rx-core-btn', { onclick: start }, icon('play'), st === 'paused' ? 'Resume' : s.mode === 'work' ? 'Start focus' : 'Start break'),
    h('button.btn.ghost.rx-side', { onclick: skip, 'aria-label': 'Skip' }, 'Skip'),
  );
}

function modeTabs(s) {
  const locked = status(s) !== 'idle';
  return h('div.seg.rx-modes', { role: 'group', 'aria-label': 'Timer mode' },
    Object.entries(MODES).map(([k, label]) => h('button', { 'aria-pressed': String(s.mode === k), disabled: locked && s.mode !== k, onclick: () => setMode(k) }, label)),
  );
}

function linkPanel(s) {
  const tasks = sel.openTasks();
  const stats = sel.stats();
  const sig = tasks.map((t) => t.id).join(',');
  const select = h('select.select', {
    'aria-label': 'Link to task', dataset: { key: `tsel:${sig}:${s.taskId || ''}` },
    onchange: (e) => {
      const id = e.target.value || null;
      const t = id ? store.get('tasks', id) : null;
      patch({ taskId: id, stat: t?.stat || load().stat });
    },
  },
    h('option', { value: '', selected: !s.taskId }, 'No task (just a stat)'),
    tasks.map((t) => h('option', { value: t.id, selected: s.taskId === t.id }, t.title)),
  );
  return h('section.panel.fx-link',
    h('div.panel-head', h('h2.label.panel-title', 'Fuel')),
    h('div.stack',
      h('div.field', h('label.label', 'Task'), select),
      h('div.field', h('span.label', 'Life stat'),
        h('div.fx-chips', stats.map((x) => h('button.chip', {
          style: { '--c': x.color }, 'aria-pressed': String(s.stat === x.id),
          onclick: () => patch({ stat: x.id }),
        }, h('span.dot'), x.name))),
      ),
    ),
  );
}

function sessionsPanel() {
  const day = today();
  const all = store.where('focusSessions', (f) => f.completed);
  const todays = all.filter((f) => f.day === day).sort((a, b) => b.ts - a.ts);
  const total = todays.reduce((a, f) => a + f.minutes, 0);
  const days = daysBetween(addDays(day, -13), day);
  const by = {};
  for (const f of all) by[f.day] = (by[f.day] || 0) + f.minutes;
  const series = days.map((d) => by[d] || 0);
  const week = series.reduce((a, b) => a + b, 0);
  return h('section.panel.fx-sessions',
    h('div.panel-head', h('h2.label.panel-title', 'Today'), h('span.num.fx-total', `${total} min`)),
    todays.length
      ? h('ul.list-reset.fx-list', todays.map((f) => {
        const t = f.taskId ? store.get('tasks', f.taskId) : null;
        const stat = sel.statById(f.stat);
        const time = new Date(f.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return h('li.fx-item', { dataset: { key: f.id }, style: { '--c': stat.color } },
          h('i.fx-pip'), h('div.grow', h('div.fx-item-title', t ? t.title : `${stat.name} focus`), h('div.muted', { style: { fontSize: '12px' } }, time)),
          h('b.num', `${f.minutes}m`));
      }))
      : h('div.empty', h('b', 'No sessions yet'), 'Complete a focus block to earn XP.'),
    h('div.fx-spark',
      h('div.row-between', h('span.label', 'Last 14 days'), h('span.muted.num', { style: { fontSize: '12px' } }, `${week} min`)),
      sparkline(series, { w: 320, hgt: 44, color: 'var(--accent)' }),
    ),
  );
}

// ---------- screen ----------
export default {
  title: 'Focus',
  narrow: false,
  render(root) {
    const s = load();

    root.append(
      h('header.screen-head',
        h('div', h('div.label', 'Focus Reactor'), h('h1.display', 'Focus')),
        h('button.icon-btn', { 'aria-label': 'Timer settings', onclick: openSettings }, icon('settings')),
      ),
      h('div.fx-layout',
        h('div.fx-main',
          h('section.panel.bracket.fx-timer', modeTabs(s), reactor(s), controls(s)),
        ),
        h('div.fx-side', linkPanel(s), sessionsPanel()),
      ),
    );

    const tick = () => {
      const cur = load();
      if (cur.endsAt && cur.endsAt <= now()) { finish(true); return; }
      const st = status(cur);
      const rem = remaining(cur);
      const t = document.querySelector('.rx-time');
      if (t) { const txt = fmt(rem); if (t.textContent !== txt) t.textContent = txt; }
      const f = document.querySelector('.rx-fill');
      if (f) f.setAttribute('stroke-dashoffset', (C * (1 - (st === 'idle' ? 1 : rem / fullMs(cur)))).toFixed(2));
      document.title = st === 'running' ? `${fmt(rem)} · ${MODES[cur.mode]}` : BASE_TITLE;
    };
    const iv = setInterval(tick, 250);
    return () => {
      clearInterval(iv);
      document.title = BASE_TITLE;
    };
  },
};
