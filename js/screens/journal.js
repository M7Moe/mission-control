// Captain's Log: one line a day plus mood.
import { h, svg } from '../ui/h.js';
import { toast } from '../ui/widgets.js';
import { sfx } from '../ui/sound.js';
import { emit } from '../events.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { today } from '../clock.js';
import { addDays, daysBetween, weekStart, prettyDay, parseDay, MONTH_LABEL } from '../core/dates.js';

const MAX = 140;
const MOODS = [
  { v: 1, name: 'Rough', color: '#ff6b6b', mouth: 'M9 16.5c1.2-1.6 4.8-1.6 6 0' },
  { v: 2, name: 'Low', color: '#ffb547', mouth: 'M9 16c1.2-.8 4.8-.8 6 0' },
  { v: 3, name: 'Okay', color: '#a7b0cc', mouth: 'M9 15.5h6' },
  { v: 4, name: 'Good', color: '#5cd6ff', mouth: 'M9 14.5c1.2 1.4 4.8 1.4 6 0' },
  { v: 5, name: 'Great', color: '#3df5a7', mouth: 'M8.5 14c1.4 2.6 5.6 2.6 7 0Z' },
];
const moodOf = (v) => MOODS.find((m) => m.v === v) || null;
const moodColor = (v) => moodOf(v)?.color || 'var(--muted)';

function face(m) {
  return svg(`<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5"/><circle cx="9" cy="10" r=".6" fill="currentColor"/><circle cx="15" cy="10" r=".6" fill="currentColor"/><path d="${m.mouth}"/></svg>`);
}

// UI-only draft, re-seeded when the day changes
let draft = { day: null, text: '', mood: null, dirty: false };
function seed() {
  const day = today();
  const e = store.get('journal', day);
  if (draft.day !== day) draft = { day, text: e?.text || '', mood: e?.mood ?? null, dirty: false };
  else if (!draft.dirty && e) { draft.text = e.text || ''; draft.mood = e.mood ?? null; }
}

function save() {
  const text = draft.text.trim().slice(0, MAX);
  if (!text && !draft.mood) return;
  const had = !!store.get('journal', today())?.text;
  actions.saveJournal(text, draft.mood);
  draft.dirty = false;
  sfx.tap();
  toast(had ? 'Log updated.' : 'Logged. Spirit +XP for today.', { icon: '✎', color: 'var(--stat-spirit)' });
  emit('rerender');
}

function moodPicker() {
  return h('div.jr-moods', { role: 'radiogroup', 'aria-label': 'Mood' },
    MOODS.map((m) => h('button.jr-mood', {
      type: 'button', role: 'radio', 'aria-checked': String(draft.mood === m.v), 'aria-label': m.name, style: { '--c': m.color },
      onclick: () => { draft.mood = draft.mood === m.v ? null : m.v; draft.dirty = true; sfx.tap(); emit('rerender'); },
    }, face(m), h('span', m.name))),
  );
}

function todayPanel() {
  const saved = store.get('journal', today());
  const counter = h('span.jr-count.num', `${draft.text.length}/${MAX}`);
  const input = h('input.input.jr-input', {
    type: 'text', maxLength: MAX, placeholder: 'One line for today…', value: draft.text, autocomplete: 'off', 'aria-label': 'Today in one line',
    oninput: (e) => {
      draft.text = e.target.value;
      draft.dirty = true;
      const c = document.querySelector('.jr-count');
      if (c) c.textContent = `${draft.text.length}/${MAX}`;
    },
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } },
  });
  const can = !!(draft.text.trim() || draft.mood);
  return h('section.panel.bracket.jr-today',
    h('div.panel-head', h('h2.label.panel-title', prettyDay(today(), today())), saved ? h('span.chip', { style: { '--c': 'var(--good)' } }, 'Logged') : null),
    h('div.stack-lg',
      h('div.field', input, h('div.jr-count-row', counter)),
      h('div.field', h('span.label', 'Mood'), moodPicker()),
      h('button.btn.primary.block', { disabled: !can, onclick: save }, saved ? 'Update log' : 'Save log'),
    ),
  );
}

function moodTrend() {
  const day = today();
  const days = daysBetween(addDays(day, -29), day);
  const W = 300, H = 64, pad = 8;
  const pts = days.map((d, i) => {
    const m = store.get('journal', d)?.mood;
    return m ? { d, m, x: pad + (i / 29) * (W - pad * 2), y: H - pad - ((m - 1) / 4) * (H - pad * 2) } : null;
  });
  const have = pts.filter(Boolean);
  if (have.length < 2) return h('div.muted', { style: { fontSize: '13px' } }, 'Your 30-day mood line appears after a couple of entries.');
  let path = '';
  let open = false;
  for (const p of pts) {
    if (!p) { open = false; continue; }
    path += `${open ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
    open = true;
  }
  const dots = have.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6" fill="${moodColor(p.m)}"/>`).join('');
  const avg = have.reduce((a, p) => a + p.m, 0) / have.length;
  return h('div',
    svg(`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" role="img" aria-label="Mood over the last 30 days">
      <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="rgba(148,176,255,.12)" stroke-dasharray="3 5"/>
      <path d="${path}" fill="none" stroke="var(--accent)" stroke-opacity=".6" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${dots}</svg>`),
    h('div.row-between', { style: { marginTop: '6px' } }, h('span.muted', { style: { fontSize: '12px' } }, `${have.length} entries`), h('span.muted', { style: { fontSize: '12px' } }, `average: ${moodOf(Math.round(avg))?.name || '-'}`)),
  );
}

function weekLabel(ws) {
  const { m, d } = parseDay(ws);
  return `Week of ${d} ${MONTH_LABEL[m - 1]}`;
}

function archive() {
  const day = today();
  const past = store.where('journal', (e) => e.day < day && (e.text || e.mood)).sort((a, b) => b.day.localeCompare(a.day));
  if (!past.length) return h('div.empty', h('b', 'The log is empty'), 'Entries from earlier days collect here.');
  const weeks = new Map();
  for (const e of past) {
    const ws = weekStart(e.day);
    if (!weeks.has(ws)) weeks.set(ws, []);
    weeks.get(ws).push(e);
  }
  return h('div.stack-lg', [...weeks].map(([ws, list]) => {
    const strip = daysBetween(ws, addDays(ws, 6)).map((d) => {
      const m = store.get('journal', d)?.mood;
      return h('i.jr-dot', { style: { '--c': m ? moodColor(m) : 'transparent' }, class: m ? 'on' : '', title: d });
    });
    return h('section.panel.jr-week', { dataset: { key: ws } },
      h('div.panel-head', h('h3.label', weekLabel(ws)), h('div.jr-strip', strip)),
      h('ul.list-reset.jr-list', list.map((e) => h('li.jr-entry', { dataset: { key: e.id }, style: { '--c': moodColor(e.mood) } },
        h('i.jr-pip'),
        h('div.grow', h('div.jr-date', prettyDay(e.day, day)), e.text ? h('div.jr-text', e.text) : h('div.muted', { style: { fontSize: '13px' } }, 'Mood only')),
        e.mood ? h('span.jr-mood-name', moodOf(e.mood)?.name) : null,
      ))),
    );
  }));
}

export default {
  title: 'Log',
  narrow: true,
  render(root) {
    seed();
    root.append(
      h('header.screen-head', h('div', h('div.label', "Captain's Log"), h('h1.display', 'Log'))),
      h('div.stack-lg',
        todayPanel(),
        h('section.panel', h('div.panel-head', h('h2.label.panel-title', 'Last 30 days')), moodTrend()),
        h('div.jr-archive', archive()),
      ),
    );
  },
};
