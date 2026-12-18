import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, addDays, diffDays, weekday, weekStart, daysBetween, dayNum } from '../js/core/dates.js';
import { xpForLevel, levelFromXp, totalXpForLevel, totalXp, statTotals, liveEvents } from '../js/core/xp.js';
import { evaluateHabit, STRENGTH_STEP, GRADUATE_AT, estimateDaysToGraduate } from '../js/core/habits.js';
import { evaluateQuit, daysFree, completedCleanDays, topTriggers } from '../js/core/quit.js';
import { parseQuickAdd } from '../js/core/parser.js';
import { generateQuests, questProgress, welcomeBackQuest } from '../js/core/quests.js';
import { featuresAt, unlocksBetween, nextUnlock } from '../js/core/unlocks.js';
import { rollLoot, LOOT } from '../js/core/loot.js';
import { seasonFor, chapterNumber } from '../js/core/chapters.js';
import { mulberry32 } from '../js/core/rng.js';
import { DEFAULT_STATS } from '../js/core/xp.js';

// ---------- dates ----------
test('dates: addDays crosses month/year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
test('dates: DST transitions do not skip or duplicate days', () => {
  // EU DST 2026-03-29, US 2026-03-08, back 2026-10-25 / 11-01
  for (const d of ['2026-03-08', '2026-03-29', '2026-10-25', '2026-11-01']) {
    assert.equal(diffDays(d, addDays(d, 1)), 1);
    assert.equal(addDays(addDays(d, 1), -1), d);
  }
  assert.equal(daysBetween('2026-03-27', '2026-03-31').length, 5);
});
test('dates: weekday and weekStart (Monday)', () => {
  assert.equal(weekday('2026-12-18'), 5); // Friday
  assert.equal(weekStart('2026-12-18'), '2026-12-14');
  assert.equal(weekStart('2026-12-14'), '2026-12-14');
  assert.equal(weekStart('2026-12-20'), '2026-12-14'); // Sunday belongs to the previous Monday
});
test('dates: dayKey uses local time, so 23:59 and 00:01 land on different days', () => {
  const late = new Date(2026, 11, 18, 23, 59);
  const early = new Date(2026, 11, 19, 0, 1);
  assert.equal(dayKey(late), '2026-12-18');
  assert.equal(dayKey(early), '2026-12-19');
  assert.equal(dayNum(dayKey(early)) - dayNum(dayKey(late)), 1);
});

// ---------- xp ----------
test('xp: curve is increasing and fast early', () => {
  assert.equal(xpForLevel(1), 100);
  for (let L = 1; L < 30; L++) assert.ok(xpForLevel(L + 1) > xpForLevel(L));
  assert.equal(levelFromXp(0).level, 1);
  assert.equal(levelFromXp(99).level, 1);
  assert.equal(levelFromXp(100).level, 2);
  assert.equal(levelFromXp(totalXpForLevel(10)).level, 10);
  assert.equal(levelFromXp(totalXpForLevel(10) - 1).level, 9);
});
test('xp: voided events are excluded, negative amounts never count', () => {
  const ev = [
    { id: 'a', amount: 20, stat: 'body', day: 'x' },
    { id: 'b', amount: 30, stat: 'mind', day: 'x' },
    { id: 'c', amount: 0, voids: 'b', day: 'x' },
    { id: 'd', amount: -50, stat: 'mind', day: 'x' },
  ];
  assert.equal(totalXp(ev), 20);
  assert.equal(liveEvents(ev).length, 1);
  assert.deepEqual(statTotals(ev, DEFAULT_STATS).body, 20);
  assert.deepEqual(statTotals(ev, DEFAULT_STATS).mind, 0);
});

// ---------- habits ----------
const daily = { schedule: { type: 'daily' }, startDay: '2026-01-01' };
const runOf = (start, n) => daysBetween(start, addDays(start, n - 1));

test('habit strength: grows along an automaticity curve and graduates around 66 dones', () => {
  const e1 = evaluateHabit(daily, runOf('2026-01-01', 1), '2026-01-01');
  assert.ok(Math.abs(e1.strength - STRENGTH_STEP) < 1e-9);
  const e65 = evaluateHabit(daily, runOf('2026-01-01', 65), addDays('2026-01-01', 64));
  const e66 = evaluateHabit(daily, runOf('2026-01-01', 66), addDays('2026-01-01', 65));
  assert.ok(e65.strength < GRADUATE_AT);
  assert.ok(e66.strength >= GRADUATE_AT - 1e-9);
  assert.equal(e66.graduationReady, true);
  // fast early, slower late
  const gainEarly = evaluateHabit(daily, runOf('2026-01-01', 10), '2026-01-10').strength;
  const gainLate = e66.strength - evaluateHabit(daily, runOf('2026-01-01', 56), addDays('2026-01-01', 55)).strength;
  assert.ok(gainEarly > gainLate);
});
test('habit strength: a miss lowers strength a bit but never resets it', () => {
  const done = runOf('2026-01-01', 20).filter((d) => d !== '2026-01-15');
  const withMiss = evaluateHabit(daily, done, '2026-01-20');
  const perfect = evaluateHabit(daily, runOf('2026-01-01', 20), '2026-01-20');
  assert.ok(withMiss.strength < perfect.strength);
  assert.ok(withMiss.strength > perfect.strength * 0.85);
});
test('today not yet done is pending, not a miss', () => {
  const e = evaluateHabit(daily, runOf('2026-01-01', 5), '2026-01-06');
  assert.equal(e.history['2026-01-06'], 'pending');
  assert.equal(e.state, 'ok');
  assert.equal(e.streak, 5);
});
test('never miss twice: one miss cracks, two in a row break', () => {
  // 5 dones, miss day 6 → cracked, streak survives
  let e = evaluateHabit(daily, runOf('2026-01-01', 5), '2026-01-07');
  assert.equal(e.state, 'cracked');
  assert.equal(e.streak, 5);
  // miss day 6 and 7 → broken
  e = evaluateHabit(daily, runOf('2026-01-01', 5), '2026-01-08');
  assert.equal(e.state, 'broken');
  assert.equal(e.streak, 0);
  assert.equal(e.best, 5);
  // cracked, then done → streak continues
  e = evaluateHabit(daily, [...runOf('2026-01-01', 5), '2026-01-07'], '2026-01-07');
  assert.equal(e.state, 'ok');
  assert.equal(e.streak, 6);
});
test('shields: earned every 7-day run, max 3, auto-protect a miss', () => {
  let e = evaluateHabit(daily, runOf('2026-01-01', 7), '2026-01-07');
  assert.equal(e.shields, 1);
  e = evaluateHabit(daily, runOf('2026-01-01', 35), addDays('2026-01-01', 34));
  assert.equal(e.shields, 3);
  // 7 dones then a miss: shield is consumed, no crack, strength unchanged
  const seven = runOf('2026-01-01', 7);
  e = evaluateHabit(daily, [...seven, '2026-01-09'], '2026-01-09');
  assert.equal(e.history['2026-01-08'], 'shield');
  assert.equal(e.shields, 0);
  assert.equal(e.state, 'ok');
  assert.equal(e.streak, 8);
  const noMiss = evaluateHabit(daily, runOf('2026-01-01', 8), '2026-01-08');
  assert.ok(Math.abs(e.strength - noMiss.strength) < 1e-12);
});
test('specific-days schedule: off days are neither done nor missed', () => {
  const h = { schedule: { type: 'days', days: [1, 3, 5] }, startDay: '2026-12-14' }; // Mon
  const e = evaluateHabit(h, ['2026-12-14', '2026-12-16', '2026-12-18'], '2026-12-18');
  assert.equal(e.history['2026-12-15'], 'off');
  assert.equal(e.streak, 3);
  assert.equal(e.state, 'ok');
  const e2 = evaluateHabit(h, ['2026-12-14'], '2026-12-18'); // missed Wed, Fri pending
  assert.equal(e2.history['2026-12-16'], 'miss');
  assert.equal(e2.history['2026-12-18'], 'pending');
  assert.equal(e2.state, 'cracked');
});
test('weekly habits: a short week counts as one miss unit', () => {
  const h = { schedule: { type: 'weekly', times: 3 }, startDay: '2026-11-30' };
  const wk1 = ['2026-11-30', '2026-12-02', '2026-12-04'];
  const e = evaluateHabit(h, wk1, '2026-12-08');
  assert.equal(e.streak, 1);
  assert.equal(e.unit, 'week');
  const e2 = evaluateHabit(h, [...wk1, '2026-12-08'], '2026-12-16'); // week 2 short (1/3)
  assert.equal(e2.state, 'cracked');
  assert.equal(e2.streak, 1);
  assert.equal(e2.weekCount, 0);
  assert.equal(e2.dueToday, true);
});
test('estimateDaysToGraduate is sane', () => {
  assert.equal(estimateDaysToGraduate(0), 66);
  assert.equal(estimateDaysToGraduate(0.96), 0);
});

// ---------- quit ----------
test('quit: relapse resets current run but keeps best and history', () => {
  const H = 3600e3;
  const q = { id: 'q', startTs: 0 };
  const rel = [{ quitId: 'q', ts: 100 * H }];
  const e = evaluateQuit(q, rel, 110 * H);
  assert.equal(e.current, 10 * H);
  assert.equal(e.best, 100 * H);
  assert.equal(e.relapseCount, 1);
});
test('quit: days free and completed clean days', () => {
  const start = new Date(2026, 11, 1, 9).getTime();
  const q = { id: 'q', startTs: start };
  const rel = [{ quitId: 'q', ts: new Date(2026, 11, 5, 20).getTime() }];
  assert.equal(daysFree(q, rel, '2026-12-01', '2026-12-10'), 9);
  assert.deepEqual(completedCleanDays(q, rel, '2026-12-07'), ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-06']);
});
test('quit: top triggers', () => {
  const t = topTriggers([
    { tags: ['bored'], place: 'bed', ts: new Date(2026, 0, 1, 23).getTime() },
    { tags: ['bored', 'tired'], place: 'bed', ts: new Date(2026, 0, 2, 22).getTime() },
  ]);
  assert.equal(t[0].count, 2);
});

// ---------- parser ----------
const ctx = { today: '2026-12-18', stats: DEFAULT_STATS };
test('parser: habit with schedule and stat', () => {
  const r = parseQuickAdd('read 20 min daily #mind', ctx);
  assert.equal(r.kind, 'habit');
  assert.equal(r.title, 'Read 20 min');
  assert.equal(r.stat, 'mind');
  assert.deepEqual(r.schedule, { type: 'daily' });
});
test('parser: quit prefix', () => {
  const r = parseQuickAdd('quit: doomscroll', ctx);
  assert.equal(r.kind, 'quit');
  assert.equal(r.title, 'Doomscroll');
});
test('parser: task with due and priority', () => {
  const r = parseQuickAdd('task: finish physics hw tmrw !high', ctx);
  assert.equal(r.kind, 'task');
  assert.equal(r.title, 'Finish physics hw');
  assert.equal(r.due, '2026-12-19');
  assert.equal(r.priority, 3);
});
test('parser: weekly + weekday + alias + boss', () => {
  assert.deepEqual(parseQuickAdd('gym 3x/week #fit', ctx).schedule, { type: 'weekly', times: 3 });
  assert.equal(parseQuickAdd('gym 3x/week #fit', ctx).stat, 'body');
  assert.deepEqual(parseQuickAdd('stretch every mon wed fri', ctx).schedule, { type: 'days', days: [1, 3, 5] });
  const b = parseQuickAdd('boss: ship portfolio by fri', ctx);
  assert.equal(b.boss, true);
  assert.equal(b.due, '2026-12-25'); // Friday the 18th → next Friday
  assert.equal(b.title, 'Ship portfolio');
  assert.equal(parseQuickAdd('call mom', ctx).kind, 'task');
  assert.equal(parseQuickAdd('essay in 3 days !2', ctx).due, '2026-12-21');
  assert.equal(parseQuickAdd('essay in 3 days !2', ctx).priority, 2);
});

// ---------- quests ----------
test('quests: deterministic, 3 distinct, based on data', () => {
  const c = {
    habits: [
      { id: 'h1', title: 'Read', stat: 'mind', strength: 0.4, dueToday: true },
      { id: 'h2', title: 'Run', stat: 'body', strength: 0.1, dueToday: true },
    ],
    unlocked: featuresAt(4),
    quitCount: 1,
    openTasks: 3,
    activeBoss: true,
    stats: DEFAULT_STATS,
  };
  const a = generateQuests('2026-12-18', c);
  const b = generateQuests('2026-12-18', c);
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((q) => q.type)).size, 3);
  // across 60 days: never both habits_n and all_habits
  for (let i = 0; i < 60; i++) {
    const qs = generateQuests(addDays('2026-01-01', i), c).map((q) => q.type);
    assert.ok(!(qs.includes('habits_n') && qs.includes('all_habits')));
  }
  // empty user gets onboarding quests
  const empty = generateQuests('2026-12-18', { habits: [], unlocked: featuresAt(1), openTasks: 0 });
  assert.ok(empty.some((q) => q.type === 'add_habit'));
});
test('quests: progress', () => {
  const q = { type: 'habits_n', target: 2 };
  assert.deepEqual(questProgress(q, { habitsDone: 1 }), { value: 1, target: 2, done: false });
  assert.equal(questProgress(q, { habitsDone: 3 }).done, true);
  assert.equal(questProgress(welcomeBackQuest('2026-12-18', 3), { habitsDone: 1 }).done, true);
});

// ---------- unlocks / loot / seasons ----------
test('unlocks: progressive', () => {
  assert.ok(!featuresAt(1).has('quit'));
  assert.ok(featuresAt(2).has('quit'));
  assert.equal(featuresAt(1, true).size, featuresAt(99).size);
  assert.deepEqual(unlocksBetween(1, 3).map((f) => f.key), ['quit', 'focus', 'journal']);
  assert.equal(nextUnlock(1).key, 'quit');
});
test('loot: respects ownership and chance', () => {
  const rng = mulberry32(1);
  let drops = 0;
  for (let i = 0; i < 1000; i++) if (rollLoot(rng, 'habit', [])) drops++;
  assert.ok(drops > 40 && drops < 130, `drops=${drops}`);
  assert.equal(rollLoot(() => 0, 'boss', LOOT.map((l) => l.id)), null);
});
test('seasons and chapters are deterministic', () => {
  assert.deepEqual(seasonFor('2026-12-18'), seasonFor('2026-12'));
  assert.notEqual(seasonFor('2026-12').name, seasonFor('2027-01').name);
  assert.equal(chapterNumber('2026-12-16', '2026-12-18'), 1);
  assert.equal(chapterNumber('2026-12-16', '2026-12-21'), 2);
});
