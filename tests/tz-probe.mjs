// Run under different TZ values by more.test.js. Prints "ok" or the failure.
if (process.argv[2]) process.env.TZ = process.argv[2];
const { dayKey, addDays, daysBetween, weekStart } = await import('../js/core/dates.js');
const { evaluateHabit } = await import('../js/core/habits.js');

try {
  if (process.argv[2] && Intl.DateTimeFormat().resolvedOptions().timeZone !== process.argv[2]) throw new Error('tz not applied');
  // local midnight boundaries
  const a = dayKey(new Date(2026, 2, 28, 23, 59, 59));
  const b = dayKey(new Date(2026, 2, 29, 0, 0, 1)); // EU DST switch night
  if (a !== '2026-03-28' || b !== '2026-03-29') throw new Error(`midnight ${a} ${b}`);
  const c = dayKey(new Date(2026, 10, 1, 1, 30)); // US DST end night
  if (c !== '2026-11-01') throw new Error(`dst-end ${c}`);
  if (daysBetween('2026-03-01', '2026-03-31').length !== 31) throw new Error('march length');
  if (addDays('2026-11-01', 1) !== '2026-11-02') throw new Error('addDays dst');
  if (weekStart('2026-03-29') !== '2026-03-23') throw new Error('weekStart');
  const e = evaluateHabit({ schedule: { type: 'daily' }, startDay: '2026-03-25' }, daysBetween('2026-03-25', '2026-04-02'), '2026-04-02');
  if (e.streak !== 9 || e.state !== 'ok') throw new Error(`streak ${e.streak}`);
  console.log('ok');
} catch (err) {
  console.log(String(err.message));
}
