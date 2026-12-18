// Local-calendar date helpers. Day keys are 'YYYY-MM-DD' in the user's local time.
// Day arithmetic goes through UTC epoch-days of the local calendar date, so DST never shifts a day.

const pad = (n) => String(n).padStart(2, '0');

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
}

/** Integer day number (days since 1970-01-01) for a day key. */
export function dayNum(key) {
  const { y, m, d } = parseDay(key);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}

export function fromDayNum(n) {
  const dt = new Date(n * 864e5);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDays(key, n) {
  return fromDayNum(dayNum(key) + n);
}

export function diffDays(a, b) {
  return dayNum(b) - dayNum(a);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(key) {
  return (((dayNum(key) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

/** Monday of the week containing key (weeks start Monday = "Chapter"). */
export function weekStart(key) {
  const wd = weekday(key);
  return addDays(key, -((wd + 6) % 7));
}

export function monthKey(key) {
  return key.slice(0, 7);
}

export function monthStart(key) {
  return `${key.slice(0, 7)}-01`;
}

export function daysBetween(fromKey, toKey) {
  const out = [];
  for (let n = dayNum(fromKey), end = dayNum(toKey); n <= end; n++) out.push(fromDayNum(n));
  return out;
}

export function startOfDayTs(key) {
  const { y, m, d } = parseDay(key);
  return new Date(y, m - 1, d).getTime();
}

const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const WEEKDAY_SHORT = WD;
export const WEEKDAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LABEL = MONTHS;

export function prettyDay(key, todayKey) {
  if (todayKey) {
    const d = diffDays(todayKey, key);
    if (d === 0) return 'Today';
    if (d === 1) return 'Tomorrow';
    if (d === -1) return 'Yesterday';
  }
  const { m, d } = parseDay(key);
  return `${WEEKDAY_LABEL[weekday(key)]} ${d} ${MONTHS[m - 1]}`;
}

/** Duration in ms → {d,h,m,s} */
export function splitDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
