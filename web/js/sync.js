// Optional sync with a Crate server (see server/). It switches itself on only when that server is what served this
// page; on any other host Crate keeps everything on the device.
//
// Local first: the collection in IndexedDB stays complete and editable offline. For every item we remember a "base",
// the server's version when we last heard from it. Whatever differs from the base is a local change still to send, so
// nothing needs queueing and an interrupted sync simply carries on next time.
import { ownPictures } from './extras.js';
import { normalize } from './model.js';
import { store } from './store.js';

const FIELDS = Object.keys(normalize({})).filter((k) => k !== 'id' && k !== 'hasArtwork');
const UUID = /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/;
const BATCH = 500;

// Kept in its own database so that adding sync didn't need an upgrade of the collection's one.
let dbPromise;
const openDB = () => (dbPromise ??= new Promise((resolve, reject) => {
  const req = indexedDB.open('crate-sync', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('bases', { keyPath: 'id' }); // {id, data, artwork}
    req.result.createObjectStore('meta');
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
}));
const tx = (name, mode, fn) => openDB().then((db) => new Promise((resolve, reject) => {
  const t = db.transaction(name, mode);
  const req = fn(t.objectStore(name));
  t.oncomplete = () => resolve(req?.result);
  t.onerror = t.onabort = () => reject(t.error);
}));
const saveMeta = (key, value) => tx('meta', 'readwrite', (s) => { s.put(value, key); });

let account = null;       // {credentials, library, since}
let bases = new Map();    // id -> {id, data, artwork}
let deletes = new Set();  // removed here, not yet confirmed by the server
let covers = new Map();   // id -> token: cover chosen or removed here, not yet sent
let pictures = new Set(); // ids of pictures the server has
let running = null, again = false, timer = null, lastSync = null;
const listeners = new Set();

export const sync = {
  /** 'off' no server · 'available' not signed in · 'syncing' · 'ok' · 'offline' · 'password' · 'error' */
  status: 'off',
  subscribe(fn) { listeners.add(fn); },
  get lastSync() { return lastSync; },

  /** Asks the server something else, such as a Discogs lookup. Throws with `status` when it says no. */
  request: (path, options) => api(path, options),
  get connected() { return !!account; },

  /** Items with changes the server doesn't have yet. */
  pending() {
    if (!account) return 0;
    const ids = new Set([...deletes, ...covers.keys()]);
    for (const i of store.items) if (UUID.test(i.id) && localChanges(i)) ids.add(i.id);
    return ids.size;
  },

  /** Call once the collection has loaded. */
  async start() {
    account = await tx('meta', 'readonly', (s) => s.get('account')) ?? null;
    if (account) {
      const saved = await tx('bases', 'readonly', (s) => s.getAll());
      // A field added by an update: what the server has for it was ignored until now, so ask for everything again,
      // and don't mistake its absence in the base for a change made here.
      if (saved.some((b) => FIELDS.some((f) => !(f in b.data)))) account.since = 0;
      bases = new Map(saved.map((b) => [b.id, { ...b, data: pick(normalize({ ...b.data, id: b.id })) }]));
      deletes = await tx('meta', 'readonly', (s) => s.get('deletes')) ?? deletes;
      covers = await tx('meta', 'readonly', (s) => s.get('covers')) ?? covers;
      pictures = await tx('meta', 'readonly', (s) => s.get('pictures')) ?? pictures;
      setStatus('syncing');
    } else if (await serverHere()) setStatus('available');
    else return;

    store.journal = { added, removed, coverChanged };
    store.subscribe((d) => { if (!d.undo && !d.remote) soon(); });
    addEventListener('online', () => this.now());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.now(); });
    setInterval(() => { if (!document.hidden) this.now(); }, 30_000);
    await this.now();
  },

  async connect(password) {
    const credentials = `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`crate:${password}`)))}`;
    const res = await fetch('api/changes?since=999999999999999', { headers: { Authorization: credentials } });
    if (res.status === 401) throw new Error('That password isn’t right.');
    if (!res.ok) throw new Error('The server had a problem. Check its log.');
    account = { library: null, since: 0, ...account, credentials };
    await saveMeta('account', account);
    setStatus('syncing');
    await this.now();
  },

  /** Stops syncing on this device. The collection stays both here and on the server. */
  async disconnect() {
    account = null;
    await running?.catch(() => {});
    await forget();
    await tx('meta', 'readwrite', (s) => { s.clear(); });
    setStatus('available');
  },

  /** Syncs now; if a sync is already running, another follows it. */
  now() {
    if (!account) return Promise.resolve();
    if (running) { again = true; return running; }
    clearTimeout(timer);
    running = (async () => {
      try {
        do { again = false; await run(); } while (again && account);
        lastSync = new Date();
        if (account) setStatus('ok');
      } catch (e) {
        if (!account) return; // disconnected meanwhile
        if (!e.status) console.warn('Crate sync:', e);
        setStatus(e.status === 401 ? 'password' : e.status ? 'error' : 'offline');
      } finally { running = null; }
    })();
    return running;
  },
};

function setStatus(status) {
  if (sync.status === status) return;
  sync.status = status;
  for (const fn of listeners) fn(status);
}

function soon() {
  if (!account) return;
  if (running) { again = true; return; }
  clearTimeout(timer);
  timer = setTimeout(() => sync.now(), 1200);
}

async function serverHere() {
  if (!location.protocol.startsWith('http')) return false;
  try {
    const res = await fetch('api/info');
    return res.ok && (await res.json()).app === 'crate-server';
  } catch { return false; }
}

async function api(path, options = {}) {
  if (!account) throw new Error('disconnected');
  const res = await fetch(`api/${path}`, { ...options, headers: { Authorization: account.credentials } });
  if (!res.ok) throw Object.assign(new Error(`${path}: ${res.status}`), { status: res.status, reason: (await res.json().catch(() => null))?.error });
  return res;
}
const send = async (items) => (await api('changes', { method: 'POST', body: JSON.stringify({ items }) })).json();

// ---------- What changed here ----------

function added(ids) {
  if (!account) return;
  let changed = false;
  for (const id of ids) changed = deletes.delete(id) || changed;
  if (changed) saveMeta('deletes', deletes);
}

function removed(ids) {
  if (!account) return;
  for (const id of ids) { deletes.add(id); covers.delete(id); }
  saveMeta('deletes', deletes);
}

function coverChanged(id) {
  if (!account) return;
  covers.set(id, Math.random());
  saveMeta('covers', covers);
}

const pick = (item) => Object.fromEntries(FIELDS.map((f) => [f, item[f]]));

/** Fields that differ from the base, or null. */
function localChanges(item) {
  const base = bases.get(item.id)?.data;
  const set = {};
  for (const f of FIELDS) if (!base || base[f] !== item[f]) set[f] = item[f];
  return Object.keys(set).length ? set : null;
}

// ---------- Sync ----------

async function run() {
  await pull();
  await push();
  await sendCovers();
  await sendPictures();
  await fetchCovers();
  await fetchPictures();
}

async function forget() {
  bases.clear(); deletes.clear(); covers.clear(); pictures.clear();
  await tx('bases', 'readwrite', (s) => { s.clear(); });
  await saveMeta('deletes', deletes);
  await saveMeta('covers', covers);
  await saveMeta('pictures', pictures);
}

async function pull() {
  let page = await (await api(`changes?since=${account.since}`)).json();
  if (page.library !== account.library || page.rev < account.since) {
    // First sync, or the server's database was replaced: combine both sides instead of trusting old bases.
    await forget();
    account.since = 0;
    const incoming = [];
    for (let since = 0; ;) {
      page = await (await api(`changes?since=${since}`)).json();
      incoming.push(...page.items);
      if (!page.more) break;
      since = page.items.at(-1).rev;
    }
    await adoptTwins(incoming);
    await receive(incoming);
    account.library = page.library;
  } else {
    while (page.more) {
      await receive(page.items);
      account.since = page.items.at(-1).rev;
      page = await (await api(`changes?since=${account.since}`)).json();
    }
    if (page.rev === account.since) return;
    await receive(page.items);
  }
  account.since = page.rev;
  await saveMeta('account', account);
}

/** Takes in the server's version of some items. `sent` holds what we sent for them, when this is the reply to a push. */
async function receive(incoming, sent = new Map()) {
  const put = [], remove = [], newBases = [], goneBases = [], newCovers = [];
  for (const theirs of incoming) {
    const { id } = theirs;
    const mine = store.get(id);
    const base = bases.get(id);
    if (theirs.deleted) {
      // An item changed here since then is kept: with its base gone, it will be sent as new.
      if (mine && base && !localChanges(mine) && !covers.has(id)) remove.push(id);
      if (base) goneBases.push(id);
      continue;
    }
    const data = pick(normalize({ ...theirs.data, id }));
    newBases.push({ id, data, artwork: theirs.artwork });
    if (deletes.has(id)) continue; // removed here; the server hears about it next
    if (!mine) {
      put.push(normalize({ ...data, id, hasArtwork: !!theirs.artwork }));
      newCovers.push(id); // one may be left from before it was deleted here
      continue;
    }
    // Fields changed here win; everything else follows the server.
    const known = sent.get(id) ?? base?.data;
    const next = { ...mine };
    for (const f of FIELDS) if (!known || mine[f] === known[f]) next[f] = data[f];
    const coverIsNews = theirs.artwork !== (base?.artwork ?? null) && !covers.has(id);
    if (coverIsNews && (theirs.artwork || base)) {
      next.hasArtwork = !!theirs.artwork;
      newCovers.push(id);
    }
    if (next.hasArtwork !== mine.hasArtwork || FIELDS.some((f) => next[f] !== mine[f])) put.push(next);
  }
  // The collection is written before the bases: if we're interrupted in between, items are compared again, not lost.
  await store.applyRemote({ put, remove, staleCovers: [...newCovers, ...remove] });
  for (const b of newBases) bases.set(b.id, b);
  for (const id of goneBases) bases.delete(id);
  await tx('bases', 'readwrite', (s) => {
    for (const b of newBases) s.put(b);
    for (const id of goneBases) s.delete(id);
  });
}

/** First sync only: a copy that's identical on both sides but for its ID (say, the same file imported on two devices) becomes one. */
async function adoptTwins(incoming) {
  const key = (i) => JSON.stringify(FIELDS.map((f) => (f === 'dateAdded' ? Math.floor(Date.parse(i[f]) / 1000) : i[f])));
  const taken = new Set(incoming.map((i) => i.id));
  const mine = new Map();
  for (const i of store.items) if (!taken.has(i.id)) mine.set(key(i), [...(mine.get(key(i)) ?? []), i.id]);
  const renames = new Map();
  for (const theirs of incoming) {
    if (theirs.deleted || store.get(theirs.id)) continue;
    const twin = mine.get(key(normalize({ ...theirs.data, id: theirs.id })))?.pop();
    if (twin) renames.set(twin, theirs.id);
  }
  if (renames.size) await store.changeIDs(renames);
}

async function push() {
  while (deletes.size) {
    const ids = [...deletes].filter((id) => UUID.test(id)).slice(0, BATCH);
    if (ids.length) await send(ids.map((id) => ({ id, deleted: true })));
    // Anything brought back with Undo meanwhile is no longer in `deletes`; without a base it's sent as new.
    if (ids.length) for (const id of ids) { deletes.delete(id); bases.delete(id); } else deletes.clear();
    await tx('bases', 'readwrite', (s) => { for (const id of ids) s.delete(id); });
    await saveMeta('deletes', deletes);
  }
  const changed = [];
  for (const item of store.items) {
    const set = UUID.test(item.id) && localChanges(item);
    if (set) changed.push({ id: item.id, set });
  }
  for (let n = 0; n < changed.length; n += BATCH) {
    const batch = changed.slice(n, n + BATCH);
    const sent = new Map(batch.map(({ id, set }) => [id, { ...bases.get(id)?.data, ...set }]));
    const reply = await send(batch);
    await receive(reply.items, sent);
  }
}

async function sendCovers() {
  for (const item of [...store.items]) {
    const base = bases.get(item.id);
    if (!base) continue;
    const token = covers.get(item.id);
    if (item.hasArtwork ? base.artwork && !token : !base.artwork) {
      if (token) { covers.delete(item.id); await saveMeta('covers', covers); }
      continue;
    }
    const blob = item.hasArtwork ? await store.getArtworkBlob(item.id) : null;
    if (item.hasArtwork && !blob) continue;
    try {
      const reply = await (await api(`artwork/${item.id}`, blob ? { method: 'PUT', body: blob } : { method: 'DELETE' })).json();
      base.artwork = reply.artwork;
      await tx('bases', 'readwrite', (s) => { s.put(base); });
    } catch (e) {
      if (![400, 404, 415].includes(e.status)) throw e; // one unusable image, or an item just deleted elsewhere
      console.warn('Crate sync: cover not sent', e);
    }
    if (covers.get(item.id) === token) { covers.delete(item.id); await saveMeta('covers', covers); }
  }
}

/** Downloads covers we don't have yet, so they're all here when offline. */
async function fetchCovers() {
  const have = new Set(await store.artworkKeys());
  const missing = store.items.filter((i) => i.hasArtwork && !have.has(i.id) && bases.get(i.id)?.artwork).map((i) => i.id);
  for (let n = 0; n < missing.length; n += 12) {
    const ids = missing.slice(n, n + 12);
    await Promise.all(ids.map(async (id) => {
      const version = bases.get(id)?.artwork;
      let blob;
      try { blob = await (await api(`artwork/${id}`)).blob(); } catch (e) { if (e.status === 404) return; throw e; }
      // Skip it if the cover was changed here while it downloaded.
      if (!covers.has(id) && store.get(id)?.hasArtwork && bases.get(id)?.artwork === version) await store.putArtworkBlob(id, blob);
    }));
    store.coversArrived(ids);
  }
}

/** Your own pictures of inserts and gatefolds. They never change, so each goes one way once. */
async function sendPictures() {
  for (const id of new Set(store.items.flatMap(ownPictures))) {
    if (pictures.has(id)) continue;
    const blob = await store.getPicture(id);
    if (!blob) continue; // from another device, see below
    try { await api(`picture/${id}`, { method: 'PUT', body: blob }); } catch (e) {
      if (e.status === 404) return; // an older server
      if (![400, 415].includes(e.status)) throw e;
      console.warn('Crate sync: picture not sent', e);
    }
    pictures.add(id);
    await saveMeta('pictures', pictures);
  }
}

async function fetchPictures() {
  const wanted = store.items.flatMap(ownPictures);
  if (!wanted.length) return;
  const have = new Set(await store.pictureKeys());
  for (const id of new Set(wanted)) {
    if (have.has(id)) continue;
    let blob;
    try { blob = await (await api(`picture/${id}`)).blob(); } catch (e) { if (e.status === 404) continue; throw e; } // still on its way there
    await store.putPicture(id, blob);
    pictures.add(id);
    await saveMeta('pictures', pictures);
  }
}
