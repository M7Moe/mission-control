// Daily quests: 3 per day, generated deterministically from the day + the user's own data.

import { seeded, shuffle } from './rng.js';

export const QUEST_XP = 15;
export const QUEST_BONUS_XP = 30;

/**
 * @param {string} day
 * @param {object} ctx {habits:[{id,title,stat,strength,dueToday}], unlocked:Set, quitCount, openTasks, activeBoss, stats:[{id,name}]}
 */
export function generateQuests(day, ctx) {
  const rng = seeded(`quests:${day}`);
  const due = (ctx.habits || []).filter((h) => h.dueToday);
  const has = (k) => ctx.unlocked?.has(k);
  const pool = [];

  if (due.length === 0) {
    pool.push({ type: 'add_habit', target: 1, label: 'Commission a new habit', w: 3 });
    pool.push({ type: 'habits_n', target: 1, label: 'Check off your first habit', w: 2 });
  } else {
    const n = Math.min(3, due.length);
    pool.push({ type: 'habits_n', target: n, label: `Complete ${n} habit${n > 1 ? 's' : ''}`, w: 4 });
    if (due.length >= 2) pool.push({ type: 'all_habits', target: due.length, label: 'Clear every habit due today', w: 2 });
    pool.push({ type: 'early_habit', target: 1, label: 'Complete a habit before noon', w: 1.5 });
    const weakest = [...due].sort((a, b) => a.strength - b.strength)[0];
    if (weakest) pool.push({ type: 'habit_specific', ref: weakest.id, target: 1, label: `Reinforce your weakest link: ${weakest.title}`, w: 2 });
    const statIds = [...new Set(due.map((h) => h.stat).filter(Boolean))];
    if (statIds.length) {
      const sid = statIds[Math.floor(rng() * statIds.length)];
      const sname = ctx.stats?.find((s) => s.id === sid)?.name || sid.toUpperCase();
      pool.push({ type: 'stat_xp', ref: sid, target: 30, label: `Earn 30 XP in ${sname}`, w: 1.5 });
    }
  }
  if ((ctx.openTasks || 0) >= 1) {
    const n = Math.min(2, ctx.openTasks);
    pool.push({ type: 'tasks_n', target: n, label: `Finish ${n} task${n > 1 ? 's' : ''}`, w: 2.5 });
  } else {
    pool.push({ type: 'add_task', target: 1, label: 'Log a task for the mission board', w: 1 });
  }
  if (has('focus')) {
    pool.push({ type: 'focus_1', target: 1, label: 'Complete one focus session', w: 3 });
    pool.push({ type: 'focus_min', target: 50, label: 'Focus for 50 minutes total', w: 1 });
  }
  if (has('quit') && (ctx.quitCount || 0) > 0) {
    pool.push({ type: 'urge', target: 1, label: 'Ride out an urge (Urge Surf)', w: 1.2 });
  }
  if (has('bosses') && ctx.activeBoss) pool.push({ type: 'boss_hits', target: 2, label: 'Land 2 hits on a boss', w: 2.5 });
  if (has('journal')) pool.push({ type: 'journal', target: 1, label: 'Write today’s log line', w: 1.5 });

  // weighted sample without replacement, one per type
  const chosen = [];
  let remaining = shuffle(rng, pool);
  while (chosen.length < 3 && remaining.length) {
    const total = remaining.reduce((s, q) => s + q.w, 0);
    let r = rng() * total;
    let idx = 0;
    for (; idx < remaining.length; idx++) {
      r -= remaining[idx].w;
      if (r <= 0) break;
    }
    idx = Math.min(idx, remaining.length - 1);
    const q = remaining[idx];
    chosen.push(q);
    // avoid near-duplicates
    const twin = { habits_n: 'all_habits', all_habits: 'habits_n', focus_1: 'focus_min', focus_min: 'focus_1' }[q.type];
    remaining = remaining.filter((x, i) => i !== idx && x.type !== twin);
  }
  return chosen.map((q, i) => ({ id: `${day}:${i}`, type: q.type, target: q.target, label: q.label, ref: q.ref || null, xp: QUEST_XP, claimed: false }));
}

export function welcomeBackQuest(day, gapDays) {
  return {
    id: `${day}:welcome`,
    type: 'welcome',
    target: 1,
    label: gapDays > 6 ? 'Welcome back, pilot. Check in on any one habit' : 'Welcome back. Check any one habit to re-sync',
    xp: 50,
    claimed: false,
    ref: null,
  };
}

/**
 * @param {object} q quest item
 * @param {object} s day stats {habitsDone, habitsDoneIds:Set, habitsDue, habitsBeforeNoon, tasksDone, focusSessions,
 *                   focusMinutes, urgesRidden, bossHits, xpByStat:{}, journal, habitsAdded, tasksAdded}
 */
export function questProgress(q, s) {
  const v = (() => {
    switch (q.type) {
      case 'habits_n': return s.habitsDone;
      case 'all_habits': return s.habitsDone;
      case 'early_habit': return s.habitsBeforeNoon;
      case 'habit_specific': return s.habitsDoneIds?.has(q.ref) ? 1 : 0;
      case 'stat_xp': return s.xpByStat?.[q.ref] || 0;
      case 'tasks_n': return s.tasksDone;
      case 'add_task': return s.tasksAdded;
      case 'add_habit': return s.habitsAdded;
      case 'focus_1': return s.focusSessions;
      case 'focus_min': return s.focusMinutes;
      case 'urge': return s.urgesRidden;
      case 'boss_hits': return s.bossHits;
      case 'journal': return s.journal ? 1 : 0;
      case 'welcome': return s.habitsDone;
      default: return 0;
    }
  })() || 0;
  const target = q.type === 'all_habits' ? Math.max(1, s.habitsDue ?? q.target) : q.target;
  return { value: Math.min(v, target), target, done: v >= target };
}
