// Tasks + Boss fights.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { bar, toast } from '../ui/widgets.js';
import { quickAddBar } from '../ui/quickadd.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { emit } from '../events.js';
import { today } from '../clock.js';
import { prettyDay } from '../core/dates.js';

// UI-only state
let expanded = null;
let trophiesOpen = false;
let doneOpen = false;
let armedDelete = null;
let armTimer = 0;

const rerender = () => emit('rerender');
const PRIO = [null, 'Low', 'Med', 'High'];
const PRIO_COLOR = [null, 'var(--text-2)', 'var(--warn)', '#ff6b9a'];

function armDelete(id, fn) {
  if (armedDelete === id) {
    clearTimeout(armTimer);
    armedDelete = null;
    if (expanded === id) expanded = null;
    fn();
    return;
  }
  armedDelete = id;
  clearTimeout(armTimer);
  armTimer = setTimeout(() => { armedDelete = null; rerender(); }, 3000);
  rerender();
}

function deleteBtn(t, small = false) {
  const armed = armedDelete === t.id;
  return h(`button.btn.small.ghost.del-btn${armed ? '.armed' : ''}`, {
    'aria-label': armed ? `Confirm delete ${t.title}` : `Delete ${t.title}`,
    onclick: (e) => { e.stopPropagation(); armDelete(t.id, () => actions.deleteTask(t.id)); },
  }, icon('trash'), small && !armed ? null : (armed ? 'Tap again to delete' : 'Delete'));
}

function addSubInput(taskId, placeholder) {
  const input = h('input.input', {
    placeholder, enterkeyhint: 'done', autocomplete: 'off', 'aria-label': placeholder,
    onkeydown: (e) => {
      if (e.key === 'Enter' && e.target.value.trim()) {
        actions.addSubtask(taskId, e.target.value);
        e.target.value = '';
      }
    },
  });
  return h('div.sub-add', input,
    h('button.btn.small', { 'aria-label': 'Add', onclick: () => { if (input.value.trim()) { actions.addSubtask(taskId, input.value); input.value = ''; } } }, icon('plus')));
}

/* ---------------- Bosses ---------------- */
function hpBar(hp, max) {
  const cells = [];
  for (let i = 0; i < max; i++) cells.push(h('i', { class: i < hp ? 'on' : 'off' }));
  return h('div.boss-hp', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': hp, 'aria-label': `Boss HP ${hp} of ${max}`, style: { '--n': max } }, cells);
}

function bossCard(t, day) {
  const { hp, max } = actions.hpOf(t);
  const stat = sel.statById(t.stat);
  const subs = t.subtasks || [];
  const ready = subs.length >= 2;
  return h('article.boss', { dataset: { key: t.id }, style: { '--c': stat.color } },
    h('div.boss-head',
      h('div.boss-sigil', icon('skull')),
      h('div.grow',
        h('div.label.boss-kicker', 'Boss encounter'),
        h('h3.boss-title.display', t.title),
      ),
      deleteBtn(t, true),
    ),
    h('div.boss-hp-row', hpBar(hp, max), h('div.boss-hp-num.num', `HP ${hp}/${max}`)),
    h('div.boss-meta',
      h('span.chip', { style: { '--c': stat.color } }, h('span.dot'), stat.name),
      t.due ? h('span.chip.plain', icon('calendar'), prettyDay(t.due, day)) : null,
      h('span.chip.plain', `+${50 + 10 * max} XP`),
    ),
    h('div.boss-hits', subs.map((s) => h('div.hit', { dataset: { key: s.id }, class: s.done ? 'done' : '' },
      h('button.hit-btn', {
        'aria-pressed': String(!!s.done), 'aria-label': s.done ? `Undo hit: ${s.title}` : `Hit: ${s.title}`,
        onclick: (e) => actions.toggleSubtask(t.id, s.id, e.currentTarget),
      }, h('span.hit-icon', s.done ? icon('check') : icon('sword')), h('span.hit-title', s.title), h('span.hit-tag', s.done ? 'Hit' : 'Strike')),
      h('button.icon-btn.sub-x', { 'aria-label': `Remove ${s.title}`, onclick: () => actions.removeSubtask(t.id, s.id) }, icon('trash')),
    ))),
    ready ? null : h('p.boss-hint.muted', 'A boss needs at least 2 hits. Add the steps below.'),
    addSubInput(t.id, 'Add a hit (a step)…'),
  );
}

function trophy(t) {
  const { max } = actions.hpOf(t);
  return h('div.trophy', { dataset: { key: t.id } },
    h('span.trophy-icon', icon('skull')),
    h('div.grow', h('div.trophy-title', t.title), h('div.muted.trophy-meta', `Defeated ${prettyDay(t.doneDay || today(), today())} · ${max} hits`)),
    h('button.btn.small.ghost', { onclick: () => actions.toggleTask(t.id) }, 'Revive'),
  );
}

/* ---------------- Tasks ---------------- */
function taskRow(t, day) {
  const stat = sel.statById(t.stat);
  const open = expanded === t.id;
  const subs = t.subtasks || [];
  const subDone = subs.filter((s) => s.done).length;
  const late = t.due && t.due < day;
  return h('div.task', { dataset: { key: t.id }, class: open ? 'open' : '', style: { '--c': stat.color } },
    h('div.task-row',
      h('button.tcheck', { 'aria-label': `Complete ${t.title}`, onclick: (e) => actions.toggleTask(t.id, e.currentTarget) }, icon('check')),
      h('button.task-body', { 'aria-expanded': String(open), onclick: () => { expanded = open ? null : t.id; armedDelete = null; rerender(); } },
        h('span.task-title', t.title),
        h('span.task-meta',
          t.priority === 3 ? h('span.prio-mark.high', '!high') : t.priority === 2 ? h('span.prio-mark.med', 'med') : null,
          t.due ? h('span', { class: late ? 'due-soft' : '' }, prettyDay(t.due, day)) : null,
          subs.length ? h('span.num', `${subDone}/${subs.length}`) : null,
        ),
      ),
    ),
    open ? taskEditor(t) : null,
  );
}

function taskEditor(t) {
  const subs = t.subtasks || [];
  const bossOn = sel.has('bosses');
  const canBoss = bossOn && subs.length >= 2;
  return h('div.task-edit',
    h('div.field', h('label.label', 'Title'),
      h('input.input', { value: t.title, 'aria-label': 'Title', onchange: (e) => { const v = e.target.value.trim(); if (v) actions.updateTask(t.id, { title: v }); } })),
    h('div.field', h('label.label', 'Priority'),
      h('div.seg', [1, 2, 3].map((p) => h('button', { 'aria-pressed': String((t.priority || 1) === p), onclick: () => actions.updateTask(t.id, { priority: p }) }, PRIO[p])))),
    h('div.field', h('label.label', 'Due'),
      h('div.row.due-row',
        h('input.input', { type: 'date', value: t.due || '', 'aria-label': 'Due date', onchange: (e) => actions.updateTask(t.id, { due: e.target.value || null }) }),
        t.due ? h('button.btn.small.ghost', { onclick: () => actions.updateTask(t.id, { due: null }) }, 'Clear') : null)),
    h('div.field', h('label.label', 'Stat'),
      h('div.row.wrap.stat-chips', sel.stats().map((s) => h('button.chip', { style: { '--c': s.color }, 'aria-pressed': String(t.stat === s.id), onclick: () => actions.updateTask(t.id, { stat: s.id }) }, h('span.dot'), s.name)))),
    h('div.field', h('label.label', 'Subtasks'),
      h('div.subs', subs.map((s) => h('div.sub', { dataset: { key: s.id }, class: s.done ? 'done' : '' },
        h('button.sub-check', { 'aria-pressed': String(!!s.done), 'aria-label': `Toggle ${s.title}`, onclick: (e) => actions.toggleSubtask(t.id, s.id, e.currentTarget) }, icon('check')),
        h('span.grow.sub-title', s.title),
        h('button.icon-btn.sub-x', { 'aria-label': `Remove ${s.title}`, onclick: () => actions.removeSubtask(t.id, s.id) }, icon('trash')),
      ))),
      addSubInput(t.id, 'Add a subtask…')),
    h('div.edit-actions',
      bossOn
        ? h('button.btn.boss-btn', {
          class: canBoss ? '' : 'needs',
          onclick: () => {
            if (!canBoss) return toast('Add at least 2 subtasks first. Each one becomes a hit.', { icon: '☠', color: '#ff6b9a' });
            actions.makeBoss(t.id);
            expanded = null;
            rerender();
          },
        }, icon('skull'), 'Turn into a Boss')
        : h('div.boss-lock.muted', icon('lock'), 'Bosses unlock at level 4'),
      deleteBtn(t),
    ),
    bossOn && !canBoss ? h('div.muted.boss-lock-note', 'Boss needs 2+ subtasks. Subtasks become hits.') : null,
  );
}

function group(title, list, day, cls = '') {
  if (!list.length) return null;
  return h('section.tgroup', { class: cls, dataset: { key: `g-${title}` } },
    h('div.tgroup-head', h('h2.label', title), h('span.num.muted', String(list.length))),
    h('div.tlist', list.map((t) => taskRow(t, day))),
  );
}

function onboarding() {
  return h('div.tasks-empty',
    h('div.tasks-empty-icon', icon('sword')),
    h('b.display', 'Your board is clear'),
    h('p.dim', 'Add things with one line. Natural words work.'),
    h('div.syntax',
      h('code', 'task: finish physics hw tmrw !high'),
      h('code', 'boss: ship portfolio fri'),
    ),
    h('p.muted', sel.has('bosses') ? 'Bosses split a big goal into hits. Each step you finish lands one.' : 'Bosses unlock at level 4.'),
  );
}

export default {
  title: 'Tasks',
  narrow: true,
  render(root) {
    const day = today();
    const open = sel.openTasks();
    const bossesOn = sel.has('bosses');
    const bosses = bossesOn ? open.filter((t) => t.boss) : [];
    const plain = open.filter((t) => !t.boss || !bossesOn);
    const overdue = plain.filter((t) => t.due && t.due < day);
    const todays = plain.filter((t) => t.due === day);
    const upcoming = plain.filter((t) => t.due && t.due > day);
    const someday = plain.filter((t) => !t.due);
    const trophies = store.where('tasks', (t) => t.boss?.defeatedTs).sort((a, b) => b.boss.defeatedTs - a.boss.defeatedTs);
    const doneToday = store.where('tasks', (t) => t.done && !t.boss && t.doneDay === day).sort((a, b) => b.doneTs - a.doneTs);

    const bossCol = bosses.length || trophies.length
      ? h('div.tasks-col.boss-col',
        bosses.length ? h('section', { dataset: { key: 'bosses' } },
          h('div.tgroup-head', h('h2.label.boss-label', 'Boss fights'), h('span.num.muted', String(bosses.length))),
          h('div.boss-list', bosses.map((t) => bossCard(t, day)))) : null,
        trophies.length ? h('section.trophies', { dataset: { key: 'trophies' } },
          h('button.fold', { 'aria-expanded': String(trophiesOpen), onclick: () => { trophiesOpen = !trophiesOpen; rerender(); } },
            h('span.label', `Trophies · ${trophies.length}`), h('span.fold-chev', icon('chevron'))),
          trophiesOpen ? h('div.tlist', trophies.map(trophy)) : null) : null,
      )
      : null;

    const listCol = h('div.tasks-col.list-col',
      plain.length
        ? [group('Overdue', overdue, day, 'g-soft'), group('Today', todays, day), group('Upcoming', upcoming, day), group('Someday', someday, day)]
        : (bosses.length ? h('div.empty', h('b', 'No side quests'), 'Quick add one: "task: essay tmrw !high"') : onboarding()),
      doneToday.length ? h('section.tgroup.done-group', { dataset: { key: 'done' } },
        h('button.fold', { 'aria-expanded': String(doneOpen), onclick: () => { doneOpen = !doneOpen; rerender(); } },
          h('span.label', `Done today · ${doneToday.length}`), h('span.fold-chev', icon('chevron'))),
        doneOpen ? h('div.tlist', doneToday.map((t) => h('div.task.is-done', { dataset: { key: t.id }, style: { '--c': sel.statById(t.stat).color } },
          h('div.task-row',
            h('button.tcheck.on', { 'aria-label': `Undo ${t.title}`, onclick: () => actions.toggleTask(t.id) }, icon('check')),
            h('div.task-body', h('span.task-title', t.title)))))) : null) : null,
    );

    root.append(h('div.tasks-screen',
      h('header.screen-head', h('div', h('div.label', 'Mission board'), h('h1.display', 'Tasks'))),
      quickAddBar(),
      h('div.tasks-grid', { class: bossCol ? 'has-boss' : '' }, bossCol, listCol),
    ));
  },
};
