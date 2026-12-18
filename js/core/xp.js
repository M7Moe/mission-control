// XP economy. The xpEvents ledger is append-only; everything here derives from it.

export const DEFAULT_STATS = [
  { id: 'mind', name: 'MIND', color: '#9b8cff' },
  { id: 'body', name: 'BODY', color: '#3df5a7' },
  { id: 'craft', name: 'CRAFT', color: '#ffb547' },
  { id: 'spirit', name: 'SPIRIT', color: '#5cd6ff' },
  { id: 'social', name: 'SOCIAL', color: '#ff6b9a' },
];
export const EXTRA_STAT_COLORS = ['#c3f75c', '#ff8a5c', '#f7e15c', '#7cf0ff'];

/** XP needed to go from level L to L+1. Fast early, slower later. */
export function xpForLevel(L) {
  return Math.round(100 * Math.pow(L, 1.5));
}

/** Cumulative XP needed to reach level L (L1 = 0). */
export function totalXpForLevel(L) {
  let t = 0;
  for (let i = 1; i < L; i++) t += xpForLevel(i);
  return t;
}

export function levelFromXp(xp) {
  let L = 1;
  let rem = Math.max(0, xp);
  while (rem >= xpForLevel(L)) {
    rem -= xpForLevel(L);
    L++;
  }
  const need = xpForLevel(L);
  return { level: L, into: rem, need, pct: rem / need };
}

/** Stat levels use a gentler curve so they move visibly. */
export function statXpForLevel(L) {
  return Math.round(40 * Math.pow(L, 1.35));
}
export function statLevelFromXp(xp) {
  let L = 1;
  let rem = Math.max(0, xp);
  while (rem >= statXpForLevel(L)) {
    rem -= statXpForLevel(L);
    L++;
  }
  return { level: L, into: rem, need: statXpForLevel(L), pct: rem / statXpForLevel(L) };
}

const RANKS = ['Cadet', 'Cadet', 'Ensign', 'Navigator', 'Lieutenant', 'Pilot', 'Commander', 'Captain', 'Vanguard', 'Admiral', 'Fleet Admiral'];
export function levelTitle(L) {
  return L < RANKS.length ? RANKS[L] : `Fleet Admiral ${L - RANKS.length + 2}`;
}

/** XP rewards. Never negative. */
export const REWARD = {
  habit: (difficulty = 1) => 10 * Math.max(1, Math.min(3, difficulty)),
  task: (priority = 1) => [0, 10, 15, 25][Math.max(1, Math.min(3, priority))],
  subtask: () => 5,
  boss: (maxHp) => 50 + 10 * maxHp,
  focus: (minutes) => Math.max(5, Math.round(minutes)),
  urge: () => 25,
  cleanDay: () => 5,
  quest: () => 15,
  questBonus: () => 30,
  welcomeBack: () => 50,
  chapter: () => 25,
  graduation: () => 200,
  journal: () => 5,
};

/** Live (non-voided) events. */
export function liveEvents(events) {
  const voided = new Set();
  for (const e of events) if (e.voids) voided.add(e.voids);
  return events.filter((e) => !e.voids && !voided.has(e.id) && e.amount > 0);
}

export function totalXp(events) {
  return liveEvents(events).reduce((s, e) => s + e.amount, 0);
}

export function statTotals(events, stats = DEFAULT_STATS) {
  const out = Object.fromEntries(stats.map((s) => [s.id, 0]));
  for (const e of liveEvents(events)) if (e.stat && e.stat in out) out[e.stat] += e.amount;
  return out;
}

/** XP per day key, for sparklines / reviews. */
export function xpByDay(events) {
  const out = {};
  for (const e of liveEvents(events)) out[e.day] = (out[e.day] || 0) + e.amount;
  return out;
}

export function xpInRange(events, fromDay, toDay) {
  return liveEvents(events)
    .filter((e) => e.day >= fromDay && e.day <= toDay)
    .reduce((s, e) => s + e.amount, 0);
}

/** Has an event with this idempotency key already been granted (and not voided)? */
export function hasKey(events, key) {
  return liveEvents(events).some((e) => e.key === key);
}
