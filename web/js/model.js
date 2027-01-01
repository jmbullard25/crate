// Formats, conditions and item helpers. Field names match the Mac app's library.json,
// so a Mac backup can be imported directly.

export const FORMATS = {
  vinyl:      { name: 'Vinyl',        icon: 'vinyl',    tint: '#db5545', video: false },
  cassette:   { name: 'Cassette',     icon: 'cassette', tint: '#ed9933', video: false, ar: 0.64 },
  cd:         { name: 'CD',           icon: 'disc',     tint: '#4d8fdb', video: false },
  eightTrack: { name: '8-Track',      icon: 'cassette', tint: '#b37a4d', video: false },
  reelToReel: { name: 'Reel-to-Reel', icon: 'reel',     tint: '#8c7361', video: false },
  miniDisc:   { name: 'MiniDisc',     icon: 'disc',     tint: '#5cb3bf', video: false },
  dcc:        { name: 'DCC',          icon: 'cassette', tint: '#5a7d9a', video: false },
  vhs:        { name: 'VHS',          icon: 'tape',     tint: '#6b66cc', video: true, ar: 0.56 },
  dvd:        { name: 'DVD',          icon: 'play',     tint: '#9461c7', video: true, ar: 0.71 },
  bluRay:     { name: 'Blu-ray',      icon: 'play',     tint: '#3373d9', video: true, ar: 0.79 },
  uhd:        { name: '4K Ultra HD',  icon: 'play',     tint: '#3f4a5c', video: true, ar: 0.79 },
  hdDVD:      { name: 'HD DVD',       icon: 'play',     tint: '#a83a4c', video: true, ar: 0.79 },
  betamax:    { name: 'Betamax',      icon: 'tape',     tint: '#a8643a', video: true, ar: 0.62 },
  laserDisc:  { name: 'LaserDisc',    icon: 'play',     tint: '#bf9e40', video: true },
  videoGame:  { name: 'Video Game',   icon: 'gamepad',  tint: '#3da873', video: false, game: true },
  digitalGame: { name: 'Digital Game', icon: 'cloud',   tint: '#3a86a8', video: false, game: true, digital: true, ar: 0.667 },
  gameHardware: { name: 'Hardware',   icon: 'console',  tint: '#66788c', video: false, game: true },
  other:      { name: 'Other',        icon: 'box',      tint: '#8e8e93', video: false },
};
export const FORMAT_KEYS = Object.keys(FORMATS);
// `ar` is the cover's width ÷ height: tape J-cards, VHS sleeves and DVD/Blu-ray cases are tall; the rest are square.

export const CONDITIONS = {
  unknown:      { name: 'Not Graded',           short: '' },
  mint:         { name: 'Mint (M)',             short: 'M' },
  nearMint:     { name: 'Near Mint (NM)',       short: 'NM' },
  veryGoodPlus: { name: 'Very Good Plus (VG+)', short: 'VG+' },
  veryGood:     { name: 'Very Good (VG)',       short: 'VG' },
  goodPlus:     { name: 'Good Plus (G+)',       short: 'G+' },
  good:         { name: 'Good (G)',             short: 'G' },
  fair:         { name: 'Fair (F)',             short: 'F' },
  poor:         { name: 'Poor (P)',             short: 'P' },
};

/** Whether a console or accessory is as it left the factory. `mods` says what was changed, one thing per line. */
export const ORIGINALITY = {
  '':       { name: 'Not Noted' },
  original: { name: 'All Original' },
  modified: { name: 'Modified' },
};

/** crypto.randomUUID only exists on HTTPS pages; a server on the home network is often plain HTTP. */
export function newID() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

export function newItem(fields = {}) {
  return normalize({ id: newID(), dateAdded: new Date().toISOString(), ...fields });
}

/** Fills defaults and coerces types, so older or foreign files always load. */
export function normalize(raw) {
  const s = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const year = parseInt(raw.year, 10);
  const rating = parseInt(raw.rating, 10);
  const discogsID = parseInt(raw.discogsID, 10);
  const steamID = parseInt(raw.steamID, 10);
  const playMinutes = parseInt(raw.playMinutes, 10);
  const cents = (v) => { const n = parseInt(v, 10); return n >= 0 ? n : null; };
  const date = new Date(raw.dateAdded);
  return {
    id: s(raw.id) || newID(),
    title: s(raw.title),
    artist: s(raw.artist),
    format: FORMATS[raw.format] ? raw.format : 'other',
    year: year > 0 ? year : null,
    label: s(raw.label),
    catalogNumber: s(raw.catalogNumber),
    barcode: s(raw.barcode),
    genre: s(raw.genre),
    condition: CONDITIONS[raw.condition] ? raw.condition : 'unknown',
    sleeveCondition: CONDITIONS[raw.sleeveCondition] ? raw.sleeveCondition : 'unknown',
    originality: Object.hasOwn(ORIGINALITY, s(raw.originality)) ? s(raw.originality) : '',
    mods: s(raw.mods),
    discogsID: discogsID > 0 ? discogsID : null,
    location: s(raw.location),
    notes: s(raw.notes),
    tracks: s(raw.tracks),
    copies: s(raw.copies),
    pricePaid: cents(raw.pricePaid),
    value: cents(raw.value),
    pressing: s(raw.pressing), // what Discogs says this pressing is, such as 'LP, Album · Blue Translucent'; empty until looked up
    vinylColor: s(raw.vinylColor), // chosen by hand, such as 'Splatter, Red, Black'; empty to go by the pressing. A cartridge's color is kept here too
    valued: s(raw.valued), // where the value is from and when, such as 'Discogs 2026-12-30' (see VALUED in value.js); empty when typed in
    extras: s(raw.extras), // pictures of inserts and of the inside of a gatefold, see extras.js
    steamID: steamID > 0 ? steamID : null,
    playMinutes: playMinutes > 0 ? playMinutes : 0,
    dlc: s(raw.dlc), // one name per line
    rating: rating >= 0 && rating <= 5 ? rating : 0,
    isFavorite: !!raw.isFavorite,
    isWishlist: !!raw.isWishlist,
    hasArtwork: !!raw.hasArtwork,
    dateAdded: isNaN(date) ? new Date().toISOString() : date.toISOString(),
  };
}

// ---------- Several copies of one item ----------
// The item's own condition, originality, mods, shelf, notes, price, value, date and color are its first copy's. Any others are in `copies`: JSON kept as text,
// like `tracks`, so that syncing can compare it like any other field: [{id: '2', condition, sleeveCondition, originality, mods, location, notes, dateAdded, pricePaid, value, valued, vinylColor}]

const copyFields = (raw) => {
  const { condition, sleeveCondition, originality, mods, location, notes, dateAdded, pricePaid, value, valued, vinylColor } = normalize(raw);
  return { condition, sleeveCondition, originality, mods, location, notes, dateAdded, pricePaid, value, valued, vinylColor };
};

/** The copies after the first one, also for something that's on the wishlist for now. One from before copies had colors looks like the first. */
export function extraCopies(item) {
  if (!item.copies) return [];
  try {
    const list = JSON.parse(item.copies);
    return Array.isArray(list) ? list.filter((c) => c && typeof c === 'object').map((c, n) => ({ id: String(c.id ?? n + 2), ...copyFields({ vinylColor: item.vinylColor, ...c }) })) : [];
  } catch { return []; }
}

/** Only hardware says whether it's original. */
export const hasOriginality = (format) => format === 'gameHardware';

/**
 * 'All Original', 'Modified: LCD screen, New shell' or '' when it isn't noted. What was changed is kept, but not
 * shown, while a copy is called original.
 */
export function originalityText(format, copy) {
  if (!hasOriginality(format) || !copy.originality) return '';
  const mods = copy.originality === 'modified' ? copy.mods.split('\n').map((m) => m.trim()).filter(Boolean).join(', ') : '';
  return ORIGINALITY[copy.originality].name + (mods && `: ${mods}`);
}

/** Every copy you own, the first one with '' as its id. Something on the wishlist counts as one. */
export function copiesOf(item) {
  const first = { id: '', ...copyFields(item) };
  return item.isWishlist ? [first] : [first, ...extraCopies(item)];
}

export const quantity = (item) => (item.copies && !item.isWishlist ? 1 + extraCopies(item).length : 1);

const packCopies = (extras) => (extras.length ? JSON.stringify(extras) : '');

/** The changes to an item that give it one more copy, in the color of the first if `fields` has none. */
export function withCopy(item, fields = {}) {
  const extras = extraCopies(item);
  const id = String(Math.max(1, ...extras.map((c) => Number(c.id) || 1)) + 1);
  return { copies: packCopies([...extras, { id, ...copyFields({ vinylColor: item.vinylColor, ...fields }) }]) };
}

/** The changes that edit one copy, or all of them when `id` is null. */
export function withCopyChanged(item, id, changes) {
  if (id === '') return 'vinylColor' in changes && item.copies ? { ...changes, copies: packCopies(extraCopies(item)) } : changes; // the others keep the color they had
  const extras = extraCopies(item).map((c) => (id == null || c.id === id ? { ...c, ...changes } : c));
  return { ...(id == null && changes), copies: packCopies(extras) };
}

/** The changes that take one copy away. When that's the first, the next one becomes the item's own. */
export function withoutCopy(item, id) {
  const extras = extraCopies(item);
  if (id !== '') return { copies: packCopies(extras.filter((c) => c.id !== id)) };
  const [next, ...rest] = extras;
  return next ? { ...copyFields(next), copies: packCopies(rest) } : {};
}

/** When you last got a copy of this. */
export const lastAdded = (item) => (item.copies ? copiesOf(item).reduce((d, c) => (c.dateAdded > d ? c.dateAdded : d), '') : item.dateAdded);

/** The different values its copies have, such as 'NM, VG+'. */
export function amongCopies(item, read) {
  return item.copies ? [...new Set(copiesOf(item).map(read).filter(Boolean))].join(', ') : read(item);
}

/** What all copies are worth together, in cents; null when that isn't known for any. */
export function valueOf(item) {
  const known = copiesOf(item).filter((c) => c.value != null);
  return known.length ? known.reduce((n, c) => n + c.value, 0) : null;
}

/** "The Beatles" files under B, like a record-store bin. */
export function sortKey(s) {
  const lower = (s || '').toLowerCase();
  for (const p of ['the ', 'a ', 'an ']) if (lower.startsWith(p)) return lower.slice(p.length);
  return lower;
}

const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/** `group` names the header an item goes under; sorts without it have no headers. */
export const SORTS = {
  artist:    { name: 'Artist',     cmp: (a, b) => cmpStr(sortKey(a.artist), sortKey(b.artist)) || cmpStr(sortKey(a.title), sortKey(b.title)) },
  // Games first, together by console; everything else after them, by format.
  console:   { name: 'Console',    cmp: (a, b) => { const g = !!FORMATS[a.format].game; return !!FORMATS[b.format].game - g || SORTS[g ? 'artist' : 'format'].cmp(a, b); },
               group: (i) => (FORMATS[i.format].game ? i.artist.trim() || 'No Console' : FORMATS[i.format].name) },
  // The same for music and its genres. Music without a genre follows the rest of the music.
  genre:     { name: 'Genre',      cmp: (a, b) => {
                 const m = kindOf(a.format) === 'music';
                 if (m !== (kindOf(b.format) === 'music')) return m ? -1 : 1;
                 if (!m) return SORTS.format.cmp(a, b);
                 return !a.genre.trim() - !b.genre.trim() || cmpStr(a.genre.trim(), b.genre.trim()) || SORTS.artist.cmp(a, b);
               },
               group: (i) => (kindOf(i.format) === 'music' ? i.genre.trim() || 'No Genre' : FORMATS[i.format].name) },
  title:     { name: 'Title',      cmp: (a, b) => cmpStr(sortKey(a.title), sortKey(b.title)) },
  year:      { name: 'Year',       cmp: (a, b) => (a.year || Infinity) - (b.year || Infinity) || SORTS.artist.cmp(a, b),
               group: (i) => (i.year ? `${Math.floor(i.year / 10) * 10}s` : 'No Year') },
  format:    { name: 'Format',     cmp: (a, b) => cmpStr(FORMATS[a.format].name, FORMATS[b.format].name) || SORTS.artist.cmp(a, b),
               group: (i) => FORMATS[i.format].name },
  played:    { name: 'Hours Played', cmp: (a, b) => b.playMinutes - a.playMinutes || SORTS.title.cmp(a, b) },
  value:     { name: 'Value',      cmp: (a, b) => (valueOf(b) ?? -1) - (valueOf(a) ?? -1) || SORTS.title.cmp(a, b) },
  dateAdded: { name: 'Date Added', cmp: (a, b) => { const x = lastAdded(a), y = lastAdded(b); return y > x ? 1 : y < x ? -1 : 0; },
               group: (i) => monthFmt.format(new Date(lastAdded(i))) },
};
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function cmpStr(a, b) { return collator.compare(a, b); }

export function matches(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return [item.title, item.artist, item.label, item.catalogNumber, item.barcode, item.genre, item.dlc, ...copiesOf(item).flatMap((c) => [c.location, c.notes, originalityText(item.format, c)]),
          FORMATS[item.format].name, item.year ? String(item.year) : '']
    .some((f) => f.toLowerCase().includes(q));
}

export const SECTIONS = {
  all:       { name: 'All Items',      icon: 'stack' },
  recent:    { name: 'Recently Added', icon: 'clock' },
  favorites: { name: 'Favorites',      icon: 'heart' },
  wishlist:  { name: 'Wishlist',       icon: 'sparkle' },
};

/** 'game' | 'video' | 'music' | 'other' */
export function kindOf(format) {
  const f = FORMATS[format];
  return f.game ? 'game' : f.video ? 'video' : format === 'other' ? 'other' : 'music';
}

/** What a format is divided into in the sidebar: music by genre, games and hardware by console. */
export const DIVISIONS = {
  music: { field: 'genre', none: 'No Genre' },
  game:  { field: 'artist', none: 'No Console' },
};
export const divisionOf = (format) => DIVISIONS[kindOf(format)] ?? null;
export const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** 'in:vinyl:Rock/Pop' → {format: 'vinyl', name: 'Rock/Pop', field, none}. An empty name is everything without one. */
export function parseDivision(section) {
  const [, format, name] = section.match(/^in:(\w+):(.*)$/s) ?? [];
  const division = FORMATS[format] && divisionOf(format);
  return division ? { format, name, ...division } : null;
}

/** 'lib:wishlist:vinyl' → {base: 'wishlist', format: 'vinyl'}: one format within a part of the library. */
export function parseLibrary(section) {
  const [, base, format] = section.match(/^lib:(\w+):(\w+)$/) ?? [];
  return SECTIONS[base] && FORMATS[format] ? { base, format } : null;
}

/** The format a section is limited to, if any. */
export const formatOf = (section) => (section.startsWith('format:') ? section.slice(7) : (parseDivision(section) ?? parseLibrary(section))?.format ?? null);

/** section is 'all' | 'recent' | 'favorites' | 'wishlist' | 'format:<key>' | 'in:<format>:<genre or console>' | 'lib:<one of the first four>:<format>' | 'shelf:<name>' */
export function inSection(item, section) {
  const part = parseLibrary(section);
  if (part) return item.format === part.format && inSection(item, part.base);
  const cutoff = Date.now() - 30 * 864e5;
  if (section === 'wishlist') return item.isWishlist;
  if (section === 'favorites') return item.isFavorite;
  if (item.isWishlist) return false;
  if (section === 'all') return true;
  if (section === 'recent') return Date.parse(lastAdded(item)) >= cutoff;
  if (section.startsWith('format:')) return item.format === section.slice(7);
  if (section.startsWith('shelf:')) return copiesOf(item).some((c) => c.location === section.slice(6));
  if (section.startsWith('in:')) {
    const d = parseDivision(section);
    return !!d && item.format === d.format && sameName(item[d.field], d.name);
  }
  return true;
}

/** How much an item adds to a section's total: each copy counts, but on a shelf or among the recent ones only those that belong there. */
export function countIn(item, section) {
  if (!inSection(item, section)) return 0;
  const base = parseLibrary(section)?.base ?? section;
  if (!item.copies || !(base === 'recent' || base.startsWith('shelf:'))) return quantity(item);
  return copiesOf(item).filter((c) => inSection({ ...item, ...c, copies: '' }, section)).length;
}

export function sectionName(section) {
  if (SECTIONS[section]) return SECTIONS[section].name;
  if (section.startsWith('format:')) return FORMATS[section.slice(7)]?.name ?? 'Format';
  if (section.startsWith('shelf:')) return section.slice(6);
  const d = parseDivision(section);
  if (d) return d.name || d.none;
  const part = parseLibrary(section);
  if (part) return FORMATS[part.format].name;
  return 'All Items';
}

/**
 * How a section is laid out: {cmp, group, always}. The library's own lists mix formats, so each format gets a header
 * there, even a lone one (`always`), with the chosen order inside it. Sorts that are about a grouping keep their own.
 */
export function arrangement(section, sort) {
  const { cmp, group } = SORTS[sort];
  if (!SECTIONS[section] || sort === 'value') return { cmp, group }; // most valuable first, whatever it is
  if (['genre', 'console', 'format'].includes(sort)) return { cmp, group, always: true };
  return { cmp: (a, b) => FORMAT_KEYS.indexOf(a.format) - FORMAT_KEYS.indexOf(b.format) || cmp(a, b), group: SORTS.format.group, always: true };
}

/** Whether hours played and DLC make sense for this kind of item. */
export const isPlayed = (format) => kindOf(format) === 'game' && format !== 'gameHardware';
export const isDigital = (format) => !!FORMATS[format].digital;

const hoursFmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
/** '12.5 hr', or '' when it hasn't been played. */
export function playTime({ format, playMinutes: m }) {
  if (!m || !isPlayed(format)) return '';
  return m < 60 ? `${m} min` : `${hoursFmt.format(m >= 6000 ? Math.round(m / 60) : m / 60)} hr`;
}

/** What someone types as hours ('12', '12.5', '12,5' or '12:30') in minutes, or null when it isn't a time. */
export function hoursToMinutes(text) {
  const t = String(text).trim();
  if (!t) return 0;
  const [, h, min] = t.match(/^(\d{1,6}):([0-5]\d)$/) ?? [];
  if (h) return Number(h) * 60 + Number(min);
  return /^(\d{1,6}([.,]\d*)?|[.,]\d+)$/.test(t) ? Math.round(parseFloat(t.replace(',', '.')) * 60) : null;
}

export const dlcList = (item) => item.dlc.split('\n').map((n) => n.trim()).filter(Boolean);

export function displayTitle(item) { return item.title || 'Untitled'; }

/** Whether this kind of item has a track list. */
export function hasTracks(item) {
  const f = FORMATS[item.format];
  return !f.video && !f.game && (item.format !== 'other' || !!item.discogsID);
}

/**
 * `tracks` is JSON kept as text, so that syncing can compare it like any other field:
 * {from: 'Discogs', url, exact: true, times: 'Apple Music', list: [{n: 'A1', title, time: '3:45', artist}]}
 * A row with neither number nor time is a heading. Returns null when there's no usable list.
 */
export function trackList(item) {
  if (!item.tracks) return null;
  try {
    const t = JSON.parse(item.tracks);
    return Array.isArray(t?.list) && t.list.length && t.list.every((r) => r && typeof r === 'object') ? t : null;
  } catch { return null; }
}

/** What the "artist" field means for this kind of item. */
export function creatorLabel(format) {
  const f = FORMATS[format];
  return f.game ? 'Console' : f.video ? 'Director' : 'Artist';
}
