// Today / Command Center: the mission HUD.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { bar, progressRing, emptyState, lockedTease } from '../ui/widgets.js';
import { habitCard, quitMini, startCleanTickers } from '../ui/cards.js';
import { quickAddBar, openQuickAdd } from '../ui/quickadd.js';
import { openHabitEditor } from './habit-edit.js';
import * as sel from '../selectors.js';
import * as store from '../store.js';
import * as actions from '../actions.js';
import { today, now } from '../clock.js';
import { prettyDay, diffDays, WEEKDAY_LABEL, MONTH_LABEL, parseDay, weekday } from '../core/dates.js';
import { chapterNumber, seasonTier } from '../core/chapters.js';
import { nextUnlock, FEATURES } from '../core/unlocks.js';
import { totalXpForLevel, levelTitle } from '../core/xp.js';
import { go } from '../router.js';

function greeting() {
  const hr = new Date(now()).getHours();
  return hr < 5 ? 'Night watch' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
}

function hud() {
  const lv = sel.level();
  const day = today();
  const { d, m } = parseDay(day);
  const ds = sel.dayStats();
  const due = sel.todayHabits();
  const doneCount = due.filter((hb) => sel.habitEval(hb.id).doneToday).length;
  const chapter = chapterNumber(store.setting('firstDay') || day, day);
  const season = sel.season();
  const pct = due.length ? doneCount / due.length : 0;
  const eqTitle = sel.equipped()?.title;
  return h('section.panel.bracket.hud', { dataset: { key: 'hud' } },
    h('div.hud-top',
      h('div.hud-greet',
        h('div.label', `${WEEKDAY_LABEL[weekday(day)]} · ${d} ${MONTH_LABEL[m - 1]} · Chapter ${chapter}`),
        h('h1.hud-title.display', `${greeting()}, ${store.setting('callsign') || 'Pilot'}`),
        h('div.hud-season', icon('sparkle'), h('span', season.name)),
        sel.has('seasons')
          ? (() => {
              const t = seasonTier(sel.seasonXp());
              return h('div.season-track', h('span.num', `Tier ${t.tier}`), bar(t.into / t.need, { color: 'var(--accent)' }), h('span.num', `${t.into}/${t.need}`));
            })()
          : null,
      ),
      progressRing({ size: 76, stroke: 5, pct, color: 'var(--good)', label: h('div.hud-ring-label', h('b.num', `${doneCount}/${due.length}`), h('small', 'habits')) }),
    ),
    h('div.hud-level', { 'data-xp-target': '' },
      h('div.hud-lv', h('span.label', 'Level'), h('span.hud-lv-num.num', String(lv.level))),
      h('div.grow',
        h('div.row-between', h('span.hud-rank', eqTitle || levelTitle(lv.level)), h('span.num.muted', { style: { fontSize: '12px' } }, `${lv.into} / ${lv.need} XP`)),
        bar(lv.pct, { ticks: true, cls: 'thick' }),
      ),
    ),
    h('div.hud-stats',
      stat('XP today', ds.xp, 'var(--xp)'),
      stat('Focus', `${ds.focusMinutes}m`, 'var(--stat-craft)', !sel.has('focus')),
      stat('Tasks', ds.tasksDone, 'var(--accent)'),
      stat('Urges ridden', ds.urgesRidden, 'var(--stat-spirit)', !sel.has('quit')),
    ),
  );
}

function stat(label, value, color, locked = false) {
  return h('div.hud-stat', { style: { '--c': color }, class: locked ? 'locked' : '' }, h('b.num', locked ? '—' : String(value)), h('span.label', label));
}

function welcomeBanner() {
  const q = sel.todayQuests();
  if (!q?.welcomeBack || q.welcomeBack.claimed) return null;
  return h('section.panel.welcome', { dataset: { key: 'welcome' } },
    h('div.welcome-icon', '↺'),
    h('div.grow', h('div.display', { style: { fontSize: '18px' } }, 'Welcome back, pilot.'), h('div.dim', { style: { fontSize: '14px' } }, 'Nothing was lost. Your strength only slowed. Check any one habit to re-sync: ', h('b', { style: { color: 'var(--xp)' } }, `+${q.welcomeBack.xp} XP`), '.')),
  );
}

function questsPanel() {
  const qs = sel.questStates().filter((q) => q.type !== 'welcome');
  const q = sel.todayQuests();
  const all = qs.length && qs.every((x) => x.claimed);
  return h('section.panel.quests', { dataset: { key: 'quests' } },
    h('div.panel-head', h('h2.label.panel-title', 'Daily quests'), h('span.chip', { style: { '--c': all ? 'var(--good)' : 'var(--xp)' } }, all ? 'Bonus earned' : `Bonus +30`)),
    h('div.stack', qs.map((x) =>
      h('div.quest', { class: x.done ? 'done' : '', dataset: { key: x.id } },
        h('span.quest-check', x.done ? icon('check') : h('span.num', `${x.value}/${x.target}`)),
        h('div.grow', h('div.quest-label', x.label), bar(x.target ? x.value / x.target : 0, { color: x.done ? 'var(--good)' : 'var(--xp)' })),
        h('span.quest-xp.num', `+${x.xp}`),
      ))),
  );
}

function habitsPanel() {
  const list = sel.todayHabits();
  const active = sel.habits('active');
  const done = list.filter((hb) => sel.habitEval(hb.id).doneToday).length;
  return h('section.panel.today-habits', { dataset: { key: 'habits' } },
    h('div.panel-head',
      h('h2.label.panel-title', 'Today’s habits'),
      h('div.row', { style: { gap: '4px' } }, h('span.num.muted', { style: { fontSize: '12px' } }, `${done}/${list.length}`), h('button.icon-btn', { 'aria-label': 'New habit', onclick: () => openHabitEditor(null) }, icon('plus'))),
    ),
    list.length
      ? h('div.stack', list.map((hb) => habitCard(hb)))
      : active.length
        ? emptyState('Clear skies', 'No habits are scheduled today. Rest counts too.')
        : h('div.onboard',
            h('div.onboard-title.display', 'Commission your first habit'),
            h('p.dim', 'Start small: one habit, anchored to something you already do. It takes about 66 days to become automatic. This tracks how close you are.'),
            h('div.row.wrap', { style: { gap: '8px' } },
              h('button.btn.primary', { onclick: () => openHabitEditor(null) }, icon('plus'), 'New habit'),
              h('button.btn.ghost', { onclick: () => openQuickAdd('read 10 min daily #mind') }, 'Try quick add'),
            ),
          ),
  );
}

function quitPanel() {
  if (!sel.has('quit')) return null;
  const qs = sel.quitHabits();
  return h('section.panel.today-quit', { dataset: { key: 'quit' } },
    h('div.panel-head', h('h2.label.panel-title', 'Quit protocol'), h('a.btn.small.ghost', { href: '#/quit' }, qs.length ? 'Open' : 'Start')),
    qs.length
      ? h('div.stack', qs.map(quitMini), h('button.btn.urge-btn', { onclick: () => go('urge', qs[0].id) }, icon('wave'), 'I have an urge'))
      : emptyState('Nothing to quit yet', 'Add one with quick add: "quit: doomscroll"'),
  );
}

function tasksPanel() {
  const day = today();
  const open = sel.openTasks();
  const focus = open.filter((t) => t.boss || (t.due && t.due <= day) || t.priority === 3).slice(0, 4);
  const list = focus.length ? focus : open.slice(0, 3);
  return h('section.panel.today-tasks', { dataset: { key: 'tasks' } },
    h('div.panel-head', h('h2.label.panel-title', 'Mission board'), h('a.btn.small.ghost', { href: '#/tasks' }, `${open.length} open`)),
    list.length
      ? h('div.stack', list.map((t) => taskRow(t, day)))
      : emptyState('Board is clear', 'Quick add a task: "task: essay tmrw !high"'),
  );
}

function taskRow(t, day) {
  const stat = sel.statById(t.stat);
  const overdue = t.due && t.due < day;
  const hp = t.boss ? actions.hpOf(t) : null;
  return h('div.task-mini', { style: { '--c': stat.color }, dataset: { key: t.id } },
    t.boss
      ? h('span.task-mini-boss', icon('skull'))
      : h('button.task-check', { 'aria-label': `Complete ${t.title}`, onclick: (e) => actions.toggleTask(t.id, e.currentTarget) }, icon('check')),
    h('a.grow.task-mini-body', { href: '#/tasks' },
      h('div.task-mini-title', t.title),
      h('div.task-mini-meta',
        t.due ? h('span', { class: overdue ? 'due-soft' : '' }, prettyDay(t.due, day)) : null,
        t.priority === 3 ? h('span.prio', '!high') : null,
        hp ? h('span.num', `HP ${hp.hp}/${hp.max}`) : null,
        t.subtasks?.length && !t.boss ? h('span.num', `${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}`) : null,
      ),
      hp ? bar(hp.hp / hp.max, { color: '#ff6b9a' }) : null,
    ),
  );
}

function nextUnlockPanel() {
  const lv = sel.level();
  const nx = nextUnlock(lv.level);
  if (!nx || sel.devAll()) return null;
  const need = totalXpForLevel(nx.level) - sel.xpTotal();
  return h('section.panel.next-unlock', { dataset: { key: 'next' } },
    h('div.next-icon', nx.icon),
    h('div.grow',
      h('div.label', `Next unlock · Level ${nx.level}`),
      h('div.next-title.display', nx.title),
      h('div.muted', { style: { fontSize: '13px' } }, nx.desc),
    ),
    h('div.next-need', h('b.num', String(need)), h('span.label', 'XP to go')),
  );
}

function chapterPanel() {
  if (!actions.chapterDue()) return null;
  return h('a.panel.chapter-cta', { href: '#/review', dataset: { key: 'chapter' } },
    h('div.chapter-icon', '❖'),
    h('div.grow', h('div.label', 'New week · fresh start'), h('div.display', { style: { fontSize: '18px' } }, 'Open the new Chapter'), h('div.muted', { style: { fontSize: '13px' } }, 'Recap last week, pick 1–3 focus habits. +25 XP')),
    icon('chevron'),
  );
}

function focusPanel() {
  if (!sel.has('focus')) return null;
  const ds = sel.dayStats();
  return h('a.panel.focus-cta', { href: '#/focus', dataset: { key: 'focus' } },
    progressRing({ size: 48, stroke: 4, pct: Math.min(1, ds.focusMinutes / 100), color: 'var(--stat-craft)', label: icon('focus') }),
    h('div.grow', h('div.label', 'Focus reactor'), h('div', { style: { fontWeight: 600 } }, ds.focusSessions ? `${ds.focusSessions} session${ds.focusSessions > 1 ? 's' : ''} · ${ds.focusMinutes} min` : 'Start a focus session')),
    icon('play'),
  );
}

export default {
  title: 'Command Center',
  render(root) {
    const wide = matchMedia('(min-width: 900px)').matches;
    if (wide) {
      root.append(
        h('div.today-grid',
          h('div.col', hud(), welcomeBanner(), chapterPanel(), questsPanel(), nextUnlockPanel()),
          h('div.col', quickAddBar(), habitsPanel()),
          h('div.col', quitPanel(), tasksPanel(), focusPanel()),
        ),
      );
    } else {
      root.append(h('div.stack-lg', hud(), welcomeBanner(), chapterPanel(), habitsPanel(), questsPanel(), quitPanel(), tasksPanel(), focusPanel(), nextUnlockPanel()));
    }
    return startCleanTickers(document.getElementById('screen'));
  },
};
