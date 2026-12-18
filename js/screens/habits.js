// Habits list: all active habits (not just today's), plus archived.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { emptyState } from '../ui/widgets.js';
import { habitCard } from '../ui/cards.js';
import { openHabitEditor } from './habit-edit.js';
import * as sel from '../selectors.js';
import * as actions from '../actions.js';
import { emit } from '../events.js';

let showArchived = false;

export default {
  title: 'Habits',
  narrow: true,
  render(root) {
    const active = sel.habits('active');
    const today = active.filter((hb) => sel.habitEval(hb.id).dueToday);
    const later = active.filter((hb) => !sel.habitEval(hb.id).dueToday);
    const archived = sel.habits('archived');
    const grads = sel.habits('graduated');
    const avg = active.length ? Math.round(active.reduce((s, hb) => s + sel.habitEval(hb.id).strength, 0) / active.length * 100) : 0;

    root.append(
      h('header.screen-head',
        h('div', h('div.label', 'Systems'), h('h1.display', 'Habits')),
        h('button.btn.primary', { onclick: () => openHabitEditor(null) }, icon('plus'), 'New'),
      ),
      active.length
        ? h('div.habit-summary.panel',
            h('div', h('b.num', String(active.length)), h('span.label', 'active')),
            h('div', h('b.num', `${avg}%`), h('span.label', 'avg strength')),
            h('a', { href: '#/hall' }, h('b.num', String(grads.length)), h('span.label', 'graduated')),
          )
        : null,
      h('div.stack-lg',
        active.length === 0
          ? h('div.panel', emptyState('No habits yet', 'Each habit gets an if-then plan, a Life Stat and a strength meter. About 66 days of reps and it graduates to the Hall of Fame.'), h('button.btn.primary.block', { style: { marginTop: '12px' }, onclick: () => openHabitEditor(null) }, 'Commission a habit'))
          : null,
        today.length ? h('section.stack', h('h2.label', 'Due today'), today.map((hb) => habitCard(hb))) : null,
        later.length ? h('section.stack', h('h2.label', 'Not scheduled today'), later.map((hb) => habitCard(hb))) : null,
        archived.length
          ? h('section.stack',
              h('button.label.archived-toggle', { onclick: () => { showArchived = !showArchived; emit('rerender'); } }, `${showArchived ? '▾' : '▸'} Archived (${archived.length})`),
              showArchived ? archived.map((hb) => h('div.habit.archived', { dataset: { key: `arch-${hb.id}` }, style: { '--c': sel.statColor(hb.stat) } },
                h('div.habit-body', h('div.habit-title', hb.title), h('div.habit-plan', `${sel.habitEval(hb.id).completions} completions`)),
                h('button.btn.small.ghost', { onclick: () => actions.reviveHabit(hb.id) }, 'Revive'))) : null)
          : null,
      ),
    );
  },
};
