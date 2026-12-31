// In-memory collection backed by IndexedDB, with undo for destructive changes.
import { db, requestPersistence } from './db.js';
import { mergeOf } from './duplicates.js';
import { ownPictures } from './extras.js';
import { downscaleImage } from './io.js';
import { arrangement, copiesOf, countIn, divisionOf, FORMAT_KEYS, inSection, kindOf, matches, newID, normalize, quantity, withCopy, withCopyChanged, withoutCopy } from './model.js';

const listeners = new Set();
const artworkURLs = new Map(); // id -> object URL
const undoStack = [];

// The grid and lists show small copies of the covers: decoding the full ones makes scrolling stutter.
const THUMB = 320; // px, enough for a card on a 2x screen (or a phone's narrower one on 3x)
const thumbURLs = new Map(); // id -> object URL
const unreadable = new Set(); // ids whose cover can't be made smaller
const coverChanges = new Map(); // id -> how often its cover changed, to notice when that happens meanwhile
let preparing = null, prepareAgain = false;

export const store = {
  items: [],
  ready: false,
  /** Told about additions, removals and cover changes when syncing (see sync.js). */
  journal: null,

  async load() {
    const [items, thumbs] = await Promise.all([db.allItems(), db.allThumbs().catch(() => [])]);
    this.items = items.map(normalize);
    // All at once and before the first render, so that nothing has to load while scrolling.
    for (const [id, blob] of thumbs) if (!coverChanges.has(id)) keepThumb(id, blob);
    this.ready = true;
    requestPersistence();
    emit();
    forgetPictures().catch(() => {});
  },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  get(id) { return this.items.find((i) => i.id === id); },

  query(section, text, sort) {
    return this.items.filter((i) => inSection(i, section) && matches(i, text)).sort(arrangement(section, sort).cmp);
  },

  /** Every copy counts. */
  count(section) { return this.items.reduce((n, i) => n + countIn(i, section), 0); },

  formatsInUse() {
    const used = new Set(this.items.filter((i) => !i.isWishlist).map((i) => i.format));
    return FORMAT_KEYS.filter((f) => used.has(f));
  },

  shelves() {
    return [...new Set(this.items.flatMap((i) => copiesOf(i).map((c) => c.location)).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  },

  /** The formats in a section, as [{format, count}]. */
  formatsIn(section) {
    const counts = new Map();
    for (const i of this.items) if (inSection(i, section)) counts.set(i.format, (counts.get(i.format) ?? 0) + countIn(i, section));
    return FORMAT_KEYS.filter((f) => counts.has(f)).map((format) => ({ format, count: counts.get(format) }));
  },

  /** The genres or consoles in a format, as [{name, count}]; '' (none given) comes last. Empty when nothing has one. */
  divisions(format) {
    const field = divisionOf(format)?.field;
    if (!field) return [];
    const found = new Map();
    for (const i of this.items) {
      if (i.format !== format || i.isWishlist) continue;
      const name = i[field].trim(), key = name.toLowerCase();
      if (found.has(key)) found.get(key).count += quantity(i); else found.set(key, { name, count: quantity(i) });
    }
    if (found.size === 1 && found.has('')) return [];
    return [...found.values()].sort((a, b) => !a.name - !b.name || a.name.localeCompare(b.name, undefined, { numeric: true }));
  },

  /** Music filed on a shelf (any, or the one named) but without a genre: what shelvesToGenres would change. */
  shelvedMusic(shelf) {
    return this.items.filter((i) => kindOf(i.format) === 'music' && !i.genre.trim() && (shelf == null ? i.location.trim() : i.location === shelf));
  },

  /** Makes the shelf the genre instead, for all of those. Undoable. */
  async shelvesToGenres(shelf) {
    const before = new Map(this.shelvedMusic(shelf).map((i) => [i.id, i.location]));
    await this.updateMany(before, (i) => { i.genre = i.location.trim(); i.location = ''; });
    pushUndo('Turned shelves into genres', () => this.updateMany(before, (i) => {
      // Leave alone anything edited since.
      if (i.location || i.genre !== before.get(i.id).trim()) return;
      i.location = before.get(i.id);
      i.genre = '';
    }));
    return before.size;
  },

  /** Distinct existing values of a field — used for autocomplete. */
  suggestions(field, among = () => true) {
    const names = new Map(); // one spelling of each
    for (const i of this.items) {
      if (!among(i)) continue;
      for (const v of field === 'location' ? copiesOf(i).map((c) => c.location) : [i[field]]) {
        if (v && !names.has(v.toLowerCase())) names.set(v.toLowerCase(), v);
      }
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b));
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
    emit({ id, fields: Object.keys(changes) });
    await db.putItems([item]);
  },

  async updateMany(ids, change) {
    const changed = this.items.filter((i) => ids.has(i.id));
    changed.forEach(change);
    emit();
    await db.putItems(changed);
  },

  /** The same, as one step to undo. Anything edited again since is left alone. */
  async changeMany(ids, change, undoLabel) {
    const before = new Map(this.items.filter((i) => ids.has(i.id)).map((i) => [i.id, { ...i }]));
    await this.updateMany(before, change);
    const after = new Map();
    for (const [id, old] of before) {
      const now = this.get(id);
      const keys = now ? Object.keys(now).filter((k) => now[k] !== old[k]) : [];
      if (keys.length) after.set(id, Object.fromEntries(keys.map((k) => [k, now[k]])));
    }
    if (!after.size) return 0;
    pushUndo(undoLabel, () => this.updateMany(after, (i) => {
      for (const [k, v] of Object.entries(after.get(i.id))) if (i[k] === v) i[k] = before.get(i.id)[k];
    }));
    return after.size;
  },

  // ---------- Several copies of one item ----------
  // `open` means the item is open for editing: only that one is redrawn, as with any other edit there.

  async addCopy(id, { open = false } = {}) {
    const item = this.get(id);
    if (!item) return;
    Object.assign(item, withCopy(item));
    emit(open ? { id, copies: true } : { copies: true });
    await db.putItems([item]);
  },

  async updateCopy(id, copyID, changes) {
    const item = this.get(id);
    if (item) await this.update(id, withCopyChanged(item, copyID, changes));
  },

  /** Undoable. The last copy can't be removed: that's deleting the item. */
  async removeCopy(id, copyID) {
    const item = this.get(id);
    const gone = item && copiesOf(item).find((c) => c.id === copyID);
    if (!gone || quantity(item) < 2) return false;
    const changes = withoutCopy(item, copyID);
    const before = Object.fromEntries(Object.keys(changes).map((k) => [k, item[k]]));
    Object.assign(item, changes);
    emit({ id, copies: true });
    await db.putItems([item]);
    pushUndo(`Removed a copy of “${item.title || 'Untitled'}”`, async () => {
      const now = this.get(id);
      if (!now) return;
      // Back in its old place, or at the end if the others were edited since.
      Object.assign(now, Object.keys(changes).every((k) => now[k] === changes[k]) ? before : withCopy(now, gone));
      emit({ copies: true });
      await db.putItems([now]);
    });
    return true;
  },

  /**
   * Moves items off the wishlist into the collection, or the other way. Undoable.
   * What you've just got counts as added now, so that it shows up in Recently Added.
   * `id` is an item that's open for editing: only that one is redrawn, as with any other edit there.
   */
  async setWishlist(ids, on, { id } = {}) {
    const moving = this.items.filter((i) => ids.has(i.id) && i.isWishlist !== on);
    if (!moving.length) return 0;
    const now = new Date().toISOString();
    const before = new Map(moving.map((i) => [i.id, i.dateAdded]));
    for (const i of moving) {
      i.isWishlist = on;
      if (!on) i.dateAdded = now;
    }
    emit(id ? { id } : {});
    await db.putItems(moving);
    const what = moving.length === 1 ? `“${moving[0].title || 'Untitled'}”` : `${moving.length} items`;
    pushUndo(`Moved ${what} to your ${on ? 'wishlist' : 'collection'}`, () => this.updateMany(before, (i) => {
      if (i.isWishlist !== on) return; // moved back since
      i.isWishlist = !on;
      if (!on) i.dateAdded = before.get(i.id);
    }));
    return moving.length;
  },

  /** Makes one item of several that are the same thing (see mergeOf). Undoable; the covers of the others are kept until that's no longer possible. */
  async merge(ids, { single = false } = {}) {
    const group = ids.map((id) => this.get(id));
    if (group.length < 2 || group.includes(undefined)) return null;
    const { keep, changes, gone } = mergeOf(group, { single });
    const before = Object.fromEntries(Object.keys(changes).map((k) => [k, keep[k]]));
    const removed = group.filter((i) => i !== keep);
    Object.assign(keep, changes);
    this.items = this.items.filter((i) => !gone.includes(i.id));
    this.journal?.removed(gone);
    emit({ copies: true });
    await db.putItems([keep]); // first, so that nothing is lost if this is interrupted
    await db.deleteItems(gone);
    pushUndo(`Merged “${keep.title || 'Untitled'}”`, async () => {
      const now = this.get(keep.id);
      if (now) {
        // The copies always go back, as their items do too. Anything else edited since is left alone.
        for (const [k, v] of Object.entries(before)) if (k === 'copies' || now[k] === changes[k]) now[k] = v;
        await db.putItems([now]);
      }
      await this.add(removed.filter((i) => !this.get(i.id)));
    }, () => removed.filter((i) => i.hasArtwork).forEach((i) => saveArtwork(i.id, null)));
    return keep;
  },

  /** Adds games and updates others, as one step to undo. `changes` is id -> new field values. */
  async importGames(items, changes) {
    const before = new Map();
    for (const i of this.items) {
      const next = changes.get(i.id);
      if (next) before.set(i.id, Object.fromEntries(Object.keys(next).map((k) => [k, i[k]])));
    }
    if (!items.length && !before.size) return;
    await this.updateMany(before, (i) => Object.assign(i, changes.get(i.id)));
    if (items.length) await this.add(items);
    const label = [items.length && `Added ${items.length}`, before.size && `${items.length ? 'updated' : 'Updated'} ${before.size}`].filter(Boolean).join(' and ');
    pushUndo(`${label} from Steam`, async () => {
      await this.updateMany(before, (i) => {
        // Leave alone anything edited since.
        for (const [k, v] of Object.entries(before.get(i.id))) if (i[k] === changes.get(i.id)[k]) i[k] = v;
      });
      if (items.length) await this.remove(items.map((i) => i.id), { silent: true });
    });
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
        () => this.add(removed), () => removed.filter((i) => i.hasArtwork).forEach((i) => saveArtwork(i.id, null)));
    }
  },

  async duplicate(id) {
    const src = this.get(id);
    if (!src) return null;
    const copy = { ...src, id: newID(), copies: '', pricePaid: null, dateAdded: new Date().toISOString() };
    if (src.hasArtwork) {
      const blob = await db.getArtwork(src.id);
      if (blob) await saveArtwork(copy.id, blob); else copy.hasArtwork = false;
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

  /** A small copy of the cover, for the grid and lists; the cover itself until prepareThumbs has made one. */
  async thumbURL(item) {
    if (!item.hasArtwork) return null;
    const { id } = item;
    if (!thumbURLs.has(id)) {
      const change = coverChanges.get(id);
      const blob = await db.getThumb(id).catch(() => null);
      if (blob && change === coverChanges.get(id)) keepThumb(id, blob);
    }
    return thumbURLs.get(id) ?? this.artworkURL(item);
  },

  cachedThumbURL(id) { return thumbURLs.get(id) ?? null; },

  /** Makes missing small covers one by one, each time waiting for `quiet` first. Calls `made(id)` for each. */
  prepareThumbs(quiet, made) {
    prepareAgain = true;
    return preparing ??= (async () => {
      while (prepareAgain) {
        prepareAgain = false;
        const have = new Set(await db.allThumbKeys());
        for (const { id, hasArtwork } of [...this.items]) {
          if (!hasArtwork || have.has(id) || unreadable.has(id)) continue;
          await quiet();
          if (await makeThumb(id)) made(id);
        }
      }
    })().catch((e) => console.warn('Crate: small covers', e)).finally(() => { preparing = null; });
  },

  async setArtwork(id, blob) {
    await saveArtwork(id, blob);
    this.journal?.coverChanged(id);
    await this.update(id, { hasArtwork: !!blob });
  },

  getArtworkBlob: (id) => db.getArtwork(id),
  /** Stores artwork for an item that's about to be added (no item update). */
  putArtworkBlob: (id, blob) => saveArtwork(id, blob),

  // ---------- Pictures of inserts and gatefolds ----------
  getPicture: (id) => db.getPicture(id),
  putPicture: (id, blob) => db.putPicture(id, blob),
  pictureKeys: () => db.allPictureKeys(),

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
      if (blob) await saveArtwork(id, blob);
      await this.dropArtwork(old);
      item.id = id;
      await db.putItems([item]);
      await db.deleteItems([old]);
    }
    emit({ remote: true });
  },

  dropArtwork: (id) => saveArtwork(id, null),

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

/** Every cover change goes through here, so that no old copy of it stays around. */
async function saveArtwork(id, blob) {
  forgetCover(id);
  if (blob) await db.putArtwork(id, blob); else await db.deleteArtwork(id);
  await db.deleteThumb(id).catch(() => {});
  forgetCover(id); // again, for anything that read the old cover while this was saving
}

function forgetCover(id) {
  for (const urls of [artworkURLs, thumbURLs]) {
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    urls.delete(id);
  }
  unreadable.delete(id);
  coverChanges.set(id, (coverChanges.get(id) ?? 0) + 1);
}

function keepThumb(id, blob) {
  if (!thumbURLs.has(id)) thumbURLs.set(id, URL.createObjectURL(blob));
}

async function makeThumb(id) {
  const change = coverChanges.get(id);
  const cover = await db.getArtwork(id);
  if (!cover) return false;
  const thumb = await downscaleImage(cover, THUMB, cover.type === 'image/png' ? 'image/png' : 'image/jpeg').catch(() => null);
  if (change !== coverChanges.get(id)) { prepareAgain = true; return false; }
  if (!thumb) { unreadable.add(id); return false; }
  await db.putThumb(id, thumb);
  if (change !== coverChanges.get(id)) { await db.deleteThumb(id); prepareAgain = true; return false; }
  keepThumb(id, thumb);
  return true;
}

/** Pictures that no item has anymore. Only when Crate starts: until then they're there for Undo. */
async function forgetPictures() {
  const keys = await db.allPictureKeys(), used = new Set(store.items.flatMap(ownPictures));
  const gone = keys.filter((id) => !used.has(id));
  if (gone.length) await db.deletePictures(gone);
}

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
