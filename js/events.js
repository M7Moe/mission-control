// Tiny pub/sub for UI effects: 'xp', 'levelup', 'unlock', 'loot', 'boss-defeat', 'graduate', 'toast', 'quest-done'.
const subs = new Map();
export function on(type, fn) {
  if (!subs.has(type)) subs.set(type, new Set());
  subs.get(type).add(fn);
  return () => subs.get(type).delete(fn);
}
export function emit(type, payload) {
  for (const fn of subs.get(type) || []) {
    try { fn(payload); } catch (e) { console.error(e); }
  }
}
