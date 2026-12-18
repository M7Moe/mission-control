// Dev tools (?dev=1): unlock everything, time travel, and simulate realistic history.
import * as store from './store.js';
import * as actions from './actions.js';
import { today, now, setOffsetDays, getOffsetDays } from './clock.js';
import { addDays, startOfDayTs, weekday, weekStart, daysBetween } from './core/dates.js';
import { REWARD } from './core/xp.js';
import { evaluateHabit } from './core/habits.js';
import { generateQuests } from './core/quests.js';
import { featuresAt } from './core/unlocks.js';
import { mulberry32, uid } from './core/rng.js';
import { LOOT } from './core/loot.js';

const ts = (day, hour, min = 0) => startOfDayTs(day) + hour * 3600e3 + min * 60e3;

/**
 * Build `days` of believable history ending yesterday.
 * Habits have different adherence; one is close to graduating; quits have relapses and urges.
 */
export async function simulateHistory(days = 45, { seed = 7 } = {}) {
  const rng = mulberry32(seed);
  const end = today();
  const start = addDays(end, -days);
  store.setSetting('firstDay', start);

  const defs = [
    { title: 'Read 20 minutes', stat: 'mind', difficulty: 1, rate: 0.86, plan: { after: 'get into bed', will: 'read 20 minutes', where: 'in bed, phone across the room' }, startOffset: 0 },
    { title: 'Workout', stat: 'body', difficulty: 3, rate: 0.75, schedule: { type: 'weekly', times: 3 }, plan: { after: 'finish school', will: 'work out for 40 min', where: 'at the gym' }, startOffset: 0 },
    { title: 'Code side project', stat: 'craft', difficulty: 2, rate: 0.7, schedule: { type: 'days', days: [1, 2, 3, 4, 5] }, plan: { after: 'eat dinner', will: 'code for 45 min', where: 'at my desk' }, startOffset: 5 },
    { title: 'Meditate 10 min', stat: 'spirit', difficulty: 1, rate: 0.55, plan: { after: 'wake up', will: 'meditate 10 minutes', where: 'on the floor by the window' }, startOffset: 12 },
    { title: 'Message a friend', stat: 'social', difficulty: 1, rate: 0.6, schedule: { type: 'days', days: [2, 4, 6] }, plan: { after: 'eat lunch', will: 'message one friend', where: '' }, startOffset: 18 },
    // a veteran habit that started long before, to show graduation (strength ~94%, one more rep graduates)
    { title: 'Drink water on waking', stat: 'body', difficulty: 1, rate: 0.98, plan: { after: 'my alarm goes off', will: 'drink a glass of water', where: 'kitchen' }, startOffset: -24, graduate: true },
  ];

  const habits = [], logs = [], xp = [];
  defs.forEach((d, i) => {
    const startDay = addDays(start, d.startOffset);
    const hb = { id: uid('h_'), title: d.title, stat: d.stat, difficulty: d.difficulty, schedule: d.schedule || { type: 'daily' }, plan: d.plan, startDay, status: 'active', order: i + 1, createdAt: ts(startDay, 9) };
    habits.push(hb);
    // a 4-day slump in the middle (the "novelty dip"), then recovery
    const slumpFrom = addDays(start, Math.floor(days * 0.45));
    const slumpTo = addDays(slumpFrom, 3);
    const doneDays = [];
    for (const day of daysBetween(startDay, addDays(end, -1))) {
      const sched = hb.schedule;
      const due = sched.type === 'days' ? sched.days.includes(weekday(day)) : true;
      let p = sched.type === 'weekly' ? (d.rate * sched.times) / 7 : d.rate;
      if (!d.graduate && day >= slumpFrom && day <= slumpTo) p *= 0.15;
      if (!due) p = 0.04;
      if (rng() < p) doneDays.push(day);
    }
    if (d.graduate) {
      // 65 perfect days → 94.8%; one tap today crosses 95% and triggers the graduation ceremony
      hb.startDay = addDays(end, -65);
      hb.createdAt = ts(hb.startDay, 9);
      doneDays.length = 0;
      doneDays.push(...daysBetween(hb.startDay, addDays(end, -1)));
    }
    for (const day of doneDays) {
      const t = ts(day, 7 + Math.floor(rng() * 14), Math.floor(rng() * 60));
      logs.push({ id: `${hb.id}:${day}`, habitId: hb.id, day, ts: t, createdAt: t });
      xp.push({ id: uid('xp_'), ts: t, day, amount: REWARD.habit(hb.difficulty), stat: hb.stat, source: 'habit', refId: hb.id, key: `habit:${hb.id}:${day}`, createdAt: t });
    }
  });

  // Quit habits
  const quits = [
    { title: 'Doomscrolling', stat: 'mind', startOffset: 3, relapses: [9, 22, 31], why: 'I want my evenings back.' },
    { title: 'Energy drinks', stat: 'body', startOffset: 10, relapses: [16], why: 'Sleep and money.' },
  ];
  const quitRecs = [], relapses = [], urges = [];
  const TAGS = ['bored', 'tired', 'stressed', 'lonely', 'after school', 'avoiding work'];
  const PLACES = ['bed', 'desk', 'couch', 'bus'];
  const FEEL = ['restless', 'anxious', 'flat', 'wired'];
  for (const q of quits) {
    const sd = addDays(start, q.startOffset);
    const rec = { id: uid('q_'), title: q.title, stat: q.stat, why: q.why, startTs: ts(sd, 10), status: 'active', createdAt: ts(sd, 10) };
    quitRecs.push(rec);
    for (const r of q.relapses) relapses.push({ id: uid('r_'), quitId: rec.id, ts: ts(addDays(start, r), 22, 30), day: addDays(start, r), note: '', createdAt: ts(addDays(start, r), 22, 30) });
    for (const day of daysBetween(sd, addDays(end, -1))) {
      if (rng() < 0.3) {
        const hr = rng() < 0.6 ? 21 + Math.floor(rng() * 3) : 14 + Math.floor(rng() * 5);
        const rode = rng() < 0.78;
        const id = uid('u_');
        const t = ts(day, hr, Math.floor(rng() * 60));
        urges.push({ id, quitId: rec.id, ts: t, day, intensity: 3 + Math.floor(rng() * 7), rodeOut: rode, tags: [TAGS[Math.floor(rng() * TAGS.length)], ...(rng() < 0.3 ? [TAGS[Math.floor(rng() * TAGS.length)]] : [])], place: PLACES[Math.floor(rng() * PLACES.length)], feeling: FEEL[Math.floor(rng() * FEEL.length)], createdAt: t });
        if (rode) xp.push({ id: uid('xp_'), ts: t, day, amount: REWARD.urge(), stat: rec.stat, source: 'urge', refId: id, key: `urge:${id}`, createdAt: t });
      }
    }
  }

  // Tasks: some done in the past, some open, one boss in progress
  const tasks = [];
  const taskTitles = ['Physics worksheet', 'Email teacher about project', 'Fix bike brakes', 'Update CV', 'Plan birthday', 'Clean desk', 'Study for math quiz', 'Return library books', 'Set up Supabase project', 'Sketch app icon'];
  taskTitles.forEach((title, i) => {
    const created = addDays(start, Math.floor(rng() * days));
    const done = i < 7;
    const doneDay = done ? addDays(created, Math.min(Math.floor(rng() * 4), Math.max(0, days - 1))) : null;
    const dd = doneDay && doneDay >= end ? addDays(end, -1) : doneDay;
    const t = { id: uid('t_'), title, stat: ['craft', 'mind', 'body', 'social'][i % 4], priority: 1 + (i % 3), due: done ? null : addDays(end, i - 7), done, doneDay: dd, doneTs: dd ? ts(dd, 18) : null, createdDay: created, subtasks: [], boss: null, createdAt: ts(created, 12) };
    tasks.push(t);
    if (done) xp.push({ id: uid('xp_'), ts: t.doneTs, day: dd, amount: REWARD.task(t.priority), stat: t.stat, source: 'task', refId: t.id, key: `task:${t.id}`, createdAt: t.doneTs });
  });
  const bossSubs = ['Write outline', 'Draft intro', 'Research sources', 'Write body', 'Make figures', 'Proofread'];
  const boss = { id: uid('t_'), title: 'Science fair report', stat: 'craft', priority: 3, due: addDays(end, 6), done: false, createdDay: addDays(end, -6), subtasks: bossSubs.map((s, i) => ({ id: uid('s_'), title: s, done: i < 3, doneDay: i < 3 ? addDays(end, -3 + i) : null, doneTs: i < 3 ? ts(addDays(end, -3 + i), 19) : null })), boss: { maxHp: bossSubs.length }, createdAt: ts(addDays(end, -6), 12) };
  tasks.push(boss);
  boss.subtasks.filter((s) => s.done).forEach((s) => xp.push({ id: uid('xp_'), ts: s.doneTs, day: s.doneDay, amount: REWARD.subtask(), stat: 'craft', source: 'boss-hit', refId: boss.id, key: `sub:${boss.id}:${s.id}`, createdAt: s.doneTs }));

  // Focus sessions & journal
  const focus = [], journal = [];
  const LINES = ['Solid day, gym felt good.', 'Tired. Did the minimum, still counts.', 'Finally fixed that bug.', 'Skipped meditation, ok.', 'Great talk with Sam.', 'School was a lot today.', 'Read 40 pages!', 'Felt the urge at 11pm, rode it out.'];
  for (const day of daysBetween(addDays(start, 8), addDays(end, -1))) {
    const n = rng() < 0.55 ? 1 + Math.floor(rng() * 3) : 0;
    for (let k = 0; k < n; k++) {
      const id = uid('f_');
      const t = ts(day, 15 + k * 2);
      focus.push({ id, ts: t, day, minutes: 25, taskId: null, stat: 'craft', completed: true, createdAt: t });
      xp.push({ id: uid('xp_'), ts: t, day, amount: REWARD.focus(25), stat: 'craft', source: 'focus', refId: id, key: `focus:${id}`, createdAt: t });
    }
    if (rng() < 0.5) {
      journal.push({ id: day, day, text: LINES[Math.floor(rng() * LINES.length)], mood: 2 + Math.floor(rng() * 4), ts: ts(day, 22), createdAt: ts(day, 22) });
      xp.push({ id: uid('xp_'), ts: ts(day, 22), day, amount: REWARD.journal(), stat: 'spirit', source: 'journal', key: `journal:${day}`, createdAt: ts(day, 22) });
    }
  }

  // Past quests: assume ~70% completion, award XP
  const quests = [];
  for (const day of daysBetween(start, addDays(end, -1))) {
    const items = generateQuests(day, { habits: habits.map((x) => ({ id: x.id, title: x.title, stat: x.stat, strength: 0.3, dueToday: true })), unlocked: featuresAt(6), quitCount: 2, openTasks: 3, activeBoss: false, stats: store.setting('stats') });
    let all = true;
    for (const it of items) {
      it.claimed = rng() < 0.7;
      all &&= it.claimed;
      if (it.claimed) xp.push({ id: uid('xp_'), ts: ts(day, 20), day, amount: it.xp, source: 'quest', refId: it.id, key: `quest:${it.id}`, createdAt: ts(day, 20) });
    }
    if (all) xp.push({ id: uid('xp_'), ts: ts(day, 20, 5), day, amount: 30, source: 'quest-bonus', key: `questbonus:${day}`, createdAt: ts(day, 20, 5) });
    quests.push({ id: day, day, items, bonusClaimed: all, welcomeBack: null, createdAt: ts(day, 7) });
  }

  // Past chapters reviewed (all but the current week)
  const chapters = [];
  for (let ws = weekStart(addDays(start, 7)); ws < weekStart(end); ws = addDays(ws, 7)) {
    chapters.push({ id: ws, focusHabitIds: habits.slice(0, 2).map((x) => x.id), reviewedTs: ts(ws, 9), createdAt: ts(ws, 9) });
    xp.push({ id: uid('xp_'), ts: ts(ws, 9), day: ws, amount: REWARD.chapter(), source: 'chapter', key: `chapter:${ws}`, createdAt: ts(ws, 9) });
  }

  // a little loot
  const inv = LOOT.filter((l) => ['accent-solar', 'skin-holo', 'title-navigator', 'bg-comets'].includes(l.id)).map((l, i) => ({ id: l.id, ts: ts(addDays(end, -10 + i * 2), 18), createdAt: ts(addDays(end, -10 + i * 2), 18) }));

  await Promise.all([
    store.putMany('habits', habits), store.putMany('habitLogs', logs), store.putMany('quitHabits', quitRecs),
    store.putMany('relapses', relapses), store.putMany('urgeLogs', urges), store.putMany('tasks', tasks),
    store.putMany('focusSessions', focus), store.putMany('journal', journal), store.putMany('quests', quests),
    store.putMany('chapters', chapters), store.putMany('inventory', inv), store.putMany('xpEvents', xp),
  ]);
  store.setSetting('lastActiveDay', addDays(end, -1));
  actions.rollover();
  // mark all reached unlocks as seen so no cinematic storm on load
  const L = (await import('./selectors.js')).level().level;
  store.putMany('unlocks', [...featuresAt(L)].map((k) => ({ id: k, seenTs: now() })));
  store.setSetting('seenLevel', L);
  return { habits: habits.length, logs: logs.length, xp: xp.reduce((s, e) => s + e.amount, 0), level: L };
}

export async function wipe() {
  await store.resetAll();
  localStorage.removeItem('mc.timeOffset');
}

/** Shift the app clock by n days (positive = into the future). */
export function timeTravel(n) {
  setOffsetDays(getOffsetDays() + n);
  actions.rollover();
}

export function resetTime() {
  setOffsetDays(0);
}

export function addXp(amount = 500) {
  actions.grantXp({ amount, source: 'dev', label: `DEV +${amount}` });
}

export function setUnlockAll(on) {
  store.setSetting('devUnlockAll', !!on);
}

export const dev = {
  async seed(name = 'demo') {
    const r = await this._seed(name);
    await store.flush(); // writes must land before the caller reloads the page
    return r;
  },
  async _seed(name) {
    await wipe();
    if (name === 'demo') return simulateHistory(45);
    if (name === 'long') return simulateHistory(90);
    if (name === 'gap') {
      // history, then the user disappeared for 5 days (tests Welcome back)
      const r = await simulateHistory(40);
      store.setSetting('lastActiveDay', addDays(today(), -6));
      const q = store.get('quests', today());
      if (q) store.remove('quests', today());
      actions.rollover();
      return r;
    }
    return null;
  },
  simulateHistory, wipe, timeTravel, resetTime, addXp, setUnlockAll, getOffsetDays,
};
export default dev;
