// IndexedDB adapter. store.js talks only to this interface:
//   loadAll() → {collection: [records]} · put(coll, rec) · remove(coll, id) · clear()
// A Supabase adapter later only needs to implement the same four functions.

export const COLLECTIONS = [
  'habits', 'habitLogs', 'quitHabits', 'relapses', 'urgeLogs', 'tasks', 'quests', 'focusSessions',
  'xpEvents', 'unlocks', 'inventory', 'chapters', 'seasons', 'journal', 'goals', 'achievements', 'settings',
];

const DB_NAME = 'mission-control';
const DB_VERSION = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const c of COLLECTIONS) if (!db.objectStoreNames.contains(c)) db.createObjectStore(c, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

const done = (tx) => new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });

export async function loadAll() {
  const db = await open();
  const tx = db.transaction(COLLECTIONS, 'readonly');
  const out = {};
  await Promise.all(
    COLLECTIONS.map(
      (c) => new Promise((res, rej) => {
        const r = tx.objectStore(c).getAll();
        r.onsuccess = () => res((out[c] = r.result));
        r.onerror = () => rej(r.error);
      }),
    ),
  );
  return out;
}

export async function putMany(coll, recs) {
  const db = await open();
  const tx = db.transaction(coll, 'readwrite');
  const os = tx.objectStore(coll);
  for (const r of recs) os.put(r);
  return done(tx);
}

export async function put(coll, rec) {
  return putMany(coll, [rec]);
}

export async function remove(coll, id) {
  const db = await open();
  const tx = db.transaction(coll, 'readwrite');
  tx.objectStore(coll).delete(id);
  return done(tx);
}

export async function clear() {
  const db = await open();
  const tx = db.transaction(COLLECTIONS, 'readwrite');
  for (const c of COLLECTIONS) tx.objectStore(c).clear();
  return done(tx);
}
