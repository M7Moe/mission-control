// User intents → store writes + XP ledger + fx events. Screens call these; they never write XP directly.
import * as store from './store.js';
import * as sel from './selectors.js';
import { emit } from './events.js';
import { now, today } from './clock.js';
import { REWARD, levelFromXp } from './core/xp.js';
import { evaluateHabit } from './core/habits.js';
import { completedCleanDays } from './core/quit.js';
import { generateQuests, welcomeBackQuest, questProgress, QUEST_BONUS_XP } from './core/quests.js';
import { unlocksBetween } from './core/unlocks.js';
import { rollLoot } from './core/loot.js';
import { parseQuickAdd } from './core/parser.js';
import { diffDays, weekStart, dayKey } from './core/dates.js';
import { uid } from './core/rng.js';
import { seasonFor } from './core/chapters.js';
import { ACHIEVEMENTS, newlyEarned } from './core/achievements.js';

// ---------------- XP ----------------
/**
 * Grant XP. Idempotent when `key` is given. Never negative.
 * opts.el: DOM element the XP should fly from.
 */
export function grantXp({ amount, stat = null, source, refId = null, key = null, day = today(), el = null, label = null, ts = now() }) {
  if (!(amount > 0)) return null;
  if (key && store.all('xpEvents').some((e) => e.key === key && !isVoided(e.id))) return null;
  const before = sel.level().level;
  const ev = store.put('xpEvents', { id: uid('xp_'), ts, day, amount, stat, source, refId, key });
  emit('xp', { amount, stat, el, label });
  const after = levelFromXp(sel.xpTotal()).level;
  if (after > before) emit('levelup', { from: before, to: after, unlocks: unlocksBetween(before, after) });
  return ev;
}

function isVoided(id) {
  return store.all('xpEvents').some((e) => e.voids === id);
}

/** Undo for an accidental tap: append a voiding record (the ledger stays append-only). */
function voidByKey(key) {
  const ev = store.all('xpEvents').find((e) => e.key === key && !isVoided(e.id));
  if (ev) store.put('xpEvents', { id: uid('xv_'), ts: now(), day: today(), amount: 0, voids: ev.id, source: 'undo' });
}

function maybeLoot(source, el) {
  if (!sel.has('loot')) return;
  const item = rollLoot(Math.random, source, store.all('inventory').map((i) => i.id));
  if (item) {
    store.put('inventory', { id: item.id, ts: now() });
    emit('loot', { item, el });
  }
}

// ---------------- Habits ----------------
export function createHabit({ title, stat = 'mind', difficulty = 1, schedule = { type: 'daily' }, plan = {} }) {
  const order = Math.max(0, ...store.all('habits').map((h) => h.order || 0)) + 1;
  const h = store.put('habits', {
    id: uid('h_'), title: title.trim(), stat, difficulty, schedule, plan, startDay: today(), status: 'active', order,
  });
  afterAction();
  return h;
}

export function updateHabit(id, patch) {
  store.update('habits', id, patch);
}

export function archiveHabit(id) {
  store.update('habits', id, { status: 'archived' });
}
export function reviveHabit(id) {
  store.update('habits', id, { status: 'active', graduatedDay: null });
}
export function deleteHabit(id) {
  store.remove('habits', id);
  for (const l of store.where('habitLogs', (l) => l.habitId === id)) store.remove('habitLogs', l.id);
}

/** One tap. Toggles today's completion. */
export function toggleHabit(habitId, el = null, day = today()) {
  const h = store.get('habits', habitId);
  if (!h) return;
  const logId = `${habitId}:${day}`;
  const key = `habit:${habitId}:${day}`;
  if (store.get('habitLogs', logId)) {
    store.remove('habitLogs', logId);
    voidByKey(key);
    emit('habit-undo', { habitId });
    return false;
  }
  store.put('habitLogs', { id: logId, habitId, day, ts: now() });
  const ev = evaluateHabit(h, sel.doneDays(habitId), today());
  const label = `${sel.statById(h.stat).name} +${REWARD.habit(h.difficulty)}`;
  grantXp({ amount: REWARD.habit(h.difficulty), stat: h.stat, source: 'habit', refId: habitId, key, day, el, label });
  emit('habit-done', { habitId, el, evaluation: ev });
  if (ev.graduationReady && h.status === 'active') graduate(habitId);
  maybeLoot('habit', el);
  afterAction();
  return true;
}

export function graduate(habitId) {
  const h = store.get('habits', habitId);
  if (!h || h.status === 'graduated') return;
  store.update('habits', habitId, { status: 'graduated', graduatedDay: today() });
  grantXp({ amount: REWARD.graduation(), stat: h.stat, source: 'graduation', refId: habitId, key: `grad:${habitId}` });
  emit('graduate', { habit: h, evaluation: sel.habitEval(habitId) });
  maybeLoot('graduation');
}

// ---------------- Quit habits ----------------
export function createQuit({ title, stat = 'spirit', why = '' }) {
  const q = store.put('quitHabits', { id: uid('q_'), title: title.trim(), stat, why, startTs: now(), status: 'active' });
  afterAction();
  return q;
}
export function relapse(quitId, note = '') {
  store.put('relapses', { id: uid('r_'), quitId, ts: now(), day: today(), note });
  emit('relapse', { quitId });
}
export function logUrge({ quitId, rodeOut, intensity = 5, tags = [], place = '', feeling = '', el = null }) {
  const u = store.put('urgeLogs', { id: uid('u_'), quitId, ts: now(), day: today(), intensity, rodeOut, tags, place, feeling });
  const q = store.get('quitHabits', quitId);
  if (rodeOut) {
    grantXp({ amount: REWARD.urge(), stat: q?.stat || 'spirit', source: 'urge', refId: u.id, key: `urge:${u.id}`, el, label: 'Urge ridden out' });
    maybeLoot('urge', el);
  }
  afterAction();
  return u;
}
export function archiveQuit(id) {
  store.update('quitHabits', id, { status: 'archived' });
}

// ---------------- Tasks & bosses ----------------
export function createTask({ title, stat = 'craft', priority = 1, due = null, boss = false, subtasks = [] }) {
  const t = store.put('tasks', {
    id: uid('t_'), title: title.trim(), stat, priority, due, done: false, createdDay: today(),
    subtasks: subtasks.map((s) => ({ id: uid('s_'), title: s, done: false })),
    boss: boss ? { maxHp: Math.max(1, subtasks.length) } : null,
  });
  afterAction();
  return t;
}
export function updateTask(id, patch) {
  store.update('tasks', id, patch);
}
export function deleteTask(id) {
  store.remove('tasks', id);
}
export function toggleTask(id, el = null) {
  const t = store.get('tasks', id);
  if (!t) return;
  if (t.done) {
    store.update('tasks', id, { done: false, doneTs: null, doneDay: null });
    voidByKey(`task:${id}`);
    return;
  }
  store.update('tasks', id, { done: true, doneTs: now(), doneDay: today() });
  if (t.boss) return defeatBoss(id, el);
  grantXp({ amount: REWARD.task(t.priority), stat: t.stat, source: 'task', refId: id, key: `task:${id}`, el });
  maybeLoot('task', el);
  afterAction();
}
export function addSubtask(taskId, title) {
  store.update('tasks', taskId, (t) => {
    const subtasks = [...(t.subtasks || []), { id: uid('s_'), title: title.trim(), done: false }];
    return { subtasks, boss: t.boss ? { ...t.boss, maxHp: subtasks.length } : t.boss };
  });
}
export function removeSubtask(taskId, subId) {
  store.update('tasks', taskId, (t) => {
    const subtasks = t.subtasks.filter((s) => s.id !== subId);
    return { subtasks, boss: t.boss ? { ...t.boss, maxHp: Math.max(1, subtasks.length) } : t.boss };
  });
}
/** Toggle a subtask. On a boss, a completed subtask is a hit. */
export function toggleSubtask(taskId, subId, el = null) {
  const t = store.get('tasks', taskId);
  if (!t) return;
  const sub = t.subtasks.find((s) => s.id === subId);
  const nowDone = !sub.done;
  const subtasks = t.subtasks.map((s) => (s.id === subId ? { ...s, done: nowDone, doneTs: nowDone ? now() : null, doneDay: nowDone ? today() : null } : s));
  store.update('tasks', taskId, { subtasks });
  const key = `sub:${taskId}:${subId}`;
  if (!nowDone) return voidByKey(key);
  grantXp({ amount: REWARD.subtask(), stat: t.stat, source: t.boss ? 'boss-hit' : 'subtask', refId: taskId, key, el });
  if (t.boss) {
    emit('boss-hit', { taskId, el, hp: hpOf({ ...t, subtasks }) });
    if (subtasks.every((s) => s.done)) {
      store.update('tasks', taskId, { done: true, doneTs: now(), doneDay: today() });
      defeatBoss(taskId, el);
    }
  }
  afterAction();
}
export function hpOf(task) {
  const max = Math.max(1, task.subtasks?.length || task.boss?.maxHp || 1);
  const hits = (task.subtasks || []).filter((s) => s.done).length;
  return { hp: Math.max(0, max - hits), max };
}
export function makeBoss(taskId) {
  store.update('tasks', taskId, (t) => ({ boss: { maxHp: Math.max(1, t.subtasks?.length || 1) } }));
}
function defeatBoss(taskId, el) {
  const t = store.get('tasks', taskId);
  store.update('tasks', taskId, { boss: { ...t.boss, defeatedTs: now() } });
  grantXp({ amount: REWARD.boss(hpOf(t).max), stat: t.stat, source: 'boss', refId: taskId, key: `boss:${taskId}`, el, label: 'BOSS DEFEATED' });
  emit('boss-defeat', { task: t, el });
  maybeLoot('boss', el);
  afterAction();
}

// ---------------- Focus ----------------
export function completeFocus({ minutes, taskId = null, stat = null, el = null }) {
  const task = taskId ? store.get('tasks', taskId) : null;
  const s = stat || task?.stat || 'craft';
  const f = store.put('focusSessions', { id: uid('f_'), ts: now(), day: today(), minutes, taskId, stat: s, completed: true });
  grantXp({ amount: REWARD.focus(minutes), stat: s, source: 'focus', refId: f.id, key: `focus:${f.id}`, el, label: `Focus +${REWARD.focus(minutes)}` });
  maybeLoot('focus', el);
  afterAction();
  return f;
}

// ---------------- Journal ----------------
export function saveJournal(text, mood) {
  const day = today();
  store.put('journal', { id: day, day, text, mood, ts: now() });
  if (text?.trim()) grantXp({ amount: REWARD.journal(), stat: 'spirit', source: 'journal', key: `journal:${day}` });
  afterAction();
}

// ---------------- Quick add ----------------
export function quickAdd(text) {
  const p = parseQuickAdd(text, { today: today(), stats: sel.stats() });
  if (!p.title) return null;
  if (p.kind === 'quit') {
    if (!sel.has('quit')) return { blocked: 'quit', parsed: p };
    return { kind: 'quit', rec: createQuit({ title: p.title, stat: p.stat || 'spirit' }) };
  }
  if (p.kind === 'habit') {
    return { kind: 'habit', rec: createHabit({ title: p.title, stat: p.stat || 'mind', schedule: p.schedule }), needsPlan: true };
  }
  const boss = p.boss && sel.has('bosses');
  return { kind: 'task', rec: createTask({ title: p.title, stat: p.stat || 'craft', priority: p.priority || 1, due: p.due, boss }) };
}

// ---------------- Quests ----------------
export function ensureQuests(day = today()) {
  if (store.get('quests', day)) return;
  const ctx = {
    habits: sel.habits('active').map((h) => ({ id: h.id, title: h.title, stat: h.stat, strength: sel.habitEval(h.id).strength, dueToday: sel.habitEval(h.id).dueToday })),
    unlocked: sel.unlocked(),
    quitCount: sel.quitHabits().length,
    openTasks: sel.openTasks().length,
    activeBoss: sel.openTasks().some((t) => t.boss),
    stats: sel.stats(),
  };
  store.put('quests', { id: day, day, items: generateQuests(day, ctx), bonusClaimed: false, welcomeBack: null });
}

/** Auto-claim any quest that just completed. Runs after every action. */
export function checkQuests() {
  const day = today();
  const q = store.get('quests', day);
  if (!q) return;
  const s = sel.dayStats(day);
  let changed = false;
  const claim = (item) => {
    const p = questProgress(item, s);
    if (p.done && !item.claimed) {
      item.claimed = true;
      changed = true;
      grantXp({ amount: item.xp, source: 'quest', refId: item.id, key: `quest:${item.id}`, label: `Quest: ${item.label}` });
      emit('quest-done', { quest: item });
      maybeLoot('quest');
    }
  };
  const items = q.items.map((i) => ({ ...i }));
  items.forEach(claim);
  let welcomeBack = q.welcomeBack ? { ...q.welcomeBack } : null;
  if (welcomeBack) claim(welcomeBack);
  let bonusClaimed = q.bonusClaimed;
  if (!bonusClaimed && items.length && items.every((i) => i.claimed)) {
    bonusClaimed = true;
    changed = true;
    grantXp({ amount: QUEST_BONUS_XP, source: 'quest-bonus', key: `questbonus:${day}`, label: 'All quests cleared!' });
    emit('quest-bonus', {});
  }
  if (changed) store.put('quests', { ...q, items, welcomeBack, bonusClaimed });
}

let inAfter = false;
function afterAction() {
  if (inAfter) return;
  inAfter = true;
  try {
    checkQuests();
    checkAchievements();
  } finally {
    inAfter = false;
  }
}

// ---------------- Achievements ----------------
export function achievementSnapshot() {
  const all = [...sel.habits('active'), ...sel.habits('graduated'), ...sel.habits('archived')];
  const evs = all.map((h) => sel.habitEval(h.id)).filter(Boolean);
  const quits = store.all('quitHabits');
  const statXp = sel.statXp();
  return {
    habitChecks: store.all('habitLogs').length,
    bestStreak: Math.max(0, ...evs.map((e) => (e.unit === 'day' ? e.best : 0))),
    shieldsUsed: evs.reduce((s, e) => s + e.shieldsUsed, 0),
    comebacks: store.all('quests').filter((q) => q.welcomeBack?.claimed).length,
    graduated: sel.habits('graduated').length,
    bossesDefeated: store.all('tasks').filter((t) => t.boss?.defeatedTs).length,
    urgesRidden: store.all('urgeLogs').filter((u) => u.rodeOut).length,
    bestCleanDays: Math.max(0, ...quits.map((q) => Math.floor((sel.quitEval(q.id)?.best || 0) / 864e5))),
    focusMinutes: store.all('focusSessions').reduce((s, f) => s + (f.completed ? f.minutes : 0), 0),
    chaptersReviewed: store.all('chapters').filter((c) => c.reviewedTs).length,
    level: sel.level().level,
    minStatXp: Math.min(...Object.values(statXp)),
  };
}

export function checkAchievements({ quiet = false } = {}) {
  if (!sel.has('achievements')) return [];
  const fresh = newlyEarned(achievementSnapshot(), store.all('achievements').map((a) => a.id));
  if (!fresh.length) return [];
  store.putMany('achievements', fresh.map((id) => ({ id, ts: now(), day: today() })));
  // never spam: a retroactive batch (e.g. right after the module unlocks) shows one summary toast
  if (!quiet) {
    if (fresh.length <= 2) fresh.forEach((id) => emit('achievement', { achievement: ACHIEVEMENTS.find((a) => a.id === id) }));
    else emit('achievement', { batch: fresh.length });
  }
  return fresh;
}

// ---------------- Day rollover (boot, focus, midnight) ----------------
export function rollover() {
  const day = today();
  if (!store.setting('firstDay')) store.setSetting('firstDay', day);
  const last = store.setting('lastActiveDay');

  // small daily XP for each completed clean day on quit habits (idempotent)
  for (const q of sel.quitHabits()) {
    for (const d of completedCleanDays(q, store.all('relapses'), day).slice(-30)) {
      grantXp({ amount: REWARD.cleanDay(), stat: q.stat || 'spirit', source: 'clean-day', refId: q.id, key: `clean:${q.id}:${d}`, day: d });
    }
  }

  ensureQuests(day);

  // Welcome back: a gap of 2+ days since the last open
  if (last && last < day) {
    const gap = diffDays(last, day) - 1;
    if (gap >= 2) {
      const q = store.get('quests', day);
      if (q && !q.welcomeBack) {
        store.put('quests', { ...q, welcomeBack: welcomeBackQuest(day, gap) });
        emit('welcome-back', { gap });
      }
    }
  }
  store.setSetting('lastActiveDay', day);

  // Season record (fresh start each month)
  const s = seasonFor(day);
  if (!store.get('seasons', s.id)) store.put('seasons', { id: s.id, name: s.name, accent: s.accent, startDay: day });

  checkQuests();
  checkAchievements();
}

/** Has this week's Chapter review been done? The review is due from the 2nd week onward. */
export function chapterDue() {
  const day = today();
  const first = store.setting('firstDay');
  const ws = weekStart(day);
  if (!first || weekStart(first) === ws) return false;
  return !store.get('chapters', ws)?.reviewedTs;
}

export function completeChapter(focusHabitIds = []) {
  const ws = weekStart(today());
  store.put('chapters', { id: ws, focusHabitIds, reviewedTs: now() });
  grantXp({ amount: REWARD.chapter(), source: 'chapter', key: `chapter:${ws}`, label: 'New Chapter begins' });
}

export function markUnlockSeen(key) {
  store.put('unlocks', { id: key, seenTs: now() });
}

export { dayKey };
