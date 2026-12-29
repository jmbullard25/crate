// IndexedDB storage: one store for items, one for artwork blobs.
// Everything stays on this device, unless it's connected to a Crate server (see sync.js).

const DB_NAME = 'crate';
let dbPromise;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('items', { keyPath: 'id' });
      db.createObjectStore('artwork');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const result = fn(t.objectStore(store));
    t.oncomplete = () => resolve(result instanceof IDBRequest ? result.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const db = {
  allItems: () => tx('items', 'readonly', (s) => s.getAll()),
  putItems: (items) => tx('items', 'readwrite', (s) => { for (const i of items) s.put(i); }),
  deleteItems: (ids) => tx('items', 'readwrite', (s) => { for (const id of ids) s.delete(id); }),
  getArtwork: (id) => tx('artwork', 'readonly', (s) => s.get(id)),
  putArtwork: (id, blob) => tx('artwork', 'readwrite', (s) => s.put(blob, id)),
  deleteArtwork: (id) => tx('artwork', 'readwrite', (s) => s.delete(id)),
  allArtworkKeys: () => tx('artwork', 'readonly', (s) => s.getAllKeys()),
};

/** Asks the browser not to evict our data under storage pressure. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not supported — fine */ }
}
