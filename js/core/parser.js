// Quick-add natural text parser.
//   "read 20 min daily #mind"               → habit, daily, stat mind
//   "quit: doomscroll"                       → quit-habit
//   "task: finish physics hw tmrw !high"     → task, due tomorrow, priority 3
//   "boss: ship portfolio site fri"          → boss task
//   "gym 3x/week #body", "stretch every mon wed fri"

import { addDays, weekday } from './dates.js';

const STAT_ALIASES = {
  mind: ['mind', 'brain', 'study', 'learn', 'read'],
  body: ['body', 'health', 'fit', 'fitness', 'gym', 'sport'],
  craft: ['craft', 'work', 'code', 'build', 'dev', 'school'],
  spirit: ['spirit', 'soul', 'calm', 'mental', 'faith'],
  social: ['social', 'people', 'friends', 'family'],
};

const WD_NAMES = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};

export function resolveStat(tag, stats) {
  const t = tag.toLowerCase();
  for (const s of stats) if (s.id === t || s.name.toLowerCase() === t) return s.id;
  for (const [id, al] of Object.entries(STAT_ALIASES)) if (al.includes(t) && stats.some((s) => s.id === id)) return id;
  return null;
}

/**
 * @param {string} input
 * @param {{today:string, stats:{id,name}[]}} ctx
 */
export function parseQuickAdd(input, ctx) {
  const today = ctx.today;
  const stats = ctx.stats || [];
  let text = ` ${input.trim()} `;
  const out = { kind: null, title: '', stat: null, priority: null, due: null, schedule: null, boss: false, tags: [] };

  // explicit prefix
  const pre = text.match(/^\s*(quit|task|todo|habit|boss)\s*:\s*/i);
  if (pre) {
    const p = pre[1].toLowerCase();
    out.kind = p === 'quit' ? 'quit' : p === 'habit' ? 'habit' : 'task';
    if (p === 'boss') out.boss = true;
    text = ' ' + text.slice(pre[0].length);
  }

  // #tags → stat
  text = text.replace(/\s#([\p{L}\p{N}_-]+)/gu, (_, tag) => {
    const s = resolveStat(tag, stats);
    if (s && !out.stat) out.stat = s;
    else out.tags.push(tag.toLowerCase());
    return ' ';
  });

  // priority
  text = text.replace(/\s!(high|hi|h|3|urgent|med|medium|m|2|low|lo|l|1|!+)?(?=\s)/i, (_, p = '') => {
    const v = p.toLowerCase();
    out.priority = /^(high|hi|h|3|urgent|!+)$/.test(v) || v === '' ? 3 : /^(med|medium|m|2)$/.test(v) ? 2 : 1;
    return ' ';
  });

  // schedules (habit signals)
  const sched = [
    [/\s(daily|every\s?day|each day)(?=\s)/i, () => ({ type: 'daily' })],
    [/\s(on\s)?weekdays(?=\s)/i, () => ({ type: 'days', days: [1, 2, 3, 4, 5] })],
    [/\s(on\s)?weekends(?=\s)/i, () => ({ type: 'days', days: [0, 6] })],
    [/\s(\d)\s?(?:x|times)\s?(?:a|per|\/)?\s?(?:week|wk|w)(?=\s)/i, (m) => ({ type: 'weekly', times: Math.min(7, +m[1]) })],
    [/\s(\d)\s?\/\s?(?:week|wk|w)(?=\s)/i, (m) => ({ type: 'weekly', times: Math.min(7, +m[1]) })],
  ];
  for (const [re, fn] of sched) {
    const m = text.match(re);
    if (m) {
      out.schedule = fn(m);
      text = text.replace(re, ' ');
      break;
    }
  }
  // "every mon wed fri" / "every monday and thursday"
  const every = text.match(/\severy((?:\s*(?:,|and|&)?\s*(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|sday|nesday|urday|rsday)?)+)(?=\s)/i);
  if (every) {
    const days = [...every[1].matchAll(/(sun|mon|tue|wed|thu|fri|sat)/gi)].map((m) => WD_NAMES[m[1].toLowerCase()]);
    out.schedule = { type: 'days', days: [...new Set(days)].sort() };
    text = text.replace(every[0], ' ');
  }

  if (!out.kind) out.kind = out.schedule ? 'habit' : 'task';
  if (out.kind === 'habit' && !out.schedule) out.schedule = { type: 'daily' };

  // due dates (tasks)
  if (out.kind === 'task') {
    const dueRules = [
      [/\s(today|tonight|tdy)(?=\s)/i, () => today],
      [/\s(tmrw|tmr|tomorrow|tomo)(?=\s)/i, () => addDays(today, 1)],
      [/\snext week(?=\s)/i, () => addDays(today, 7)],
      [/\sin (\d+) ?(days?|d)(?=\s)/i, (m) => addDays(today, +m[1])],
      [/\sin (\d+) ?(weeks?|w)(?=\s)/i, (m) => addDays(today, 7 * +m[1])],
      [/\s(\d{4}-\d{2}-\d{2})(?=\s)/, (m) => m[1]],
      [
        /\s(?:on |by |due )?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|sday|nesday|urday|rsday)?(?=\s)/i,
        (m) => {
          const target = WD_NAMES[m[1].toLowerCase()];
          let delta = (target - weekday(today) + 7) % 7;
          if (delta === 0) delta = 7;
          return addDays(today, delta);
        },
      ],
    ];
    for (const [re, fn] of dueRules) {
      const m = text.match(re);
      if (m) {
        out.due = fn(m);
        text = text.replace(re, ' ');
        break;
      }
    }
    // dangling "by"/"due" left behind
    text = text.replace(/\s(by|due)\s*$/i, ' ');
  }

  out.title = text.replace(/\s+/g, ' ').trim();
  if (out.title) out.title = out.title[0].toUpperCase() + out.title.slice(1);
  return out;
}
