// Everything is stored on the phone (IndexedDB): settings, saved routes, history, terrain tiles, photos.
let dbp;
const db = () =>
  dbp ||
  (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('window', 1);
    r.onupgradeneeded = () => {
      for (const s of ['kv', 'dem', 'img']) r.result.createObjectStore(s);
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
const run = async (store, mode, fn) => {
  const d = await db();
  // a write counts when its transaction is through: a full phone shows up there (the write is taken back), not on the request
  return new Promise((res, rej) => {
    const tx = d.transaction(store, mode),
      q = fn(tx.objectStore(store));
    let out;
    q.onsuccess = () => {
      out = q.result;
      if (mode === 'readonly') res(out);
    };
    q.onerror = () => rej(q.error);
    tx.oncomplete = () => res(out);
    tx.onabort = () => rej(tx.error || q.error || new Error('storage'));
  });
};
export const store = {
  get: (s, k) => run(s, 'readonly', o => o.get(k)).catch(() => undefined),
  put: (s, k, v) => run(s, 'readwrite', o => o.put(v, k)).catch(() => {}), // best effort (tiles, photos, settings)
  must: (s, k, v) => run(s, 'readwrite', o => o.put(v, k)), // fails loudly: a new trip that could not be stored must not be shown as saved
  del: (s, k) => run(s, 'readwrite', o => o.delete(k)).catch(() => {}),
};
