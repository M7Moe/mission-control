// Weekly Chapter review: a calm "mission debrief" of last week, then pick the focus for the new week.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { bar, sparkline, statChip, lockedTease, moment } from '../ui/widgets.js';
import { sfx } from '../ui/sound.js';
import { confetti } from '../ui/fx.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { today } from '../clock.js';
import { weekStart, addDays, daysBetween, prettyDay, WEEKDAY_LABEL, weekday } from '../core/dates.js';
import { chapterNumber } from '../core/chapters.js';
import { strengthOn, isWeekly, isScheduledDay } from '../core/habits.js';
import { topTriggers } from '../core/quit.js';
import { FEATURES } from '../core/unlocks.js';
import { emit } from '../events.js';

// UI-only state
const ui = { picked: null };

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');

/** Collect everything that happened in [from, to]. */
function recap(from, to) {
  const inRange = (d) => d >= from && d <= to;
  const events = sel.xpEvents().filter((e) => inRange(e.day) && e.source !== 'chapter');
  const xp = events.reduce((s, e) => s + e.amount, 0);
  const byStat = {};
  for (const e of events) {
    if (!e.stat) continue;
    const b = (byStat[e.stat] ||= { xp: 0, src: {} });
    b.xp += e.amount;
    b.src[e.source] = (b.src[e.source] || 0) + 1;
  }
  const xpByDay = Object.fromEntries(daysBetween(from, to).map((d) => [d, 0]));
  for (const e of events) if (e.day in xpByDay) xpByDay[e.day] += e.amount;

  const logs = store.all('habitLogs').filter((l) => inRange(l.day));
  const habitRows = [...sel.habits('active'), ...sel.habits('graduated')].map((hb) => {
    const ev = sel.habitEval(hb.id);
    const done = new Set(logs.filter((l) => l.habitId === hb.id).map((l) => l.day)).size;
    const days = daysBetween(from, to).filter((d) => d <= today() && d >= (hb.startDay || from));
    const due = isWeekly(hb) ? Math.max(1, hb.schedule.times || 1) : days.filter((d) => isScheduledDay(hb, d)).length;
    const startS = strengthOn(ev, addDays(from, -1));
    const endS = strengthOn(ev, to > today() ? today() : to);
    return { hb, ev, done, due: Math.max(due, done), rate: due ? Math.min(1, done / due) : 0, startS, endS, delta: Math.round((endS - startS) * 100) };
  }).filter((r) => r.due > 0 || r.done > 0);
  const best = [...habitRows].filter((r) => r.done > 0).sort((a, b) => b.rate - a.rate || b.done - a.done)[0] || null;

  const tasks = store.all('tasks').filter((t) => t.done && inRange(t.doneDay || ''));
  const bosses = tasks.filter((t) => t.boss);
  const focus = store.all('focusSessions').filter((f) => f.completed && inRange(f.day));
  const urges = store.all('urgeLogs').filter((u) => inRange(u.day));
  const journal = store.all('journal').filter((j) => inRange(j.day) && j.text?.trim()).sort((a, b) => a.day.localeCompare(b.day));
  const moods = journal.map((j) => j.mood).filter((m) => m != null);
  return {
    from, to, xp, byStat, xpByDay,
    habitRows, best,
    habitsDone: logs.length,
    habitsDue: habitRows.reduce((s, r) => s + r.due, 0),
    tasks: tasks.length - bosses.length, bosses: bosses.length,
    focusMin: focus.reduce((s, f) => s + f.minutes, 0), focusN: focus.length,
    urges: urges.length, urgesRidden: urges.filter((u) => u.rodeOut).length, urgeLogs: urges,
    journal, mood: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null,
    empty: !xp && !logs.length && !tasks.length && !focus.length && !urges.length,
  };
}

const SRC_LABEL = {
  habit: ['habit check-in', 'habit check-ins'], task: ['task', 'tasks'], subtask: ['subtask', 'subtasks'], 'boss-hit': ['boss hit', 'boss hits'],
  boss: ['boss defeated', 'bosses defeated'], focus: ['focus session', 'focus sessions'], urge: ['urge ridden out', 'urges ridden out'],
  journal: ['journal entry', 'journal entries'], graduation: ['graduation', 'graduations'], 'clean-day': ['clean day', 'clean days'],
};
function becoming(b) {
  const parts = Object.entries(b.src).filter(([k]) => SRC_LABEL[k]).sort((a, c) => c[1] - a[1]).slice(0, 3)
    .map(([k, n]) => `${n} ${SRC_LABEL[k][n === 1 ? 0 : 1]}`);
  return parts.join(', ');
}

let rise = 0;
const block = (cls, ...kids) => h(`section.panel.rv-block${cls ? '.' + cls : ''}`, { style: { '--i': rise++ } }, ...kids);
const head = (title, extra) => h('div.panel-head', h('h2.label.panel-title', title), extra || null);

function tile(label, value, sub, color = 'var(--accent)') {
  return h('div.rv-tile', { style: { '--c': color } }, h('b.num', String(value)), h('span.label', label), sub ? h('small', sub) : null);
}

function xpBlock(r) {
  const stats = sel.stats();
  const max = Math.max(1, ...Object.values(r.xpByDay));
  const days = Object.keys(r.xpByDay);
  return block('rv-xp',
    head('XP earned'),
    h('div.rv-xp-big', h('b.num', `+${r.xp}`), h('span.label', 'XP')),
    h('div.rv-days', days.map((d) => h('div.rv-day', { dataset: { key: d }, title: `${d}: ${r.xpByDay[d]} XP` },
      h('i', { style: { '--p': r.xpByDay[d] / max } }), h('span', WEEKDAY_LABEL[weekday(d)][0])))),
    h('div.stack.rv-stats', stats.filter((s) => r.byStat[s.id]).sort((a, b) => r.byStat[b.id].xp - r.byStat[a.id].xp).map((s) => {
      const b = r.byStat[s.id];
      return h('div.rv-stat', { dataset: { key: s.id }, style: { '--c': s.color } },
        h('div.row-between', h('b.rv-stat-name', `${s.name} +${b.xp}`), h('span.muted.rv-stat-why', becoming(b))),
        bar(b.xp / r.xp, { color: s.color }));
    })),
  );
}

function habitsBlock(r) {
  return block('rv-habits',
    head('Habits', h('span.num.muted', { style: { fontSize: '12px' } }, `${r.habitsDone} / ${r.habitsDue}`)),
    r.best
      ? h('div.rv-best', { style: { '--c': sel.statColor(r.best.hb.stat) } },
          h('span.rv-best-star', icon('star')),
          h('div.grow', h('span.label', 'Best habit'), h('div.rv-best-name', r.best.hb.title), h('small.muted', `${r.best.done} of ${r.best.due} done · ${Math.round(r.best.rate * 100)}%`)))
      : null,
    r.habitRows.length
      ? h('div.stack.rv-strength', h('div.label', 'Strength changes'), r.habitRows.sort((a, b) => b.delta - a.delta).map((x) => {
          const up = x.delta > 0, down = x.delta < 0;
          return h('div.rv-str', { dataset: { key: x.hb.id }, class: up ? 'up' : down ? 'down' : '', style: { '--c': sel.statColor(x.hb.stat) } },
            h('span.rv-str-name', x.hb.title),
            h('span.rv-str-from.num.muted', `${Math.round(x.startS * 100)}%`),
            h('span.rv-str-arrow', up ? '↗' : down ? '↘' : '→'),
            h('span.rv-str-to.num', `${Math.round(x.endS * 100)}%`),
            h('span.rv-str-delta.num', x.delta ? `${sign(x.delta)}${Math.abs(x.delta)}` : '0'));
        }))
      : h('p.muted', { style: { margin: 0 } }, 'No habits tracked this week.'),
  );
}

function achievements(r) {
  return block('rv-ach',
    head('Mission log'),
    h('div.rv-tiles',
      tile('Tasks done', r.tasks, null, 'var(--accent)'),
      tile('Bosses', r.bosses, r.bosses ? 'defeated' : null, 'var(--stat-social)'),
      tile('Focus', `${r.focusMin}m`, r.focusN ? plural(r.focusN, 'session') : null, 'var(--stat-craft)'),
      sel.has('quit') ? tile('Urges ridden', `${r.urgesRidden}/${r.urges}`, r.urges ? 'out of logged' : null, 'var(--stat-spirit)') : null,
    ),
  );
}

function triggersBlock(r) {
  if (!sel.has('quit') || !r.urges) return null;
  const insights = sel.has('insights');
  const trig = topTriggers(r.urgeLogs, insights ? 8 : 3);
  if (!trig.length) return null;
  const max = trig[0].count;
  return block('rv-trig',
    head('Top urge triggers'),
    insights
      ? h('div.stack', trig.map((t) => h('div.rv-trigger', { dataset: { key: t.label } }, h('span.rv-trigger-l', t.label), bar(t.count / max, { color: 'var(--stat-spirit)' }), h('span.num.muted', String(t.count)))))
      : h('div.row.wrap', { style: { gap: '8px' } }, trig.map((t) => h('span.chip', { dataset: { key: t.label }, style: { '--c': 'var(--stat-spirit)' } }, `${t.label} · ${t.count}`))),
    h('p.muted.rv-note', 'Knowing the pattern is half the win. Plan one swap for the top trigger.'),
  );
}

function journalBlock(r) {
  if (!r.journal.length) return null;
  return block('rv-journal',
    head('Journal', r.mood != null ? h('span.rv-mood', { title: 'Average mood' }, h('span.dots', [1, 2, 3, 4, 5].map((i) => h('i', { class: r.mood >= i - 0.5 ? 'on' : '' }))), h('b.num', r.mood.toFixed(1))) : null),
    h('div.stack', r.journal.slice(-4).map((j) => h('div.rv-line', { dataset: { key: j.day } }, h('span.label', prettyDay(j.day, today())), h('p', j.text)))),
  );
}

function insightsBlock(r) {
  if (!sel.has('insights')) {
    return block('rv-lock', lockedTease(FEATURES.find((f) => f.key === 'insights')));
  }
  const days = daysBetween(r.from, r.to).filter((d) => d <= today());
  const rows = r.habitRows.filter((x) => x.hb.status === 'active');
  const avg = days.map((d) => (rows.length ? rows.reduce((s, x) => s + strengthOn(x.ev, d), 0) / rows.length : 0));
  return block('rv-insight',
    head('Insights', h('span.chip.plain', 'Level 7')),
    h('div.label', 'Average habit strength, day by day'),
    avg.length > 1 ? h('div.rv-spark', sparkline(avg.map((v) => v + 0.001), { w: 320, hgt: 56, color: 'var(--accent)' })) : h('p.muted', 'Needs a couple of days of data.'),
    h('div.row-between.muted', { style: { fontSize: '12px' } }, h('span', `${Math.round((avg[0] || 0) * 100)}%`), h('span', `${Math.round((avg.at(-1) || 0) * 100)}%`)),
  );
}

function focusPicker(chapterN, ws) {
  const active = sel.habits('active');
  if (!active.length) return block('rv-focus', head('Choose your focus'), h('p.dim', 'Add a habit first, then come back to pick your focus.'), h('a.btn.ghost', { href: '#/habits' }, 'Open habits'));
  ui.picked ||= new Set();
  const picked = ui.picked;
  const toggle = (id) => {
    if (picked.has(id)) picked.delete(id);
    else if (picked.size < 3) picked.add(id);
    else { picked.delete([...picked][0]); picked.add(id); }
    sfx.tap();
    emit('rerender');
  };
  return block('rv-focus',
    head('Choose your focus for the new week', h('span.num.muted', { style: { fontSize: '12px' } }, `${picked.size}/3`)),
    h('p.dim.rv-note', 'Pick 1 to 3 habits to protect this week. Everything else keeps ticking along.'),
    h('div.rv-picks', active.map((hb) => {
      const st = sel.statById(hb.stat), ev = sel.habitEval(hb.id), on = picked.has(hb.id);
      return h('button.rv-pick', { dataset: { key: hb.id }, 'aria-pressed': String(on), style: { '--c': st.color }, onclick: () => toggle(hb.id) },
        h('span.rv-pick-check', on ? icon('check') : null),
        h('span.grow', h('b', hb.title), h('small.muted', `${st.name} · ${ev.strengthPct}% strength`)));
    })),
    h('button.btn.primary.block.rv-begin', {
      disabled: picked.size === 0,
      onclick: () => {
        if (!picked.size) return;
        actions.completeChapter([...picked]);
        ui.picked = null;
        sfx.chime();
        confetti();
        moment({ kicker: 'New chapter', big: String(chapterN), title: `Chapter ${chapterN} begins`, sub: 'Clean page. Your focus is set. Go write it.', color: 'var(--accent)', ms: 6000 });
      },
    }, icon('sparkle'), `Begin Chapter ${chapterN}`),
  );
}

function focusDone(ch) {
  const ids = ch.focusHabitIds || [];
  return block('rv-focus',
    head("This week's focus"),
    ids.length
      ? h('div.rv-picks.readonly', ids.map((id) => {
          const hb = store.get('habits', id);
          if (!hb) return null;
          const st = sel.statById(hb.stat);
          return h('div.rv-pick.on', { dataset: { key: id }, style: { '--c': st.color } }, h('span.rv-pick-check', icon('check')), h('span.grow', h('b', hb.title), h('small.muted', `${st.name} · ${sel.habitEval(id)?.strengthPct ?? 0}% strength`)));
        }))
      : h('p.dim', 'No focus habits were chosen.'),
  );
}

export default {
  title: 'Chapter',
  narrow: false,
  render(root) {
    rise = 0;
    const day = today();
    const ws = weekStart(day);
    const first = store.setting('firstDay') || day;
    const n = chapterNumber(first, day);
    const firstWeek = weekStart(first) === ws;
    const thisCh = store.get('chapters', ws);
    const reviewed = !!thisCh?.reviewedTs;

    const range = firstWeek ? [ws, day] : [addDays(ws, -7), addDays(ws, -1)];
    const r = recap(...range);
    const label = firstWeek ? `Chapter ${n} · in progress` : reviewed ? `Chapter ${n} · active` : `Chapter ${n - 1} debrief`;
    const title = firstWeek ? `Chapter ${n} is in progress` : reviewed ? `Chapter ${n}` : `Chapter ${n - 1} complete`;
    const sub = firstWeek ? `Live recap · ${prettyDay(range[0], day)} to today` : `${prettyDay(range[0], day)} to ${prettyDay(range[1], day)}`;

    const left = [], right = [];
    if (r.empty) {
      left.push(block('rv-quiet', h('div.rv-quiet-icon', icon('sparkle')), h('div.display', { style: { fontSize: '20px' } }, 'Quiet week.'), h('p.dim', { style: { margin: 0 } }, firstWeek ? 'Your first activity will show up here as it happens.' : 'New chapter, clean page. Rest is part of the plan.')));
    } else {
      left.push(xpBlock(r), habitsBlock(r));
      right.push(achievements(r), triggersBlock(r), journalBlock(r), insightsBlock(r));
    }
    if (!firstWeek) right.push(reviewed ? focusDone(thisCh) : focusPicker(n, ws));

    root.append(
      h('header.screen-head', h('div', h('div.label', label), h('h1.display', title), h('div.muted', { style: { fontSize: '13px', marginTop: '4px' } }, sub))),
      h('div.rv-grid', { class: reviewed ? 'reviewed' : '' },
        h('div.rv-col', left.filter(Boolean)),
        h('div.rv-col', right.filter(Boolean)),
      ),
    );
  },
};
