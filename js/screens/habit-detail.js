// Habit detail: strength, streak, shields, year heatmap, strength curve, plan.
import { h, svg } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { heatmap, progressRing, statChip, ringButton } from '../ui/widgets.js';
import { streakBadge, shieldsBadge } from '../ui/cards.js';
import { openHabitEditor, planText } from './habit-edit.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { today } from '../clock.js';
import { scheduleLabel, estimateDaysToGraduate, GRADUATE_AT } from '../core/habits.js';
import { addDays, daysBetween } from '../core/dates.js';

function strengthChart(ev, color) {
  const days = Object.keys(ev.strengthByDay).sort();
  if (days.length < 2) return h('div.muted', { style: { fontSize: '13px' } }, 'The strength curve appears after a few days.');
  const W = 600, H = 140;
  const pts = days.map((d, i) => `${((i / (days.length - 1)) * W).toFixed(1)},${(H - 6 - ev.strengthByDay[d] * (H - 12)).toFixed(1)}`);
  const gy = H - 6 - GRADUATE_AT * (H - 12);
  return svg(`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" aria-label="Habit strength over time">
    <defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="${W}" y1="${gy}" y2="${gy}" stroke="#ffd166" stroke-dasharray="4 6" stroke-opacity=".5" vector-effect="non-scaling-stroke"/>
    <polygon points="0,${H} ${pts.join(' ')} ${W},${H}" fill="url(#sg)"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
  </svg>`);
}

export default {
  title: 'Habit',
  narrow: true,
  render(root, [id]) {
    const hb = store.get('habits', id);
    if (!hb) {
      root.append(h('div.empty', h('b', 'Habit not found'), h('a', { href: '#/habits' }, 'Back to habits')));
      return;
    }
    const ev = sel.habitEval(id);
    const stat = sel.statById(hb.stat);
    const toGo = estimateDaysToGraduate(ev.strength);
    const day = today();
    const last30 = daysBetween(addDays(day, -29), day);
    const rate = Math.round((last30.filter((d) => ev.history[d] === 'done').length / Math.max(1, last30.filter((d) => ['done', 'miss', 'shield'].includes(ev.history[d])).length)) * 100);

    root.append(
      h('header.screen-head',
        h('a.icon-btn', { href: hb.status === 'graduated' ? '#/hall' : '#/habits', 'aria-label': 'Back' }, icon('back')),
        h('div.grow', h('div.row', { style: { gap: '8px' } }, statChip(stat), h('span.chip.plain', scheduleLabel(hb)), hb.status === 'graduated' ? h('span.chip', { style: { '--c': 'var(--xp)' } }, 'Graduated') : null), h('h1.display', { style: { marginTop: '6px' } }, hb.title)),
        h('button.icon-btn', { 'aria-label': 'Edit', onclick: () => openHabitEditor(hb) }, icon('edit')),
      ),
      h('div.stack-lg',
        h('section.panel.bracket.detail-hero', { style: { '--c': stat.color } },
          progressRing({ size: 132, stroke: 8, pct: ev.strength, color: stat.color, label: h('div.detail-ring', h('b.num', `${ev.strengthPct}%`), h('span.label', 'strength')) }),
          h('div.detail-facts',
            h('div', h('span.label', 'Streak'), h('div.detail-big', streakBadge(ev) || h('span.num', '0'))),
            h('div', h('span.label', 'Best'), h('div.detail-big.num', `${ev.best}${ev.unit === 'week' ? 'w' : 'd'}`)),
            h('div', h('span.label', 'Shields'), h('div.detail-big', shieldsBadge(ev.shields) || h('span.muted', '0'))),
            h('div', h('span.label', '30-day rate'), h('div.detail-big.num', `${rate}%`)),
          ),
          hb.status === 'active' ? ringButton({ done: ev.doneToday, pct: ev.strength, color: stat.color, label: 'Complete today', onTap: (el) => actions.toggleHabit(id, el) }) : null,
        ),
        h('section.panel',
          h('div.panel-head', h('h2.label.panel-title', 'Automaticity'), h('span.muted', { style: { fontSize: '12px' } }, ev.graduationReady ? 'Graduation threshold reached' : `~${toGo} more ${ev.unit === 'week' ? 'reps' : 'days'} to graduate (if done every time)`)),
          strengthChart(ev, stat.color),
          h('p.muted', { style: { fontSize: '13px', margin: '10px 0 0' } }, 'Strength rises fast at first and slows near the top: research puts automaticity at about 66 days on average (anywhere from 18 to 254). A miss dips it a little. It never resets.'),
        ),
        h('section.panel',
          h('div.panel-head', h('h2.label.panel-title', 'Year map'), h('span.muted', { style: { fontSize: '12px' } }, `${ev.completions} completions`)),
          heatmap(ev.history, day, { color: stat.color }),
          h('div.heat-legend', h('i.done', { style: { '--c': stat.color } }), 'done', h('i.shield'), 'shielded', h('i.miss'), 'missed'),
        ),
        hb.plan?.after
          ? h('section.panel', h('h2.label.panel-title', { style: { marginBottom: '8px' } }, 'If-then plan'), h('p.plan-big', planText(hb.plan, hb.title)))
          : h('button.panel.plan-missing', { onclick: () => openHabitEditor(hb, { planFocus: true }) }, icon('sparkle'), h('span', 'Add an if-then plan. Habits with a cue stick much better.')),
        h('section.panel.rules',
          h('h2.label.panel-title', { style: { marginBottom: '8px' } }, 'Rules of engagement'),
          h('ul.list-reset.stack', { style: { fontSize: '13px', color: 'var(--text-1)' } },
            h('li', h('b', 'Never miss twice. '), 'One miss cracks the streak. Two in a row breaks it.'),
            h('li', h('b', 'Shields. '), `Every ${ev.unit === 'week' ? '4-week' : '7-day'} run earns one (max 3). A shield absorbs a miss automatically.`),
            h('li', h('b', 'XP is never taken away. '), 'Missing only slows strength.'),
          ),
        ),
      ),
    );
  },
};
