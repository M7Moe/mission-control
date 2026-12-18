// Habit engine: Habit Strength (automaticity curve), forgiving "never miss twice" streaks,
// shields and graduation. Everything is derived from the habit's done-days, so nothing is stored
// that could drift out of sync.

import { addDays, daysBetween, weekday, weekStart, diffDays } from './dates.js';

export const STRENGTH_STEP = 1 - Math.pow(0.05, 1 / 66); // ≈0.0444 → 95% after 66 dones
export const MISS_FACTOR = 0.96;
export const GRADUATE_AT = 0.95;
export const MAX_SHIELDS = 3;
export const SHIELD_EVERY = { day: 7, week: 4 };

export function isWeekly(habit) {
  return habit.schedule?.type === 'weekly';
}

/** Is the habit scheduled on this day? (weekly habits: any day is fine) */
export function isScheduledDay(habit, day) {
  const sc = habit.schedule || { type: 'daily' };
  if (sc.type === 'days') return (sc.days || []).includes(weekday(day));
  return true;
}

export function scheduleLabel(habit) {
  const sc = habit.schedule || { type: 'daily' };
  if (sc.type === 'weekly') return `${sc.times}× / week`;
  if (sc.type === 'days') {
    const names = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const d = [...(sc.days || [])].sort();
    if (d.length === 5 && [1, 2, 3, 4, 5].every((x) => d.includes(x))) return 'Weekdays';
    if (d.length === 2 && d.includes(0) && d.includes(6)) return 'Weekends';
    return d.map((x) => names[x]).join(' ');
  }
  return 'Daily';
}

/**
 * Evaluate a habit up to `today`.
 * @param {object} habit  {schedule, startDay}
 * @param {Iterable<string>} doneDays  day keys with a completion
 * @param {string} today  day key
 */
export function evaluateHabit(habit, doneDays, today) {
  const done = doneDays instanceof Set ? doneDays : new Set(doneDays);
  let first = habit.startDay || today;
  for (const d of done) if (d < first) first = d;
  if (first > today) first = today;

  const st = {
    strength: 0,
    streak: 0,
    best: 0,
    consecMiss: 0,
    shields: 0,
    runDone: 0,
    completions: 0,
    misses: 0,
    shieldsUsed: 0,
  };
  const history = {}; // day -> 'done' | 'miss' | 'shield' | 'pending' | 'off'
  const strengthByDay = {};
  const weekly = isWeekly(habit);
  const shieldEvery = weekly ? SHIELD_EVERY.week : SHIELD_EVERY.day;

  const onDone = () => {
    st.strength += STRENGTH_STEP * (1 - st.strength);
    st.completions++;
  };
  const onStreakHit = () => {
    st.streak++;
    st.best = Math.max(st.best, st.streak);
    st.consecMiss = 0;
    st.runDone++;
    if (st.runDone % shieldEvery === 0) st.shields = Math.min(MAX_SHIELDS, st.shields + 1);
  };
  /** returns 'shield' or 'miss' */
  const onStreakMiss = () => {
    if (st.shields > 0) {
      st.shields--;
      st.shieldsUsed++;
      return 'shield';
    }
    st.consecMiss++;
    st.misses++;
    if (st.consecMiss >= 2) {
      st.streak = 0;
      st.runDone = 0;
    }
    return 'miss';
  };

  if (!weekly) {
    for (const day of daysBetween(first, today)) {
      const due = isScheduledDay(habit, day);
      if (done.has(day)) {
        onDone();
        onStreakHit();
        history[day] = 'done';
      } else if (!due) {
        history[day] = 'off';
      } else if (day === today) {
        history[day] = 'pending';
      } else {
        const r = onStreakMiss();
        if (r === 'miss') st.strength *= MISS_FACTOR;
        history[day] = r;
      }
      strengthByDay[day] = st.strength;
    }
  } else {
    const target = Math.max(1, habit.schedule.times || 1);
    const thisWeek = weekStart(today);
    let ws = weekStart(first);
    while (ws <= thisWeek) {
      const days = daysBetween(ws, addDays(ws, 6));
      let c = 0;
      for (const day of days) {
        if (day > today) break;
        if (done.has(day)) {
          c++;
          onDone();
          history[day] = 'done';
        } else history[day] = day === today ? 'pending' : 'off';
        strengthByDay[day] = st.strength;
      }
      const closed = ws < thisWeek;
      if (c >= target) onStreakHit();
      else if (closed) {
        const r = onStreakMiss();
        if (r === 'miss') {
          for (let i = c; i < target; i++) st.strength *= MISS_FACTOR;
        }
        // mark the week's last day so the heatmap can show a calm grey / shield marker
        const last = days[6];
        if (history[last] !== 'done') history[last] = r;
        strengthByDay[last] = st.strength;
      }
      ws = addDays(ws, 7);
    }
  }

  const doneToday = done.has(today);
  let dueToday;
  let weekCount = 0;
  if (weekly) {
    const ws2 = weekStart(today);
    for (const d of daysBetween(ws2, today)) if (done.has(d)) weekCount++;
    dueToday = weekCount < habit.schedule.times || doneToday;
  } else {
    dueToday = isScheduledDay(habit, today) || doneToday;
  }

  const state =
    st.completions === 0 && st.misses === 0 ? 'new' : st.consecMiss >= 2 ? 'broken' : st.consecMiss === 1 ? 'cracked' : 'ok';

  return {
    strength: st.strength,
    strengthPct: Math.floor(st.strength * 100 + 1e-9),
    streak: st.streak,
    best: st.best,
    state,
    shields: st.shields,
    shieldsUsed: st.shieldsUsed,
    completions: st.completions,
    misses: st.misses,
    history,
    strengthByDay,
    doneToday,
    dueToday,
    weekCount,
    weekTarget: weekly ? habit.schedule.times : null,
    unit: weekly ? 'week' : 'day',
    graduationReady: st.strength >= GRADUATE_AT,
    ageDays: diffDays(first, today) + 1,
  };
}

/** Strength on a given day (or the latest earlier day). */
export function strengthOn(evaluation, day) {
  if (day in evaluation.strengthByDay) return evaluation.strengthByDay[day];
  let best = 0;
  let bestDay = '';
  for (const [d, s] of Object.entries(evaluation.strengthByDay)) if (d <= day && d > bestDay) (bestDay = d), (best = s);
  return best;
}

/** Rough "days to graduation" estimate if done every due unit from now on. */
export function estimateDaysToGraduate(strength) {
  if (strength >= GRADUATE_AT) return 0;
  return Math.ceil(Math.log((1 - GRADUATE_AT) / (1 - strength)) / Math.log(1 - STRENGTH_STEP));
}
