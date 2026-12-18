// Habit editor sheet: title, if-then plan, stat, difficulty, schedule.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { openSheet, toast } from '../ui/widgets.js';
import * as actions from '../actions.js';
import * as sel from '../selectors.js';
import { sfx } from '../ui/sound.js';
import { WEEKDAY_LABEL } from '../core/dates.js';

export function openHabitEditor(habit = null, { planFocus = false, prefill = {} } = {}) {
  const isNew = !habit;
  const d = structuredClone(habit || { title: '', stat: 'mind', difficulty: 1, schedule: { type: 'daily' }, plan: {}, ...prefill });
  d.plan ||= {};
  if (d.schedule.type === 'days' && !d.schedule.days) d.schedule.days = [1, 3, 5];

  return openSheet((close) => {
    const root = h('div.stack-lg');
    const draw = () => root.replaceChildren(...build());
    let armedDelete = false;

    const build = () => [
      h('h2', isNew ? 'New habit' : 'Edit habit'),
      h('div.field', h('label.label', { for: 'he-title' }, 'Habit'),
        h('input.input#he-title', { value: d.title, placeholder: 'Read 20 minutes', autofocus: !planFocus, oninput: (e) => (d.title = e.target.value) })),

      h('div.field',
        h('div.label', 'If-then plan'),
        h('div.plan-hint.muted', 'A cue makes it automatic. Anchor it to something you already do.'),
        h('div.plan-sentence',
          h('span.label', 'After I'), h('input.input', { value: d.plan.after || '', placeholder: 'pour my morning coffee', autofocus: planFocus, oninput: (e) => (d.plan.after = e.target.value) }),
          h('span.label', 'I will'), h('input.input', { value: d.plan.will || d.title || '', placeholder: 'read 20 minutes', oninput: (e) => (d.plan.will = e.target.value) }),
          h('span.label', 'At / in'), h('input.input', { value: d.plan.where || '', placeholder: 'the kitchen table', oninput: (e) => (d.plan.where = e.target.value) }),
        ),
      ),

      h('div.field', h('div.label', 'Life stat'),
        h('div.row.wrap', { style: { gap: '8px' } }, sel.stats().map((s) => h('button.chip', { style: { '--c': s.color, height: '32px', padding: '0 12px' }, 'aria-pressed': String(d.stat === s.id), onclick: () => { d.stat = s.id; sfx.tap(); draw(); } }, h('span.dot'), s.name)))),

      h('div.field', h('div.label', 'Difficulty · XP per check'),
        h('div.seg', [[1, 'Easy · 10'], [2, 'Medium · 20'], [3, 'Hard · 30']].map(([v, l]) => h('button', { 'aria-pressed': String(d.difficulty === v), onclick: () => { d.difficulty = v; draw(); } }, l)))),

      h('div.field', h('div.label', 'Schedule'),
        h('div.seg', [['daily', 'Daily'], ['days', 'Specific days'], ['weekly', 'X per week']].map(([v, l]) =>
          h('button', { 'aria-pressed': String(d.schedule.type === v), onclick: () => { d.schedule = v === 'daily' ? { type: 'daily' } : v === 'days' ? { type: 'days', days: d.schedule.days || [1, 3, 5] } : { type: 'weekly', times: d.schedule.times || 3 }; draw(); } }, l))),
        d.schedule.type === 'days'
          ? h('div.row', { style: { gap: '6px', marginTop: '8px' } }, [1, 2, 3, 4, 5, 6, 0].map((wd) =>
              h('button.day-pick', { 'aria-pressed': String(d.schedule.days.includes(wd)), onclick: () => { const s = new Set(d.schedule.days); s.has(wd) ? s.delete(wd) : s.add(wd); if (s.size) d.schedule.days = [...s].sort(); draw(); } }, WEEKDAY_LABEL[wd].slice(0, 2))))
          : null,
        d.schedule.type === 'weekly'
          ? h('div.row', { style: { marginTop: '8px' } },
              h('button.icon-btn', { 'aria-label': 'Fewer', onclick: () => { d.schedule.times = Math.max(1, d.schedule.times - 1); draw(); } }, '−'),
              h('span.num', { style: { fontSize: '20px', minWidth: '90px', textAlign: 'center' } }, `${d.schedule.times}× / week`),
              h('button.icon-btn', { 'aria-label': 'More', onclick: () => { d.schedule.times = Math.min(7, d.schedule.times + 1); draw(); } }, '+'))
          : null,
      ),

      h('div.row', { style: { gap: '8px', marginTop: '4px' } },
        !isNew ? h('button.btn.ghost', { onclick: () => { actions.archiveHabit(habit.id); toast('Habit archived. You can revive it anytime.', { icon: '▤' }); close(); } }, icon('archive'), 'Archive') : null,
        !isNew ? h('button.btn.ghost', { onclick: (e) => { if (!armedDelete) { armedDelete = true; e.currentTarget.lastChild.textContent = 'Tap to confirm'; return; } actions.deleteHabit(habit.id); close(); location.hash = '#/habits'; } }, icon('trash'), h('span', 'Delete')) : null,
        h('div.grow'),
        h('button.btn.primary', {
          onclick: () => {
            if (!d.title.trim()) { root.querySelector('#he-title')?.focus(); return; }
            if (!d.plan.will) d.plan.will = d.title;
            if (isNew) actions.createHabit(d);
            else actions.updateHabit(habit.id, { title: d.title.trim(), stat: d.stat, difficulty: d.difficulty, schedule: d.schedule, plan: d.plan });
            sfx.chime();
            close();
          },
        }, isNew ? 'Commission habit' : 'Save'),
      ),
    ];
    draw();
    return root;
  }, { label: isNew ? 'New habit' : 'Edit habit' });
}

/** "After I pour coffee, I will read 20 min (at the kitchen table)" */
export function planText(plan, title) {
  if (!plan?.after) return null;
  return h('span', 'After I ', h('b', plan.after), ', I will ', h('b', plan.will || title), plan.where ? [' · ', plan.where] : '');
}
