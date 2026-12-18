// Derived state. Memoized per store.version, so a render can call these freely.
import * as store from './store.js';
import { today, now } from './clock.js';
import { totalXp, levelFromXp, statTotals, liveEvents, statLevelFromXp } from './core/xp.js';
import { evaluateHabit } from './core/habits.js';
import { evaluateQuit } from './core/quit.js';
import { featuresAt } from './core/unlocks.js';
import { questProgress } from './core/quests.js';
import { seasonFor } from './core/chapters.js';
import { monthStart } from './core/dates.js';

let memoVer = -1;
let memo = new Map();
function cached(key, fn) {
  if (memoVer !== store.version) {
    memoVer = store.version;
    memo = new Map();
  }
  const k = `${key}|${today()}`;
  if (!memo.has(k)) memo.set(k, fn());
  return memo.get(k);
}

export const stats = () => store.setting('stats');
export const statById = (id) => stats().find((s) => s.id === id) || { id, name: (id || '—').toUpperCase(), color: '#a7b0cc' };
export const statColor = (id) => statById(id).color;

export const xpEvents = () => cached('xpEvents', () => liveEvents(store.all('xpEvents')).sort((a, b) => a.ts - b.ts));
export const xpTotal = () => cached('xpTotal', () => totalXp(store.all('xpEvents')));
export const level = () => cached('level', () => levelFromXp(xpTotal()));
export const statXp = () => cached('statXp', () => statTotals(store.all('xpEvents'), stats()));
export const statLevels = () =>
  cached('statLevels', () => Object.fromEntries(Object.entries(statXp()).map(([k, v]) => [k, statLevelFromXp(v)])));

export const devAll = () => !!store.setting('devUnlockAll');
export const unlocked = () => cached('unlocked', () => featuresAt(level().level, devAll()));
export const has = (key) => unlocked().has(key);

export const doneDays = (habitId) =>
  cached(`done:${habitId}`, () => new Set(store.where('habitLogs', (l) => l.habitId === habitId).map((l) => l.day)));

export const habitEval = (habitId) =>
  cached(`eval:${habitId}`, () => {
    const h = store.get('habits', habitId);
    return h ? evaluateHabit(h, doneDays(habitId), today()) : null;
  });

export const habits = (status = 'active') =>
  cached(`habits:${status}`, () =>
    store.where('habits', (h) => h.status === status).sort((a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt)),
  );

export const todayHabits = () => cached('todayHabits', () => habits('active').filter((h) => habitEval(h.id).dueToday));

export const quitHabits = () =>
  cached('quits', () => store.where('quitHabits', (q) => q.status !== 'archived').sort((a, b) => a.createdAt - b.createdAt));
export const quitEval = (quitId) => {
  const q = store.get('quitHabits', quitId);
  return q ? evaluateQuit(q, store.all('relapses'), now()) : null;
};

export const openTasks = () =>
  cached('openTasks', () =>
    store
      .where('tasks', (t) => !t.done)
      .sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || (a.due || '9999').localeCompare(b.due || '9999') || (b.priority || 1) - (a.priority || 1)),
  );

/** Aggregated counts for one day (drives quests and reviews). */
export function dayStats(day = today()) {
  return cached(`dayStats:${day}`, () => {
    const logs = store.where('habitLogs', (l) => l.day === day);
    const habitIds = new Set(habits('active').map((h) => h.id));
    const due = habits('active').filter((h) => evaluateHabit(h, doneDays(h.id), day).dueToday);
    const ev = xpEvents().filter((e) => e.day === day);
    const xpByStat = {};
    for (const e of ev) if (e.stat) xpByStat[e.stat] = (xpByStat[e.stat] || 0) + e.amount;
    const focus = store.where('focusSessions', (f) => f.day === day && f.completed);
    return {
      day,
      habitsDone: logs.filter((l) => habitIds.has(l.habitId) || store.get('habits', l.habitId)).length,
      habitsDoneIds: new Set(logs.map((l) => l.habitId)),
      habitsDue: due.length,
      habitsBeforeNoon: logs.filter((l) => new Date(l.ts).getHours() < 12).length,
      tasksDone: store.where('tasks', (t) => t.done && t.doneDay === day).length,
      tasksAdded: store.where('tasks', (t) => t.createdDay === day).length,
      habitsAdded: store.where('habits', (h) => h.startDay === day).length,
      focusSessions: focus.length,
      focusMinutes: focus.reduce((s, f) => s + f.minutes, 0),
      urgesRidden: store.where('urgeLogs', (u) => u.day === day && u.rodeOut).length,
      bossHits: store.all('tasks').filter((t) => t.boss).flatMap((t) => t.subtasks || []).filter((s) => s.done && s.doneDay === day).length,
      journal: !!store.get('journal', day)?.text,
      xp: ev.reduce((s, e) => s + e.amount, 0),
      xpByStat,
    };
  });
}

export const todayQuests = () => store.get('quests', today());
export function questStates(day = today()) {
  const q = store.get('quests', day);
  if (!q) return [];
  const s = dayStats(day);
  const items = [...(q.welcomeBack ? [q.welcomeBack] : []), ...q.items];
  return items.map((item) => ({ ...item, ...questProgress(item, s) }));
}

export const season = () => seasonFor(today());
export const seasonXp = () => cached('seasonXp', () => xpEvents().filter((e) => e.day >= monthStart(today())).reduce((s, e) => s + e.amount, 0));

export const inventory = () => store.all('inventory');
export const equipped = () => store.setting('equipped');
