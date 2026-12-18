// Quick add: one input, natural text. Live preview of what it will create.
import { h } from './h.js';
import { icon } from './icons.js';
import { openSheet, toast } from './widgets.js';
import * as actions from '../actions.js';
import * as sel from '../selectors.js';
import { parseQuickAdd } from '../core/parser.js';
import { today } from '../clock.js';
import { prettyDay } from '../core/dates.js';
import { scheduleLabel } from '../core/habits.js';
import { sfx } from './sound.js';
import { openHabitEditor } from '../screens/habit-edit.js';
import { go } from '../router.js';

const EXAMPLES = ['read 20 min daily #mind', 'gym 3x/week #body', 'task: finish physics hw tmrw !high', 'quit: doomscroll', 'boss: ship portfolio site fri'];

function preview(text) {
  if (!text.trim()) return h('div.qa-preview.muted', 'Type naturally. Prefixes: ', h('b', 'quit:'), ' ', h('b', 'task:'), ' ', h('b', 'boss:'), ' · tags ', h('b', '#stat'), ' · ', h('b', '!high'), ' · ', h('b', 'tmrw'), ' · ', h('b', 'daily / 3x week'));
  const p = parseQuickAdd(text, { today: today(), stats: sel.stats() });
  const kindLabel = p.kind === 'quit' ? 'Quit habit' : p.kind === 'habit' ? 'Habit' : p.boss ? 'Boss' : 'Task';
  const stat = p.stat ? sel.statById(p.stat) : sel.statById(p.kind === 'quit' ? 'spirit' : p.kind === 'habit' ? 'mind' : 'craft');
  const locked = (p.kind === 'quit' && !sel.has('quit')) || (p.boss && !sel.has('bosses'));
  return h('div.qa-preview',
    h('span.chip', { style: { '--c': 'var(--accent)' } }, kindLabel),
    h('span.qa-title', p.title || '…'),
    h('span.chip', { style: { '--c': stat.color } }, h('span.dot'), stat.name),
    p.schedule ? h('span.chip.plain', scheduleLabel({ schedule: p.schedule })) : null,
    p.due ? h('span.chip.plain', prettyDay(p.due, today())) : null,
    p.priority ? h('span.chip', { style: { '--c': p.priority === 3 ? '#ff6b9a' : p.priority === 2 ? '#ffb547' : 'var(--text-2)' } }, ['', 'Low', 'Med', 'High'][p.priority]) : null,
    locked ? h('span.chip.plain', icon('lock'), p.kind === 'quit' ? 'Unlocks L2' : 'Unlocks L4. Saved as a task') : null,
  );
}

export function submitQuickAdd(text, el) {
  const r = actions.quickAdd(text);
  if (!r) return false;
  if (r.blocked === 'quit') {
    toast('Quit habits unlock at level 2. Keep checking habits.', { icon: '🔒' });
    return false;
  }
  sfx.tick();
  if (r.kind === 'habit') {
    toast(h('span', h('b', 'Habit online: '), r.rec.title, '. Add your if-then plan.'), { icon: '◍', color: sel.statColor(r.rec.stat) });
    setTimeout(() => openHabitEditor(r.rec, { planFocus: true }), 250);
  } else if (r.kind === 'quit') {
    toast(h('span', h('b', 'Quit protocol started: '), r.rec.title), { icon: '⊘', color: sel.statColor(r.rec.stat), action: { label: 'View', fn: () => go('quit') } });
  } else {
    toast(h('span', h('b', r.rec.boss ? 'Boss spawned: ' : 'Task logged: '), r.rec.title), { icon: r.rec.boss ? '☠' : '▣', color: sel.statColor(r.rec.stat) });
  }
  return true;
}

export function openQuickAdd(initial = '') {
  sfx.tap();
  return openSheet((close) => {
    const pv = h('div', preview(initial));
    const input = h('input.input.qa-input', {
      value: initial, placeholder: 'read 20 min daily #mind', autofocus: true, enterkeyhint: 'done', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Quick add',
      oninput: (e) => pv.replaceChildren(preview(e.target.value)),
      onkeydown: (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) {
          e.preventDefault();
          if (submitQuickAdd(e.target.value)) close();
        }
      },
    });
    return h('div.stack',
      h('h2', 'Quick add'),
      h('div.row', input, h('button.btn.primary', { 'aria-label': 'Add', onclick: () => input.value.trim() && submitQuickAdd(input.value) && close() }, icon('plus'))),
      pv,
      h('div.qa-examples', h('div.label', 'Try'), h('div.row.wrap', { style: { gap: '6px' } }, EXAMPLES.map((ex) => h('button.chip.plain', { onclick: () => { input.value = ex; pv.replaceChildren(preview(ex)); input.focus(); } }, ex)))),
      h('div.row', { style: { gap: '8px' } },
        h('button.btn.ghost.small', { onclick: () => { close(); openHabitEditor(null); } }, icon('habits'), 'Detailed habit'),
      ),
    );
  }, { label: 'Quick add' });
}

/** Inline bar for desktop dashboards. */
export function quickAddBar() {
  let input;
  const pv = h('div.qa-inline-preview');
  input = h('input.input', {
    placeholder: 'Quick add: "read 20 min daily #mind", "task: essay tmrw !high", "quit: doomscroll"', autocomplete: 'off', spellcheck: false, 'aria-label': 'Quick add',
    oninput: (e) => pv.replaceChildren(e.target.value ? preview(e.target.value) : ''),
    onkeydown: (e) => {
      if (e.key === 'Enter' && e.target.value.trim()) {
        if (submitQuickAdd(e.target.value)) {
          e.target.value = '';
          pv.replaceChildren();
        }
      }
    },
  });
  return h('div.qa-bar', { 'data-morph': 'skip' }, h('span.qa-bar-icon', icon('plus')), input, pv);
}
