// IndexedDB storage: one store for items, one for artwork blobs.
// Everything stays on this device, unless it's connected to a Crate server (see sync.js).

const DB_NAME = 'crate';
let dbPromise, thumbsPromise, picturesPromise;

function open() {
  return dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('items', { keyPath: 'id' });
      db.createObjectStore('artwork');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Small copies of the covers, which can be made again at any time. In their own database, so that
// adding them didn't need an upgrade of the collection's one.
function openThumbs() {
  return thumbsPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('crate-thumbs-320', 1); // named after their size: another size starts afresh
    req.onupgradeneeded = () => {
      req.result.createObjectStore('thumbs');
      indexedDB.deleteDatabase('crate-thumbs'); // the 480px ones of crate-v20 to v24
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Your own pictures of inserts and gatefolds, by the ids in the items' `extras`. A picture never changes: another one has another id.
function openPictures() {
  return picturesPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('crate-pictures', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('pictures');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode, fn) {
  return ({ thumbs: openThumbs, pictures: openPictures }[store] ?? open)().then((db) => new Promise((resolve, reject) => {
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
  getThumb: (id) => tx('thumbs', 'readonly', (s) => s.get(id)),
  putThumb: (id, blob) => tx('thumbs', 'readwrite', (s) => s.put(blob, id)),
  deleteThumb: (id) => tx('thumbs', 'readwrite', (s) => s.delete(id)),
  allThumbs: async () => {
    const [ids, blobs] = await Promise.all([db.allThumbKeys(), tx('thumbs', 'readonly', (s) => s.getAll())]);
    return ids.length === blobs.length ? ids.map((id, n) => [id, blobs[n]]) : [];
  },
  getPicture: (id) => tx('pictures', 'readonly', (s) => s.get(id)),
  putPicture: (id, blob) => tx('pictures', 'readwrite', (s) => s.put(blob, id)),
  deletePictures: (ids) => tx('pictures', 'readwrite', (s) => { for (const id of ids) s.delete(id); }),
  allPictureKeys: () => tx('pictures', 'readonly', (s) => s.getAllKeys()),
  allThumbKeys: () => tx('thumbs', 'readonly', (s) => s.getAllKeys()),
};

/** Asks the browser not to evict our data under storage pressure. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* not supported — fine */ }
}
