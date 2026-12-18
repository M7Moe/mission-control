// THE data interface. UI and actions only ever talk to this module.
// In-memory cache (sync reads) + write-through persistence via the adapter in db.js.

import * as db from './db.js';
import { COLLECTIONS } from './db.js';
import { DEFAULT_STATS } from './core/xp.js';

const cache = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()]));
const subs = new Set();
let pending = false;
export let version = 0;

export const SETTING_DEFAULTS = {
  sound: true,
  reduceMotion: false,
  stats: DEFAULT_STATS,
  theme: 'nebula',
  firstDay: null,
  lastActiveDay: null,
  lastBackupTs: null,
  backupNudgeDismissedTs: null,
  devMode: false,
  devUnlockAll: false,
  focus: { work: 25, short: 5, long: 15, rounds: 4 },
  equipped: { accent: null, skin: null, bg: null, title: null, sound: null },
  seenLevel: 1,
  callsign: 'Pilot',
};

export async function init() {
  const data = await db.loadAll();
  for (const c of COLLECTIONS) for (const r of data[c] || []) cache[c].set(r.id, r);
  try { await navigator.storage?.persist?.(); } catch {}
}

function notify() {
  version++;
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    for (const fn of subs) {
      try { fn(); } catch (e) { console.error(e); }
    }
  });
}

export function subscribe(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export const all = (coll) => [...cache[coll].values()];
export const get = (coll, id) => cache[coll].get(id) || null;
export const where = (coll, pred) => all(coll).filter(pred);

// Track in-flight writes so callers (dev tools, import) can wait before reloading.
const inflight = new Set();
function track(p) {
  inflight.add(p);
  p.finally(() => inflight.delete(p));
  return p;
}
/** Resolves when every write issued so far has been committed to IndexedDB. */
export async function flush() {
  while (inflight.size) await Promise.allSettled([...inflight]);
}

export function put(coll, rec) {
  if (!rec.id) throw new Error('record needs id');
  if (!rec.createdAt) rec.createdAt = Date.now();
  cache[coll].set(rec.id, rec);
  notify();
  track(db.put(coll, rec).catch((e) => console.error('persist failed', coll, e)));
  return rec;
}

export function putMany(coll, recs) {
  for (const rec of recs) {
    if (!rec.createdAt) rec.createdAt = Date.now();
    cache[coll].set(rec.id, rec);
  }
  notify();
  return track(db.putMany(coll, recs).catch((e) => console.error('persist failed', coll, e)));
}

export function update(coll, id, patch) {
  const cur = get(coll, id);
  if (!cur) return null;
  return put(coll, { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) });
}

export function remove(coll, id) {
  cache[coll].delete(id);
  notify();
  track(db.remove(coll, id).catch((e) => console.error('remove failed', coll, e)));
}

export function setting(key) {
  const r = cache.settings.get(key);
  return r ? r.value : structuredClone(SETTING_DEFAULTS[key] ?? null);
}

export function setSetting(key, value) {
  put('settings', { id: key, value });
}

export function exportJSON() {
  const data = Object.fromEntries(COLLECTIONS.map((c) => [c, all(c)]));
  return { app: 'mission-control', format: 1, exportedAt: new Date().toISOString(), data };
}

export async function importJSON(obj) {
  if (!obj || obj.app !== 'mission-control' || !obj.data) throw new Error('Not a Mission Control backup file');
  await db.clear();
  for (const c of COLLECTIONS) {
    cache[c].clear();
    const recs = obj.data[c] || [];
    for (const r of recs) cache[c].set(r.id, r);
    if (recs.length) await db.putMany(c, recs);
  }
  notify();
}

export async function resetAll() {
  await db.clear();
  for (const c of COLLECTIONS) cache[c].clear();
  notify();
}
