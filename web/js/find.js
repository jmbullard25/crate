// Finds what you're adding, whatever it is: music at Discogs (through your own server, with your token) or else Apple Music and MusicBrainz,
// films and series at Wikipedia, games in LaunchBox's list (your server keeps it, see boxes.js), hardware among Crate's own drawings.
import { fromDiscogs, fromMusicBrainz, ownConsole } from './barcode.js';
import { searchGames } from './boxes.js';
import { appleAlbums, discogs, mb, plainTitle, wiki, wikiThumb } from './covers.js';
import { nameKey } from './duplicates.js';
import { findGear } from './gear.js';
import { FORMATS, kindOf } from './model.js';
import { sync } from './sync.js';

/** What there is to look among, by the name each has in the search. */
export const SHELVES = { music: 'Music', video: 'Films & TV', game: 'Games', hardware: 'Hardware' };
/** The shelf a format is on. */
export const shelfOf = (format) => (format === 'gameHardware' ? 'hardware' : kindOf(format) === 'other' ? 'music' : kindOf(format));
export const formatsOf = (shelf) => Object.keys(FORMATS).filter((f) => f !== 'other' && shelfOf(f) === shelf);

const FORMAT_WORDS = [['uhd', '4k(?: ultra hd| uhd| blu-?ray)?|ultra hd|uhd'], ['bluRay', 'blu-?rays?'], ['hdDVD', 'hd[ -]?dvd'], ['dvd', 'dvds?'], ['vhs', 'vhs'], ['betamax', 'betamax'],
  ['laserDisc', 'laser ?discs?'], ['vinyl', 'vinyl|lps?'], ['cassette', 'cassettes?'], ['eightTrack', '8[ -]tracks?'], ['miniDisc', 'mini ?discs?'], ['cd', 'cds?']];
/** "jurassic park dvd" → {text: 'jurassic park', format: 'dvd'}: a format at the end says which one you mean. */
export function readQuery(query) {
  const text = query.trim().replace(/\s+/g, ' ');
  for (const [format, words] of FORMAT_WORDS) {
    const m = text.match(new RegExp(`^(.+?)[ ,]+(?:on )?(?:${words})$`, 'i'));
    if (m) return { text: m[1], format };
  }
  return { text, format: null };
}

// ---------- music ----------

/**
 * One row for each album in each format, in the order they came, with its `versions`: the exact pressings, those most people have first.
 * `more` are the albums of an artist by the name that was typed, most owned first. If that's who was meant, those lead: the ones whose
 * versions didn't fit in the results come without a format, and versionsOf looks them up.
 */
export function albums(results, more = [], format = null) {
  const rows = new Map();
  for (const r of results) {
    const match = fromDiscogs(r);
    if (match.fields.format === 'other' || !match.fields.title) continue; // downloads
    const key = `${r.master || `${nameKey(match.fields.artist)}/${nameKey(match.fields.title)}`} ${match.fields.format}`;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push({ ...match, of: r.master, have: r.have ?? 0 });
  }
  const found = [...rows.values()].map((all) => {
    const versions = all.sort((a, b) => b.have - a.have), [best] = versions;
    if (versions.length === 1) return { ...best, versions };
    // Which of them is yours isn't known, so nothing that only one of them has. The year is when it first came out like this.
    const years = versions.map((v) => v.fields.year).filter(Boolean);
    return { ...best, versions, coverOf: best.fields.discogsID,
      fields: { ...best.fields, year: years.length ? Math.min(...years) : null, label: '', catalogNumber: '', discogsID: null } };
  });
  // A band can be called what a far better known album is.
  if (!more.length || more[0].have < Math.max(0, ...results.map((r) => r.have ?? 0))) return found;
  const theirs = more.flatMap((r) => {
    const here = found.filter((m) => m.of === r.master);
    const m = fromDiscogs(r);
    return here.length ? here : [{ ...m, master: r.master, fields: { ...m.fields, format, discogsID: null } }];
  });
  return [...theirs, ...found.filter((m) => !theirs.includes(m))].map((m) => ({ ...m, byArtist: true }));
}

/** One of those albums in a format, with its versions and a cover; or as it is, when Discogs doesn't have it like that. */
export async function versionsOf(album, format) {
  const { artist, title } = album.fields, asked = { ...album, fields: { ...album.fields, format } };
  try {
    const { results } = await discogs.search(`${artist} ${title}`, format);
    return albums(results.filter((r) => r.master === album.master)).find((m) => m.fields.format === format) ?? asked;
  } catch { return asked; }
}

const fromApple = (a) => {
  const size = (n) => a.artworkUrl100.replace(/\/100x100bb\.(\w+)$/, `/${n}x${n}bb.$1`);
  return { source: 'Apple Music', thumb: size(200), art: { thumb: size(600), full: size(1200) }, genres: [a.primaryGenreName].filter(Boolean),
    fields: { title: a.collectionName.replace(/\s+-\s+(EP|Single)$/i, ''), artist: a.artistName, format: null, year: parseInt(a.releaseDate, 10) || null } };
};

async function searchMusic(text, format) {
  if (await discogs.connected()) {
    try {
      const look = async (q) => { const { results, albums: more } = await discogs.search(q, format); return albums(results, more, format); };
      const found = await look(text);
      if (found.length) return found;
      // Discogs wants it spelled right. Apple doesn't, and so knows what was meant.
      const [meant] = await appleAlbums(text).catch(() => []);
      return meant ? await look(`${meant.artistName} ${plainTitle(meant.collectionName)}`) : [];
    } catch { /* an older server, or Discogs is busy */ }
  }
  try {
    return (await appleAlbums(text)).map(fromApple).map((m) => ({ ...m, fields: { ...m.fields, format } }));
  } catch { // on iPhones Apple sends these to its Music app
    const { releases = [] } = await mb('release', { query: text, limit: '25' }, 2);
    return releases.map(fromMusicBrainz).filter((m) => !format || m.fields.format === format);
  }
}

// ---------- films and series ----------

/** An article at Wikipedia → what the Add form needs, or null when it's about something else. */
export function fromArticle({ title, description = '', thumbnail }) {
  const [what] = description.split(/ (?:directed )?by /i); // what comes after it is a name
  if (/\b(director|actor|actress|producer|critic|soundtrack|score|album|song|novel|character|franchise|trilogy|episodes?|season|studio|festival|company|upcoming)\b/i.test(what) || /\bfilm series\b/i.test(what) || /^(List|Index|Outline) of\b/.test(title)) return null;
  const film = /\b(film|movie)\b/i.test(what), series = /\b(television|tv|web|streaming|anime)\b.*\b(series|show|special|drama|program(me)?)\b|\b(sitcom|miniseries)\b/i.test(what);
  if (!film && !series) return null;
  const year = Number(description.match(/\b(18[89]\d|19\d\d|20\d\d)\b/)?.[1] ?? title.match(/\((\d{4})\b[^)]*\)$/)?.[1]) || null;
  const by = film ? description.match(/ by (.+)$/i)?.[1].trim() ?? '' : '';
  const image = thumbnail?.source;
  return {
    source: 'Wikipedia', thumb: image && wikiThumb(image), art: image && { thumb: wikiThumb(image), full: image }, genres: [], series: !film,
    fields: { title: title.replace(/\s*\([^)]*\b(film|movie|series|miniseries|TV|show|sitcom)\b[^)]*\)$/i, ''), artist: by, format: null, year },
  };
}

async function searchFilms(text, format) {
  const ask = (query) => wiki('en.wikipedia.org', { generator: 'search', gsrsearch: query, gsrlimit: '20', prop: 'pageimages|description', piprop: 'thumbnail', pithumbsize: '960', pilicense: 'any', pilimit: '20' });
  const [films, series] = await Promise.allSettled([ask(`${text} film`), ask(`${text} television series`)]);
  if (films.status === 'rejected' && series.status === 'rejected') throw films.reason;
  const seen = new Set();
  return [films, series].flatMap((r) => r.value ?? []).filter((p) => !seen.has(p.title) && seen.add(p.title)).map(fromArticle).filter(Boolean)
    .map((m) => ({ ...m, fields: { ...m.fields, format } }));
}

// ---------- all of them ----------

/** How well something fits what was typed: 0 it's called exactly that, 0.5 it's by or for that, 1 every word is in there, 2 some other way, a misspelling perhaps. */
export function fitOf({ fields: { title, artist } }, text) {
  const want = nameKey(text), name = nameKey(title), by = nameKey(artist);
  if ([name, `${name} ${by}`, `${by} ${name}`].includes(want)) return 0;
  if (by === want) return 0.5;
  const has = `${name} ${by}`.split(' ');
  return want.split(' ').every((w, i, all) => has.some((h) => h === w || (i === all.length - 1 && h.startsWith(w)))) ? 1 : 2;
}
/** The best first, otherwise as they came. */
export const byFit = (found, text) => found.map((m) => ({ m, fit: fitOf(m, text) })).sort((a, b) => a.fit - b.fit).map((x) => x.m);

/** Whether a shelf can be searched here: the list of games is on your server. */
export const canSearch = (shelf) => shelf !== 'game' || sync.connected;

/**
 * Looks on one shelf. Gives [{source, thumb, fields: {title, artist, year, format, …}, …}], where a format of null is for you to say;
 * a game has `game` and hardware `gear`, what boxes.js and gear.js call it. Or 'later' while the server is still getting the list of games.
 */
export async function searchShelf(shelf, query, { console = '', items = [], digital = false } = {}) {
  const { text, format } = readQuery(query);
  const hint = format && shelfOf(format) === shelf ? format : null;
  if (format && !hint) return []; // "… dvd" isn't a record
  if (shelf === 'music') { const found = await searchMusic(text, hint); return found[0]?.byArtist ? found : byFit(found, text); }
  if (shelf === 'video') return byFit(await searchFilms(text, hint), text);
  if (shelf === 'hardware') {
    return findGear('console', text).flatMap((g) => g.entries).map((gear) => ({ source: 'Crate', gear, genres: [],
      fields: { title: gear.title, artist: gear.console ? ownConsole(gear.console, items) : '', format: 'gameHardware', year: null } }));
  }
  const games = await searchGames(text, console, items);
  return games === 'later' ? games : games.map((game) => ({ source: 'LaunchBox', game, genres: [],
    fields: { title: game.title, artist: game.artist, year: game.year ?? null, format: digital ? 'digitalGame' : 'videoGame' } }));
}

/** Which shelves to show, best first, given {shelf: [found]}: one where nothing really fits stays away when another has it. */
export function ranked(found, query, first = 'music') {
  const { text } = readQuery(query), order = [first, ...Object.keys(SHELVES).filter((s) => s !== first)];
  const best = order.filter((s) => found[s]?.length).map((shelf) => ({ shelf, fit: Math.min(...found[shelf].map((m) => fitOf(m, text))) }));
  const good = best.some((b) => b.fit < 2);
  return best.filter((b) => !good || b.fit < 2).sort((a, b) => a.fit - b.fit).map((b) => b.shelf);
}
