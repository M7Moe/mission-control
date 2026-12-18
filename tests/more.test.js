import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newlyEarned, ACHIEVEMENTS } from '../js/core/achievements.js';
import { parseQuickAdd } from '../js/core/parser.js';
import { evaluateHabit } from '../js/core/habits.js';
import { DEFAULT_STATS, levelTitle, REWARD } from '../js/core/xp.js';
import { generateQuests } from '../js/core/quests.js';
import { daysBetween, addDays } from '../js/core/dates.js';

const ctx = { today: '2026-12-18', stats: DEFAULT_STATS };

test('achievements: only new and satisfied ones are returned', () => {
  const snap = { habitChecks: 1, bestStreak: 8, shieldsUsed: 0, comebacks: 0, graduated: 0, bossesDefeated: 0, urgesRidden: 0, bestCleanDays: 0, focusMinutes: 0, chaptersReviewed: 0, level: 2, minStatXp: 0 };
  assert.deepEqual(newlyEarned(snap, []), ['first-rep', 'week-one']);
  assert.deepEqual(newlyEarned(snap, ['first-rep']), ['week-one']);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
});

test('parser: edge cases', () => {
  assert.equal(parseQuickAdd('   ', ctx).title, '');
  assert.equal(parseQuickAdd('habit: floss', ctx).kind, 'habit');
  assert.deepEqual(parseQuickAdd('habit: floss', ctx).schedule, { type: 'daily' });
  assert.equal(parseQuickAdd('pay rent 2027-01-01', ctx).due, '2027-01-01');
  assert.equal(parseQuickAdd('call grandma #family', ctx).stat, 'social');
  assert.deepEqual(parseQuickAdd('call grandma #unknowntag', ctx).tags, ['unknowntag']);
  assert.equal(parseQuickAdd('TASK: Big Thing !!', ctx).priority, 3);
  assert.equal(parseQuickAdd('run weekends #body', ctx).kind, 'habit');
  assert.deepEqual(parseQuickAdd('run weekends #body', ctx).schedule, { type: 'days', days: [0, 6] });
  assert.equal(parseQuickAdd('stretch 5 times a week', ctx).schedule.times, 5);
  // a task due on today's weekday means next week, not today
  assert.equal(parseQuickAdd('essay fri', ctx).due, '2026-12-25');
  assert.equal(parseQuickAdd('essay tomorrow', ctx).title, 'Essay');
});

test('habits: a long gap breaks the streak but strength only decays, never resets', () => {
  const h = { schedule: { type: 'daily' }, startDay: '2026-01-01' };
  const done = daysBetween('2026-01-01', '2026-01-30');
  const before = evaluateHabit(h, done, '2026-01-31').strength;
  const after = evaluateHabit(h, done, '2026-02-10');
  assert.equal(after.state, 'broken');
  assert.ok(after.strength > 0);
  assert.ok(after.strength < before);
  // coming back: one rep restarts the streak and strength climbs again
  const back = evaluateHabit(h, [...done, '2026-02-10'], '2026-02-10');
  assert.equal(back.streak, 1);
  assert.ok(back.strength > after.strength);
});

test('habits: completions logged before startDay (backfill) are counted', () => {
  const h = { schedule: { type: 'daily' }, startDay: '2026-01-05' };
  const e = evaluateHabit(h, ['2026-01-03', '2026-01-04', '2026-01-05'], '2026-01-05');
  assert.equal(e.completions, 3);
  assert.equal(e.streak, 3);
});

test('xp: rewards are positive and level titles exist', () => {
  for (const [k, fn] of Object.entries(REWARD)) assert.ok(fn(1) > 0, k);
  assert.equal(levelTitle(1), 'Cadet');
  assert.match(levelTitle(14), /Fleet Admiral/);
});

test('quests: welcome-aware generation never crashes on odd data', () => {
  for (let i = 0; i < 40; i++) {
    const qs = generateQuests(addDays('2026-01-01', i), { habits: [{ id: 'a', title: 'A', stat: null, strength: 0, dueToday: true }], unlocked: new Set(['focus', 'quit', 'bosses', 'journal']), quitCount: 0, openTasks: 0, activeBoss: true });
    assert.equal(qs.length, 3);
  }
});

test('dates behave the same in far-apart time zones (DST, UTC+14, UTC-10)', () => {
  const script = fileURLToPath(new URL('./tz-probe.mjs', import.meta.url));
  for (const tz of ['Pacific/Kiritimati', 'Pacific/Honolulu', 'Europe/Berlin', 'America/New_York', 'Asia/Jerusalem']) {
    const out = execFileSync(process.execPath, [script, tz]).toString().trim();
    assert.equal(out, 'ok', `${tz}: ${out}`);
  }
});
