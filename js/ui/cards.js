// Shared cards used by several screens.
import { h } from './h.js';
import { icon } from './icons.js';
import { ringButton, bar } from './widgets.js';
import * as sel from '../selectors.js';
import * as actions from '../actions.js';
import { scheduleLabel } from '../core/habits.js';
import { planText } from '../screens/habit-edit.js';
import { splitDuration } from '../core/dates.js';
import { go } from '../router.js';
import { now } from '../clock.js';

export function streakBadge(ev) {
  if (!ev || ev.streak === 0) return ev?.best ? h('span.streak.cracked', { title: 'Streak at rest' }, icon('flame'), h('span.num', '0')) : null;
  const cracked = ev.state === 'cracked';
  return h('span.streak', { class: cracked ? 'cracked' : '', title: cracked ? 'Cracked: one miss. Never miss twice and it holds.' : `${ev.streak}-${ev.unit} streak` },
    icon('flame'), h('span.num', String(ev.streak)), ev.unit === 'week' ? h('span', 'w') : null, cracked ? h('span.crack', '· cracked') : null);
}

export function shieldsBadge(n) {
  if (!n) return null;
  return h('span.shields', { title: `${n} shield${n > 1 ? 's' : ''}: auto-protects a missed day` }, Array.from({ length: n }, () => icon('shield')));
}

/** The one-tap habit row. */
export function habitCard(habit, { showPlan = true } = {}) {
  const ev = sel.habitEval(habit.id);
  const stat = sel.statById(habit.stat);
  const done = ev.doneToday;
  return h('div.habit', { class: done ? 'is-done' : '', style: { '--c': stat.color }, dataset: { key: `habit-${habit.id}` } },
    h('div.habit-body', { onclick: () => go('habit', habit.id), style: { cursor: 'pointer' } },
      h('div.habit-title', habit.title),
      showPlan && habit.plan?.after ? h('div.habit-plan', planText(habit.plan, habit.title)) : null,
      h('div.habit-meta',
        h('span.strength-mini', { title: 'Habit Strength: how automatic this is becoming' }, bar(ev.strength, { color: stat.color }), h('span.num', `${ev.strengthPct}%`)),
        streakBadge(ev),
        shieldsBadge(ev.shields),
        ev.weekTarget ? h('span.num', `${ev.weekCount}/${ev.weekTarget} wk`) : h('span', { class: 'sched' }, scheduleLabel(habit)),
      ),
    ),
    ringButton({ done, pct: ev.strength, color: stat.color, label: done ? `Undo ${habit.title}` : `Complete ${habit.title}`, onTap: (el) => actions.toggleHabit(habit.id, el) }),
  );
}

export function fmtClean(ms) {
  const { d, h: hh, m } = splitDuration(ms);
  return { d, h: hh, m, text: `${d}d ${String(hh).padStart(2, '0')}h ${String(m).padStart(2, '0')}m` };
}

/** Compact clean-time counter for the Today HUD. Live-updates via [data-clean-since]. */
export function quitMini(q) {
  const e = sel.quitEval(q.id);
  const stat = sel.statById(q.stat);
  const t = fmtClean(e.current);
  return h('a.quit-mini', { href: `#/quit`, style: { '--c': stat.color }, dataset: { key: `quit-${q.id}` } },
    h('div.quit-mini-title', icon('quit'), h('span', q.title)),
    h('div.quit-mini-time.num', { dataset: { cleanSince: String(e.runStart) } },
      h('b', String(t.d)), h('small', 'd '), h('b', String(t.h).padStart(2, '0')), h('small', 'h '), h('b', String(t.m).padStart(2, '0')), h('small', 'm')),
    h('div.quit-mini-sub', `best ${fmtClean(e.best).d}d`),
  );
}

/** Updates every [data-clean-since] element once a second. Returns a cleanup fn. */
export function startCleanTickers(root) {
  const tick = () => {
    for (const el of root.querySelectorAll('[data-clean-since]')) {
      const t = fmtClean(now() - Number(el.dataset.cleanSince));
      const bs = el.querySelectorAll('b');
      if (bs.length >= 3) {
        bs[0].textContent = String(t.d);
        bs[1].textContent = String(t.h).padStart(2, '0');
        bs[2].textContent = String(t.m).padStart(2, '0');
        if (bs[3]) bs[3].textContent = String(splitDuration(now() - Number(el.dataset.cleanSince)).s).padStart(2, '0');
      }
    }
  };
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
