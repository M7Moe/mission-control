// Commendations: meaningful milestones only.
import { h } from '../ui/h.js';
import * as store from '../store.js';
import { ACHIEVEMENTS } from '../core/achievements.js';
import { achievementSnapshot } from '../actions.js';
import { prettyDay } from '../core/dates.js';
import { today } from '../clock.js';
import { bar } from '../ui/widgets.js';

// progress toward each locked achievement (value, target), for a little "how close am I" pull
const PROGRESS = {
  'first-rep': (s) => [s.habitChecks, 1], 'week-one': (s) => [s.bestStreak, 7], 'month-strong': (s) => [s.bestStreak, 30],
  'shield-saved': (s) => [s.shieldsUsed, 1], comeback: (s) => [s.comebacks, 1], graduate: (s) => [s.graduated, 1],
  'boss-slayer': (s) => [s.bossesDefeated, 1], surfer: (s) => [s.urgesRidden, 10], 'clean-30': (s) => [s.bestCleanDays, 30],
  'deep-work': (s) => [s.focusMinutes, 1000], 'chapters-4': (s) => [s.chaptersReviewed, 4], 'level-5': (s) => [s.level, 5],
  'level-10': (s) => [s.level, 10], balanced: (s) => [s.minStatXp, 200],
};

export default {
  title: 'Commendations',
  narrow: true,
  render(root) {
    const earned = new Map(store.all('achievements').map((a) => [a.id, a]));
    const snap = achievementSnapshot();
    root.append(
      h('header.screen-head', h('div', h('div.label', `${earned.size} / ${ACHIEVEMENTS.length} earned`), h('h1.display', 'Commendations'))),
      h('div.ach-grid', ACHIEVEMENTS.map((a) => {
        const got = earned.get(a.id);
        const [v, t] = PROGRESS[a.id](snap);
        return h('div.ach.panel', { class: got ? 'earned' : '', dataset: { key: a.id } },
          h('div.ach-medal', a.icon),
          h('div.grow',
            h('div.ach-title', a.title),
            h('div.ach-desc', a.desc),
            got ? h('div.ach-when', `Earned ${prettyDay(got.day || today(), today())}`) : h('div.ach-prog', bar(Math.min(1, v / t), { color: 'var(--text-2)' }), h('span.num', `${Math.min(v, t)}/${t}`)),
          ),
        );
      })),
    );
  },
};
