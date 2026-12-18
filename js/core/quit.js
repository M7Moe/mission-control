// Quit-habits: clean time, best run, days free. Relapses reset the current run only.

import { dayKey, addDays, diffDays } from './dates.js';

export function relapsesFor(quitId, relapses) {
  return relapses.filter((r) => r.quitId === quitId).sort((a, b) => a.ts - b.ts);
}

export function evaluateQuit(quit, relapses, nowTs) {
  const rs = relapsesFor(quit.id, relapses).filter((r) => r.ts <= nowTs);
  let runStart = quit.startTs;
  let best = 0;
  for (const r of rs) {
    best = Math.max(best, r.ts - runStart);
    runStart = r.ts;
  }
  const current = Math.max(0, nowTs - runStart);
  best = Math.max(best, current);
  return { runStart, current, best, relapseCount: rs.length, lastRelapse: rs.at(-1) || null };
}

/** Days in [fromDay, toDay] (inclusive, capped at today) on which there was no relapse and the quit had started. */
export function daysFree(quit, relapses, fromDay, toDay) {
  const startDay = dayKey(new Date(quit.startTs));
  const relapseDays = new Set(relapsesFor(quit.id, relapses).map((r) => dayKey(new Date(r.ts))));
  let from = fromDay < startDay ? startDay : fromDay;
  let n = 0;
  for (let d = from; d <= toDay; d = addDays(d, 1)) if (!relapseDays.has(d)) n++;
  return n;
}

/** Completed clean days (strictly before today) that can earn the small daily XP. */
export function completedCleanDays(quit, relapses, today) {
  const startDay = dayKey(new Date(quit.startTs));
  const relapseDays = new Set(relapsesFor(quit.id, relapses).map((r) => dayKey(new Date(r.ts))));
  const out = [];
  // the start day is partial; first fully clean day is the day after start
  for (let d = addDays(startDay, 1); d < today; d = addDays(d, 1)) if (!relapseDays.has(d)) out.push(d);
  return out;
}

/** Top triggers from urge logs: counts of tags, places, feelings and hour buckets. */
export function topTriggers(urgeLogs, limit = 5) {
  const counts = new Map();
  const bump = (k) => counts.set(k, (counts.get(k) || 0) + 1);
  for (const u of urgeLogs) {
    (u.tags || []).forEach((t) => bump(`#${t}`));
    if (u.place) bump(`@${u.place}`);
    if (u.feeling) bump(`~${u.feeling}`);
    if (u.ts != null) {
      const h = new Date(u.ts).getHours();
      bump(h < 6 ? 'late night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening');
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([label, count]) => ({ label, count }));
}

export { diffDays };
