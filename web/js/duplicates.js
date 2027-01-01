// Finding what's listed twice, and making one item of it. Only suggests: whoever owns the things decides.
import { consoleNamed } from './barcode.js';
import { joinExtras } from './extras.js';
import { copiesOf, CONDITIONS, dlcList, extraCopies, FORMAT_KEYS, FORMATS, isDigital, kindOf, originalityText, quantity, SORTS, withCopy } from './model.js';

/** A name without what people write differently: capitals, accents, punctuation, "&", and a leading "The". */
export function nameKey(text) {
  const raw = text.trim().toLowerCase();
  const plain = raw.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC') // only the accents of Latin letters and the like
    .replace(/^(.*), (the|an?)$/, '$2 $1').replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(the|an?) (?=.)/, '');
  return plain || raw; // a title can be nothing but signs
}

/** The same for an artist, director or console. */
function creatorKey({ format, artist }) {
  if (FORMATS[format].game) return nameKey(consoleNamed(artist) ?? artist);
  const key = nameKey(artist);
  return key === 'various artists' ? 'various' : key;
}

const digits = (s) => s.replace(/\D/g, '').replace(/^0+/, '');
const letters = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Both known, and not the same. */
const differ = (a, b) => !!a && !!b && a !== b;

/** What identifies an item, worked out once. */
const facts = (i) => ({
  item: i, title: nameKey(i.title), creator: creatorKey(i), year: i.year, release: i.discogsID, steam: i.steamID,
  barcode: digits(i.barcode), catalog: letters(i.catalogNumber),
});

/** Whether two items of one format could be the same thing. Other pressings, remakes and other consoles aren't. */
function alike(a, b) {
  if (a.release && b.release) return a.release === b.release;
  return !!a.title && a.title === b.title && !['creator', 'year', 'steam', 'barcode', 'catalog'].some((k) => differ(a[k], b[k]));
}

/** Items that seem to be listed more than once, as groups of two or more. The wishlist is looked at on its own. */
export function findDuplicates(items) {
  const lists = new Map();
  for (const i of items) {
    const key = `${i.format} ${i.isWishlist}`;
    lists.set(key, [...(lists.get(key) ?? []), facts(i)]);
  }
  const found = [];
  for (const list of lists.values()) {
    // The best described first, so that one with only a title joins those rather than keeping them apart.
    const known = (f) => ['creator', 'year', 'release', 'barcode', 'catalog'].filter((k) => f[k]).length;
    const groups = [];
    for (const f of list.sort((a, b) => known(b) - known(a))) {
      const group = groups.find((g) => g.every((other) => alike(f, other)));
      if (group) group.push(f); else groups.push([f]);
    }
    found.push(...groups.filter((g) => g.length > 1).map((g) => g.map((f) => f.item).sort((a, b) => a.dateAdded.localeCompare(b.dateAdded))));
  }
  return found.sort(([a], [b]) => a.isWishlist - b.isWishlist || FORMAT_KEYS.indexOf(a.format) - FORMAT_KEYS.indexOf(b.format) || SORTS.title.cmp(a, b));
}

/** Names a group, to remember that its items aren't the same. */
export const groupKey = (group) => group.map((i) => i.id).sort().join(' ');

/**
 * How a group can become one item: as `copies` when you may own several, and as `single` when it's one thing entered
 * twice. Something you want or downloaded has no copies; something with several already can't be a single one.
 */
export function waysToMerge(group) {
  const countable = group.every((i) => !i.isWishlist && !isDigital(i.format));
  return { copies: countable, single: !countable || group.every((i) => quantity(i) === 1), total: group.reduce((n, i) => n + quantity(i), 0) };
}

const FILLED = ['artist', 'label', 'catalogNumber', 'barcode', 'genre', 'tracks', 'year', 'discogsID', 'steamID', 'pressing', 'vinylColor'];
const richness = (i) => (i.hasArtwork ? 100 : 0) + (i.discogsID ? 10 : 0) + FILLED.filter((f) => i[f]).length;
const joined = (texts, separator) => [...new Map(texts.map((t) => t.trim()).filter(Boolean).map((t) => [t.toLowerCase(), t])).values()].join(separator);

/**
 * Makes one item of a group: {keep: the item that stays, changes: what it takes over from the others, gone: their ids}.
 * The one with a cover and the most details stays. Its own details win; the others only fill in what it lacks.
 */
export function mergeOf(group, { single = false } = {}) {
  const keep = group.reduce((best, i) => (richness(i) > richness(best) ? i : best));
  const others = group.filter((i) => i !== keep);
  const next = { ...keep };
  const first = (read) => [keep, ...others].find(read);
  for (const f of FILLED) if (single || f !== 'vinylColor') next[f] = first((i) => i[f])?.[f] ?? keep[f];
  next.extras = joinExtras([keep, ...others]);
  next.rating = first((i) => i.rating)?.rating ?? 0;
  next.isFavorite = group.some((i) => i.isFavorite);
  next.playMinutes = Math.max(...group.map((i) => i.playMinutes));
  next.dlc = joined([keep, ...others].flatMap(dlcList), '\n');
  if (single) {
    for (const f of ['condition', 'sleeveCondition']) next[f] = first((i) => i[f] !== 'unknown')?.[f] ?? 'unknown';
    const noted = first((i) => i.originality);
    if (noted) Object.assign(next, { originality: noted.originality, mods: noted.mods });
    next.location = first((i) => i.location)?.location ?? '';
    next.notes = joined([keep, ...others].map((i) => i.notes), '\n\n');
    next.pricePaid = first((i) => i.pricePaid != null)?.pricePaid ?? null;
    const valued = first((i) => i.value != null);
    if (valued) Object.assign(next, { value: valued.value, valued: valued.valued });
    next.dateAdded = group.map((i) => i.dateAdded).sort()[0];
  }
  for (const i of others) for (const c of single ? extraCopies(i) : copiesOf(i)) Object.assign(next, withCopy(next, c));
  return { keep, changes: Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== keep[k])), gone: others.map((i) => i.id) };
}

/**
 * What you already have of something that's being typed in: {same: in that format, other: in another one, wanted: on the wishlist}.
 * Unlike above, any edition counts. Only films tell remakes apart by their year.
 */
export function alreadyHere(typed, items) {
  const f = facts({ discogsID: null, steamID: null, barcode: '', catalogNumber: '', artist: '', year: null, ...typed });
  const kind = kindOf(typed.format);
  const found = !f.title ? [] : items.filter((i) => kindOf(i.format) === kind && nameKey(i.title) === f.title
    && !differ(creatorKey(i), f.creator) && !(kind === 'video' && differ(i.year, f.year)));
  const owned = found.filter((i) => !i.isWishlist);
  return { same: owned.filter((i) => i.format === typed.format), other: owned.filter((i) => i.format !== typed.format), wanted: found.filter((i) => i.isWishlist) };
}

/** What tells one listing from another: '1977 · Warner Bros. · NM · Den'. */
export const describe = (i) => [i.year, i.label, i.catalogNumber, ...new Set(copiesOf(i).flatMap((c) => [CONDITIONS[c.condition].short, originalityText(i.format, c), c.location]))].filter(Boolean).join(' · ');
