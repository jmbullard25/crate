// In-memory collection backed by IndexedDB, with undo for destructive changes.
import { db, requestPersistence } from './db.js';
import { FORMAT_KEYS, inSection, matches, newID, normalize, SORTS } from './model.js';

const listeners = new Set();
const artworkURLs = new Map(); // id -> object URL
const undoStack = [];

export const store = {
  items: [],
  ready: false,
  /** Told about additions, removals and cover changes when syncing (see sync.js). */
  journal: null,

  async load() {
    this.items = (await db.allItems()).map(normalize);
    this.ready = true;
    requestPersistence();
    emit();
  },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  get(id) { return this.items.find((i) => i.id === id); },

  query(section, text, sort) {
    return this.items.filter((i) => inSection(i, section) && matches(i, text)).sort(SORTS[sort].cmp);
  },

  count(section) { return this.items.reduce((n, i) => n + (inSection(i, section) ? 1 : 0), 0); },

  formatsInUse() {
    const used = new Set(this.items.filter((i) => !i.isWishlist).map((i) => i.format));
    return FORMAT_KEYS.filter((f) => used.has(f));
  },

  shelves() {
    return [...new Set(this.items.map((i) => i.location).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  },

  /** Distinct existing values of a field — used for autocomplete. */
  suggestions(field) {
    return [...new Set(this.items.map((i) => i[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  },

  async add(items, { undoLabel } = {}) {
    items = [].concat(items);
    this.items.push(...items);
    this.journal?.added(items.map((i) => i.id));
    emit();
    await db.putItems(items);
    if (undoLabel) pushUndo(undoLabel, () => this.remove(items.map((i) => i.id), { silent: true }));
  },

  async update(id, changes) {
    const item = this.get(id);
    if (!item) return;
    Object.assign(item, changes);
    emit({ id });
    await db.putItems([item]);
  },

  async updateMany(ids, change) {
    const changed = this.items.filter((i) => ids.has(i.id));
    changed.forEach(change);
    emit();
    await db.putItems(changed);
  },

  /** Removing is undoable; artwork is kept until the undo window passes. */
  async remove(ids, { silent = false } = {}) {
    ids = new Set(ids);
    const removed = this.items.filter((i) => ids.has(i.id));
    if (!removed.length) return;
    this.items = this.items.filter((i) => !ids.has(i.id));
    this.journal?.removed(removed.map((i) => i.id));
    emit();
    await db.deleteItems([...ids]);
    if (!silent) {
      pushUndo(removed.length === 1 ? `Deleted “${removed[0].title || 'Untitled'}”` : `Deleted ${removed.length} items`,
        () => this.add(removed), () => removed.filter((i) => i.hasArtwork).forEach((i) => db.deleteArtwork(i.id)));
    }
  },

  async duplicate(id) {
    const src = this.get(id);
    if (!src) return null;
    const copy = { ...src, id: newID(), dateAdded: new Date().toISOString() };
    if (src.hasArtwork) {
      const blob = await db.getArtwork(src.id);
      if (blob) await db.putArtwork(copy.id, blob); else copy.hasArtwork = false;
    }
    await this.add([copy]);
    return copy.id;
  },

  // ---------- Artwork ----------

  async artworkURL(item) {
    if (!item.hasArtwork) return null;
    if (artworkURLs.has(item.id)) return artworkURLs.get(item.id);
    const blob = await db.getArtwork(item.id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    artworkURLs.set(item.id, url);
    return url;
  },

  cachedArtworkURL(id) { return artworkURLs.get(id) ?? null; },

  async setArtwork(id, blob) {
    const old = artworkURLs.get(id);
    if (old) { URL.revokeObjectURL(old); artworkURLs.delete(id); }
    if (blob) await db.putArtwork(id, blob); else await db.deleteArtwork(id);
    this.journal?.coverChanged(id);
    await this.update(id, { hasArtwork: !!blob });
  },

  getArtworkBlob: (id) => db.getArtwork(id),
  /** Stores artwork for an item that's about to be added (no item update). */
  putArtworkBlob: (id, blob) => db.putArtwork(id, blob),

  artworkKeys: () => db.allArtworkKeys(),

  // ---------- Changes from other devices ----------

  /** Adds, replaces and removes items as the server has them. Not undoable here. */
  async applyRemote({ put, remove, staleCovers }) {
    // Memory first and in one go, so an edit made while the database is busy can't be overwritten.
    const gone = new Set(remove);
    if (gone.size) this.items = this.items.filter((i) => !gone.has(i.id));
    const known = new Map(this.items.map((i) => [i.id, i]));
    // Existing items are changed in place, because open forms hold on to them.
    const live = put.map((item) => (known.has(item.id) ? Object.assign(known.get(item.id), item) : item));
    this.items.push(...live.filter((i) => !known.has(i.id)));
    if (live.length) await db.putItems(live);
    if (remove.length) await db.deleteItems(remove);
    for (const id of staleCovers) await this.dropArtwork(id);
    if (put.length || remove.length) emit({ remote: true });
  },

  async changeIDs(renames) {
    for (const item of this.items.filter((i) => renames.has(i.id))) {
      const old = item.id;
      const id = renames.get(old);
      const blob = item.hasArtwork && await db.getArtwork(old);
      if (blob) await db.putArtwork(id, blob);
      await this.dropArtwork(old);
      item.id = id;
      await db.putItems([item]);
      await db.deleteItems([old]);
    }
    emit({ remote: true });
  },

  async dropArtwork(id) {
    await db.deleteArtwork(id);
    const url = artworkURLs.get(id);
    if (url) { URL.revokeObjectURL(url); artworkURLs.delete(id); }
  },

  coversArrived(ids) { emit({ remote: true, covers: ids }); },

  // ---------- Undo ----------

  canUndo() { return undoStack.length > 0; },
  async undo() {
    const entry = undoStack.pop();
    if (!entry) return null;
    clearTimeout(entry.timer);
    await entry.undo();
    return entry.label;
  },
};

function pushUndo(label, undo, finalize) {
  const entry = { label, undo };
  // After a while the change is final; clean up anything kept around for undo.
  entry.timer = setTimeout(() => {
    const i = undoStack.indexOf(entry);
    if (i >= 0) undoStack.splice(i, 1);
    finalize?.();
  }, 10 * 60 * 1000);
  undoStack.push(entry);
  if (undoStack.length > 20) undoStack.shift();
  for (const fn of listeners) fn({ undo: entry });
}

function emit(detail = {}) { for (const fn of listeners) fn(detail); }
