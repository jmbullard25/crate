// Formats, conditions and item helpers. Field names match the Mac app's library.json,
// so a Mac backup can be imported directly.

export const FORMATS = {
  vinyl:      { name: 'Vinyl',        icon: 'vinyl',    tint: '#db5545', video: false },
  cassette:   { name: 'Cassette',     icon: 'cassette', tint: '#ed9933', video: false, ar: 0.64 },
  cd:         { name: 'CD',           icon: 'disc',     tint: '#4d8fdb', video: false },
  eightTrack: { name: '8-Track',      icon: 'cassette', tint: '#b37a4d', video: false },
  reelToReel: { name: 'Reel-to-Reel', icon: 'reel',     tint: '#8c7361', video: false },
  miniDisc:   { name: 'MiniDisc',     icon: 'disc',     tint: '#5cb3bf', video: false },
  vhs:        { name: 'VHS',          icon: 'tape',     tint: '#6b66cc', video: true, ar: 0.56 },
  dvd:        { name: 'DVD',          icon: 'play',     tint: '#9461c7', video: true, ar: 0.71 },
  bluRay:     { name: 'Blu-ray',      icon: 'play',     tint: '#3373d9', video: true, ar: 0.79 },
  laserDisc:  { name: 'LaserDisc',    icon: 'play',     tint: '#bf9e40', video: true },
  videoGame:  { name: 'Video Game',   icon: 'gamepad',  tint: '#3da873', video: false, game: true },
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
    discogsID: discogsID > 0 ? discogsID : null,
    location: s(raw.location),
    notes: s(raw.notes),
    tracks: s(raw.tracks),
    rating: rating >= 0 && rating <= 5 ? rating : 0,
    isFavorite: !!raw.isFavorite,
    isWishlist: !!raw.isWishlist,
    hasArtwork: !!raw.hasArtwork,
    dateAdded: isNaN(date) ? new Date().toISOString() : date.toISOString(),
  };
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
  dateAdded: { name: 'Date Added', cmp: (a, b) => (b.dateAdded > a.dateAdded ? 1 : b.dateAdded < a.dateAdded ? -1 : 0),
               group: (i) => monthFmt.format(new Date(i.dateAdded)) },
};
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function cmpStr(a, b) { return collator.compare(a, b); }

export function matches(item, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return [item.title, item.artist, item.label, item.catalogNumber, item.barcode, item.genre, item.location, item.notes,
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
  if (section === 'recent') return Date.parse(item.dateAdded) >= cutoff;
  if (section.startsWith('format:')) return item.format === section.slice(7);
  if (section.startsWith('shelf:')) return item.location === section.slice(6);
  if (section.startsWith('in:')) {
    const d = parseDivision(section);
    return !!d && item.format === d.format && sameName(item[d.field], d.name);
  }
  return true;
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
  if (!SECTIONS[section]) return { cmp, group };
  if (['genre', 'console', 'format'].includes(sort)) return { cmp, group, always: true };
  return { cmp: (a, b) => FORMAT_KEYS.indexOf(a.format) - FORMAT_KEYS.indexOf(b.format) || cmp(a, b), group: SORTS.format.group, always: true };
}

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
