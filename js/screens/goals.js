// Goals: long-term goals linked to habits, tasks and milestones, with computed progress.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { openSheet, toast, progressRing } from '../ui/widgets.js';
import * as store from '../store.js';
import * as sel from '../selectors.js';
import { sfx } from '../ui/sound.js';
import { uid } from '../core/rng.js';
import { today } from '../clock.js';

function progress(g) {
  if (g.done) return 1;
  const parts = [];
  const hs = (g.linkedHabitIds || []).map((id) => sel.habitEval(id)).filter(Boolean);
  if (hs.length) parts.push(hs.reduce((s, e) => s + e.strength, 0) / hs.length);
  const ts = (g.linkedTaskIds || []).map((id) => store.get('tasks', id)).filter(Boolean);
  if (ts.length) parts.push(ts.filter((t) => t.done).length / ts.length);
  const ms = g.milestones || [];
  if (ms.length) parts.push(ms.filter((m) => m.done).length / ms.length);
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
}

function dueLabel(g) {
  if (!g.targetDate) return null;
  const days = Math.round((Date.parse(g.targetDate) - Date.parse(today())) / 864e5);
  return days < 0 ? `${-days}d overdue` : days === 0 ? 'Due today' : `${days}d left`;
}

function openEditor(goal = null) {
  const isNew = !goal;
  const d = structuredClone(goal || { id: uid('g_'), title: '', stat: sel.stats()[0]?.id || 'mind', why: '', targetDate: '', linkedHabitIds: [], linkedTaskIds: [], milestones: [], done: false });
  d.linkedHabitIds ||= []; d.linkedTaskIds ||= []; d.milestones ||= [];
  let armed = false;
  return openSheet((close) => {
    const root = h('div.stack-lg');
    const draw = () => root.replaceChildren(...build());
    const flip = (arr, id) => { const i = arr.indexOf(id); i >= 0 ? arr.splice(i, 1) : arr.push(id); draw(); };
    const tasks = store.all('tasks').filter((t) => !t.done || d.linkedTaskIds.includes(t.id));
    const build = () => [
      h('h2', isNew ? 'New goal' : 'Edit goal'),
      h('div.field', h('label.label', { for: 'g-title' }, 'Goal'), h('input.input#g-title', { value: d.title, placeholder: 'Run a half marathon', autofocus: true, oninput: (e) => (d.title = e.target.value) })),
      h('div.field', h('label.label', { for: 'g-why' }, 'Why it matters'), h('textarea.textarea#g-why', { value: d.why, rows: 2, placeholder: 'The reason that will keep you going', oninput: (e) => (d.why = e.target.value) })),
      h('div.field', h('div.label', 'Life stat'),
        h('div.row.wrap', { style: { gap: '8px' } }, sel.stats().map((s) => h('button.chip', { style: { '--c': s.color, height: '32px', padding: '0 12px' }, 'aria-pressed': String(d.stat === s.id), onclick: () => { d.stat = s.id; draw(); } }, h('span.dot'), s.name)))),
      h('div.field', h('label.label', { for: 'g-date' }, 'Target date (optional)'), h('input.input#g-date', { type: 'date', value: d.targetDate || '', onchange: (e) => (d.targetDate = e.target.value) })),
      h('div.field', h('div.label', 'Linked habits'),
        sel.habits().length ? h('div.row.wrap', { style: { gap: '8px' } }, sel.habits().map((hb) => h('button.chip', { style: { '--c': sel.statColor(hb.stat), height: '32px', padding: '0 12px' }, 'aria-pressed': String(d.linkedHabitIds.includes(hb.id)), onclick: () => flip(d.linkedHabitIds, hb.id) }, h('span.dot'), hb.title)))
          : h('div.muted', { style: { fontSize: '13px' } }, 'No active habits yet.')),
      h('div.field', h('div.label', 'Linked tasks'),
        tasks.length ? h('div.row.wrap', { style: { gap: '8px' } }, tasks.map((t) => h('button.chip', { style: { '--c': sel.statColor(t.stat), height: '32px', padding: '0 12px' }, 'aria-pressed': String(d.linkedTaskIds.includes(t.id)), onclick: () => flip(d.linkedTaskIds, t.id) }, h('span.dot'), t.title)))
          : h('div.muted', { style: { fontSize: '13px' } }, 'No open tasks.')),
      h('div.field', h('div.label', 'Milestones'),
        h('div.stack', { style: { gap: '8px' } },
          d.milestones.map((m) => h('div.row', { dataset: { key: m.id }, style: { gap: '8px' } },
            h('input.input.grow', { value: m.title, 'aria-label': 'Milestone', oninput: (e) => (m.title = e.target.value) }),
            h('button.icon-btn', { 'aria-label': 'Remove milestone', onclick: () => { d.milestones = d.milestones.filter((x) => x !== m); draw(); } }, icon('x')))),
          h('button.btn.small.ghost', { onclick: () => { d.milestones.push({ id: uid('m_'), title: '', done: false }); draw(); setTimeout(() => [...root.querySelectorAll('.row[data-key] input')].at(-1)?.focus(), 30); } }, icon('plus'), 'Add milestone'))),
      h('div.row', { style: { gap: '8px', marginTop: '4px' } },
        !isNew ? h('button.btn.ghost', { onclick: (e) => { if (!armed) { armed = true; e.currentTarget.lastChild.textContent = 'Tap to confirm'; return; } store.remove('goals', goal.id); close(); } }, icon('trash'), h('span', 'Delete')) : null,
        h('div.grow'),
        h('button.btn.primary', { onclick: () => {
          if (!d.title.trim()) { root.querySelector('#g-title')?.focus(); return; }
          d.title = d.title.trim();
          d.milestones = d.milestones.filter((m) => m.title.trim());
          store.put('goals', d);
          sfx.chime?.();
          close();
        } }, isNew ? 'Set goal' : 'Save')),
    ];
    draw();
    return root;
  }, { label: isNew ? 'New goal' : 'Edit goal' });
}

function goalCard(g) {
  const stat = sel.statById(g.stat);
  const p = progress(g);
  const habits = (g.linkedHabitIds || []).map((id) => store.get('habits', id)).filter(Boolean);
  const tasks = (g.linkedTaskIds || []).map((id) => store.get('tasks', id)).filter(Boolean);
  const due = dueLabel(g);
  const toggleMs = (m) => store.put('goals', { ...g, milestones: g.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) });
  return h('section.panel.bracket.goal-card', { dataset: { key: g.id }, class: g.done ? 'achieved' : '', style: { '--c': stat.color } },
    h('div.goal-top',
      progressRing({ size: 76, stroke: 6, pct: p, color: stat.color, label: h('b.num', `${Math.round(p * 100)}%`) }),
      h('div.grow.goal-head',
        h('div.row.wrap', { style: { gap: '6px' } }, h('span.chip', { style: { '--c': stat.color } }, h('span.dot'), stat.name), due ? h('span.chip.plain', due) : null, g.done ? h('span.chip', { style: { '--c': 'var(--xp)' } }, 'Achieved') : null),
        h('h3.goal-title', g.title),
        g.why ? h('p.goal-why', g.why) : null),
      h('button.icon-btn', { 'aria-label': 'Edit goal', onclick: () => openEditor(g) }, icon('edit'))),
    habits.length || tasks.length ? h('div.goal-links',
      habits.map((hb) => h('a.goal-link', { href: `#/habit/${hb.id}` }, icon('habits'), hb.title, h('span.num', `${sel.habitEval(hb.id)?.strengthPct ?? 0}%`))),
      tasks.map((t) => h('span.goal-link' + (t.done ? '.done' : ''), icon('tasks'), t.title))) : null,
    g.milestones?.length ? h('ul.list-reset.goal-ms', g.milestones.map((m) => h('li', { dataset: { key: m.id } },
      h('button.ms-check', { role: 'checkbox', 'aria-checked': String(!!m.done), 'aria-label': m.title, onclick: () => toggleMs(m) }, m.done ? icon('check') : null),
      h('span', { class: m.done ? 'done' : '' }, m.title)))) : null,
    h('div.row', { style: { justifyContent: 'flex-end', marginTop: '12px' } },
      h('button.btn.small' + (g.done ? '.ghost' : '.primary'), { onclick: () => {
        store.put('goals', { ...g, done: !g.done, doneDay: g.done ? null : today() });
        if (!g.done) { sfx.chime?.(); toast('Goal achieved. Well earned.', { icon: '★', color: 'var(--xp)' }); }
      } }, icon('check'), g.done ? 'Reopen' : 'Mark achieved')));
}

export default {
  title: 'Goals',
  narrow: true,
  render(root) {
    const goals = store.all('goals').sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.createdAt - b.createdAt);
    root.append(
      h('header.screen-head', h('div', h('div.label', 'Long range'), h('h1.display', 'Goals')),
        h('button.btn.primary', { onclick: () => openEditor() }, icon('plus'), 'New goal')),
      goals.length ? h('div.goal-list', goals.map(goalCard))
        : h('div.empty', h('b', 'No goals charted'), 'Set one big destination, then link the habits and tasks that get you there.'),
    );
  },
};
