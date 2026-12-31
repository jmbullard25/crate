// Cover art from keyless sources (the Mac app uses the same ones, except Apple Music):
//   music    → MusicBrainz + Cover Art Archive (exact pressing via the Discogs ID when known), and Apple Music
//              or Discogs itself, through your own Crate server, once it has your Discogs token
//   film     → Wikipedia
//   games    → Steam for games imported from there (through your own server), libretro-thumbnails box art, LaunchBox (also through
//              your server), then Wikipedia
//   hardware → Wikimedia Commons photos and Wikipedia, searched several ways at once and ranked together
import { consoleIn } from './barcode.js';
import { frontCover, searchGames } from './boxes.js';
import { FORMATS, isPlayed } from './model.js';
import { sync } from './sync.js';

const isVideo = (f) => !!FORMATS[f]?.video;

// ---------- pacing (MusicBrainz allows ~1 request/second) ----------
const nextSlot = new Map();
async function pace(host, ms) {
  const now = Date.now();
  const at = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, at + ms);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

// Apple counts searches per minute, so a few in a row are fine until the minute's share is used.
let appleCalls = [];
async function paceApple() {
  const now = Date.now();
  appleCalls = appleCalls.filter((t) => t > now - 60_000);
  const at = appleCalls.length < 18 ? now : Math.max(now, appleCalls.at(-18) + 60_000);
  appleCalls.push(at);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

export async function getJSON(url, tries = 6) {
  for (let attempt = 0; attempt < tries; attempt++) {
    const res = await fetch(url);
    if (res.status === 429 || res.status === 503) { await new Promise((r) => setTimeout(r, 1500 + attempt * 1000)); continue; }
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.json();
  }
  throw new Error('Too many requests');
}

// ---------- text helpers ----------
export function words(s) {
  return String(s ?? '').toLowerCase().replace(/&/g, ' and ').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter((w) => w && !['the', 'a', 'an'].includes(w));
}
export const lucene = (s) => String(s).replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&');
const filmTitle = (t) => t.replace(/^\d{3}\s+/, '').replace(/\s*\((VHS|DVD|Blu-ray|Widescreen|Full Screen)\)/gi, '');
export function defaultQuery(item) {
  if (isPlayed(item.format)) return item.title.replace(/\s*\[.*?\]/g, '');
  if (item.format === 'gameHardware') return hardwarePlan(item).text;
  if (isVideo(item.format) || !item.artist) return item.title;
  return `${item.artist} ${item.title}`;
}

// ---------- Discogs, through the Crate server ----------
let discogsOn = null; // null until asked
const DISCOGS_NAMES = { vinyl: 'Vinyl', cassette: 'Cassette', cd: 'CD', eightTrack: '8-Track Cartridge', miniDisc: 'Minidisc', reelToReel: 'Reel-To-Reel', dcc: 'DCC' };
export const discogs = {
  async connected() {
    if (!sync.connected) return false;
    if (discogsOn == null) {
      try { discogsOn = (await (await sync.request('discogs')).json()).connected; } catch { return false; } // older server, or offline
    }
    return discogsOn;
  },
  async setToken(token) {
    const options = token ? { method: 'PUT', body: JSON.stringify({ token }) } : { method: 'DELETE' };
    discogsOn = (await (await sync.request('discogs', options)).json()).connected;
  },
  /** Releases that fit some words, in one format or any, as Discogs describes them: {results, albums}, see fromDiscogs and find.js. */
  async search(text, format) {
    const query = new URLSearchParams({ q: text.slice(0, 200), ...(DISCOGS_NAMES[format] && { format: DISCOGS_NAMES[format] }) });
    return (await sync.request(`discogs/search?${query}`)).json();
  },
  async tracks(id) {
    const { tracks = [], url } = await (await sync.request(`discogs/release/${id}`)).json();
    return { tracks, url };
  },
  /** What the records in a sleeve are pressed on, a line for each kind: '2 × LP, Album · Blue Translucent'. An older server doesn't say how many. */
  async pressing(id) {
    const { formats } = await (await sync.request(`discogs/release/${id}`)).json();
    if (!formats) throw new Error('older server');
    const lines = formats.filter((f) => f.name === 'Vinyl').map(({ qty, text, descriptions }) =>
      `${qty == null ? '' : `${parseInt(qty, 10) || 1} × `}${descriptions.join(', ') || 'Vinyl'}${text ? ` · ${text}` : ''}`);
    return lines.join('\n') || '1 × Vinyl';
  },
  async covers(id) {
    const { images, url } = await (await sync.request(`discogs/release/${id}`)).json();
    return images.slice(0, 8).map((img, n) => ({ id: `dg-${id}-${n}`, thumb: img.thumb, path: `discogs/release/${id}/image/${n}`, link: url,
      source: 'Discogs', detail: `Your pressing${img.type === 'primary' ? ' · Main image' : ''}` }));
  },
  /** Other pressings of the same album on vinyl, the ones called gatefolds first: [id]. */
  async pressings(id) { return (await (await sync.request(`discogs/release/${id}/pressings`)).json()).pressings; },
  /** The same photos to look through: {gatefold: whether Discogs calls it one, photos: [{key, thumb, path, w, h, main}]}. An older server gives them no keys. */
  async pictures(id) {
    const { images, gatefold = false } = await (await sync.request(`discogs/release/${id}`)).json();
    return { gatefold, photos: images.flatMap((img, n) => (img.key ? { key: img.key, thumb: img.thumb, path: `discogs/release/${id}/image/${n}`,
      w: img.width || 1, h: img.height || 1, main: img.type === 'primary' } : [])) };
  },
};

// ---------- music ----------
export async function mb(path, params, tries) {
  await pace('mb', 1100);
  const q = new URLSearchParams({ ...params, fmt: 'json' });
  return getJSON(`https://musicbrainz.org/ws/2/${path}?${q}`, tries);
}

async function musicExact(discogsID) {
  const json = await mb('url', { resource: `https://www.discogs.com/release/${discogsID}`, inc: 'release-rels' });
  const out = [];
  for (const rel of (json.relations ?? []).slice(0, 2)) {
    const r = rel.release;
    if (!r?.id) continue;
    let caa;
    try { caa = await getJSON(`https://coverartarchive.org/release/${r.id}`); } catch { continue; }
    const imgs = [...(caa.images ?? [])].sort((a, b) => (b.front ? 1 : 0) - (a.front ? 1 : 0)).slice(0, 4);
    for (const img of imgs) {
      const t = img.thumbnails ?? {};
      const thumb = (t['500'] ?? t.large ?? img.image)?.replace('http://', 'https://');
      const full = (t['1200'] ?? img.image)?.replace('http://', 'https://');
      if (!thumb) continue;
      out.push({ id: thumb, thumb, full, source: 'Your pressing',
        detail: [img.types?.[0] ?? 'Image', (r.date ?? '').slice(0, 4), r.country ?? ''].filter(Boolean).join(' · ') });
    }
  }
  return out;
}

async function releaseGroups(query) {
  const json = await mb('release-group', { query, limit: '12' });
  return (json['release-groups'] ?? []).filter((rg) => (rg.score ?? 100) >= 60).map((rg) => {
    const artist = (rg['artist-credit'] ?? []).map((c) => (c.name ?? '') + (c.joinphrase ?? '')).join('');
    return {
      id: `rg-${rg.id}`,
      thumb: `https://coverartarchive.org/release-group/${rg.id}/front-500`,
      full: `https://coverartarchive.org/release-group/${rg.id}/front-1200`,
      source: 'MusicBrainz',
      detail: [rg.title, artist, (rg['first-release-date'] ?? '').slice(0, 4), rg['primary-type'] ?? ''].filter(Boolean).join(' · '),
      _title: rg.title, _type: rg['primary-type'], _year: parseInt(rg['first-release-date'], 10) || 9999,
    };
  });
}

async function musicSearch(item) {
  const various = !item.artist || item.artist.toLowerCase() === 'various';
  const q = various ? `releasegroup:"${lucene(item.title)}"`
    : `releasegroup:"${lucene(item.title)}" AND artist:"${lucene(item.artist)}"`;
  const found = await releaseGroups(q);
  if (!found.length) return releaseGroups(lucene(`${item.artist} ${item.title}`));
  // Best guess first: exact title, studio album, year closest to the item's (or the original release).
  const want = words(item.title).join('');
  const rank = (c) => [words(c._title).join('') === want ? 0 : 1, c._type === 'Album' ? 0 : 1,
    item.year ? Math.abs(item.year - c._year) : c._year];
  return found.map((c, i) => ({ c, i, r: rank(c) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2] || a.i - b.i).map((x) => x.c);
}

// "Traveller (Deluxe Edition)" and "Traveller" are the same album for finding a cover.
export const plainTitle = (t) => String(t).replace(/\s*[([].*?[)\]]/g, '').trim() || String(t);
const baseTitle = (t) => words(plainTitle(t)).join('');

/** How well a search result fits the item: 0 same title, 1 same album in another edition, null for something else. */
export function musicMatch(item, title, artist) {
  const various = !item.artist || /^various\b/i.test(item.artist);
  if (!various) {
    // Credits differ between sites: "Bing Crosby, Danny Kaye And Peggy Lee" can be just "Bing Crosby", and
    // "An Evening With Silk Sonic" is filed under Bruno Mars, so the artist's name in the title counts too.
    const names = (s) => words(s).filter((w) => w !== 'and');
    const want = new Set(names(item.artist)), credit = names(artist), have = new Set([...credit, ...names(title)]);
    const shared = [...want].filter((w) => have.has(w)).length;
    if (shared < want.size / 2 && !(credit.length > 1 && credit.every((w) => want.has(w)))) return null;
  }
  // Spelled differently, same album: "Snow Angel - EP", "Vol. 1" for "Volume 1", "Alan Jackson: Greatest Hits".
  const tidy = (t) => {
    t = String(t).replace(/\s+-\s+(EP|Single)$/i, '').replace(/\bvol(ume)?\b\.?/gi, 'vol');
    const [first, ...rest] = t.split(/:\s+/);
    return rest.length && words(first).join('') === words(item.artist).join('') ? rest.join(': ') : t;
  };
  const a = tidy(title), b = tidy(item.title);
  if (words(a).join('') === words(b).join('')) return 0;
  return baseTitle(a) === baseTitle(b) ? 1 : null;
}

async function apple(mine, path, params) {
  await paceApple(); // about 20 a minute
  // On iPhones Apple sends these to its Music app instead of answering, so your server asks when there is one.
  if (sync.connected) {
    try { return (await (await sync.request(`apple-music?${new URLSearchParams(mine)}`)).json()).results ?? []; } catch { /* ask directly */ }
  }
  return (await getJSON(`https://itunes.apple.com/${path}?${new URLSearchParams(params)}`)).results ?? [];
}
export const appleAlbums = async (term) => (await apple({ term }, 'search', { term, media: 'music', entity: 'album', limit: '25' }))
  .filter((a) => a.artworkUrl100);
export const appleSongs = async (album) => (await apple({ album }, 'lookup', { id: album, entity: 'song', limit: '200' }))
  .filter((s) => s.kind === 'song');

/** Apple's albums that are this item, best match first. */
export async function appleMatches(item) {
  const matching = (albums) => albums.map((a, i) => ({ a, i, m: musicMatch(item, a.collectionName, a.artistName) }))
    .filter((x) => x.m != null).sort((x, y) => x.m - y.m || x.i - y.i).map((x) => x.a);
  const found = matching(await appleAlbums(defaultQuery(item)));
  // "(25th Anniversary Edition)" can hide the album from the search, so try once without it.
  const plain = defaultQuery({ ...item, title: plainTitle(item.title) });
  return found.length || plain === defaultQuery(item) ? found : matching(await appleAlbums(plain));
}

async function appleMusic(item, custom) {
  const found = await (custom != null ? appleAlbums(custom) : appleMatches(item));
  return found.slice(0, 6).map((a) => {
    const size = (n) => a.artworkUrl100.replace(/\/100x100bb\.(\w+)$/, `/${n}x${n}bb.$1`);
    return { id: `am-${a.collectionId}`, thumb: size(400), full: size(1200), source: 'Apple Music',
      detail: [a.collectionName, a.artistName, (a.releaseDate ?? '').slice(0, 4)].filter(Boolean).join(' · ') };
  });
}

// ---------- Wikipedia / Commons ----------
// Wikimedia only serves certain widths, and rounds up what it's asked for.
export const wikiThumb = (url) => url.replace(/\/\d+px-(?=[^/]*$)/, '/330px-');

// Wikimedia also says "too busy" inside a normal answer.
export async function wiki(site, params) {
  for (let attempt = 0; ; attempt++) {
    await pace('wiki', 150);
    const json = await getJSON(`https://${site}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params })}`, 3);
    if (!json.error) return Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index);
    if (attempt) throw new Error(json.error.info);
    await new Promise((r) => setTimeout(r, 1500));
  }
}

async function wikipedia(query, { preferFilm = false } = {}) {
  const pages = await wiki('en.wikipedia.org', { generator: 'search', gsrsearch: query, gsrlimit: '10',
    prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '960', pilicense: 'any' });
  let out = pages
    .filter((p) => p.thumbnail && !/\.svg$/i.test(p.pageimage ?? ''))
    .map((p) => ({ id: `wp-${p.title}`, thumb: wikiThumb(p.thumbnail.source), full: p.thumbnail.source,
      source: 'Wikipedia', detail: p.title, _file: p.pageimage }));
  if (preferFilm) {
    const other = /\((soundtrack|album|song|novel|.*TV series|.*video game|musical|book|comics)/i;
    out = [...out.filter((c) => !other.test(c.detail)), ...out.filter((c) => other.test(c.detail))];
  }
  return out;
}

async function commons(query) {
  const pages = await wiki('commons.wikimedia.org', { generator: 'search', gsrsearch: `${query} filetype:bitmap`,
    gsrnamespace: '6', gsrlimit: '30', prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '960' });
  return pages.flatMap((p) => {
    const info = p.imageinfo?.[0];
    if (!info?.thumburl || Math.max(info.width, info.height) < 300) return [];
    const file = p.title.replace(/^File:/, '');
    return [{ id: `wc-${p.title}`, thumb: wikiThumb(info.thumburl), full: info.thumburl,
      source: 'Wikimedia Commons', detail: file.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '), _file: file.replace(/ /g, '_') }];
  });
}

// ---------- consoles and accessories ----------
const MAKERS = new Set(['nintendo', 'sony', 'microsoft', 'sega', 'atari', 'famicom']);
const COLORS = new Set(('black white gray grey silver gold red blue green yellow orange pink purple violet teal turquoise lime '
  + 'grape indigo crimson cobalt platinum bronze brown clear transparent').split(' '));
const ACCESSORY = new Set(('controller controllers gamepad joystick remote wiimote nunchuk zapper gun advantage max adapter converter cable cord '
  + 'charger dock stand pak pack card camera kinect board wheel guitar drums keyboard mouse multitap genie gameshark sensor joycon joycons '
  + 'dualshock dualsense sixaxis headset microphone mic battery stylus pedal mat fernbedienung manette mando').split(' '));
// Selling words that describe an item without helping to find a photo of it.
const FILLER = new Set(('console system video game games special limited edition bundle deluxe digital official original oem genuine '
  + 'wireless wired full hd 4k 1080p 720p device compatible for to with and of in by new used complete boxed box set version model').split(' '));
// A different model of the same console: "Wii Mini" isn't a Wii unless the item says so.
const MODELS = new Set('mini slim lite pocket classic pro oled micro light sp xl portable elite super'.split(' '));
const OFF_TOPIC = new Set(('motherboard mainboard motherboards pcb circuit internals inside innenleben chip cpu gpu logo screenshot screenshots mockup '
  + 'cartridge manual teardown disassembled deconstruction repair release event playing player people woman man girl kids store shop museum exhibition '
  + 'comparison compared comparision vs tattoo cake costume shirt wallet poster person hands booth scan collection museo devkit').split(' '));
const NOT_FRONT = new Set('back rear bottom underside side verso hinten trasera br bl'.split(' '));

/** Words of a title or file name, with "N64JungleGreen" and "Quick Shot" written the usual way. */
const hardwareWords = (s) => words(String(s).replace(/Dual(?=S(hock|ense))/g, 'dual').replace(/([a-z\d])([A-Z][a-z])/g, '$1 $2').replace(/dual (?=s(hock|ense))/gi, 'dual').replace(/joy-?con/gi, 'joycon').replace(/quick\s?shot/gi, 'quickshot')
  .replace(/wii ?motes?\b/gi, 'wii remote').replace(/\b(controller|console|remote|joycon)s\b/gi, '$1'));

/** What to look for: "Funtastic Jungle Green Nintendo 64 System" is a Nintendo 64, funtastic, jungle and green. */
export function hardwarePlan({ title, artist = '' }) {
  // "[Black]" or "[Pokemon Special Edition]" says which one it is, but a long list is only what came in the box.
  const useful = (s) => hardwareWords(s.replace(/\b\d+\s?(gb|tb)\b/gi, '')).filter((w) => !FILLER.has(w));
  const inside = [...title.matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1]).filter((s) => useful(s).length && useful(s).length <= 3);
  const main = title.replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/(\S.*?)\s+(?:for|compatible with)\s.*$/i, '$1');
  const all = [...new Set([...useful(main), ...inside.flatMap(useful)])];
  const kind = all.find((w) => ACCESSORY.has(w)) ?? null;
  const named = consoleIn(hardwareWords(main).join(' '));
  const platform = (named ?? consoleIn(artist.toLowerCase()))?.[0] ?? null;
  const own = new Set(hardwareWords(platform ?? ''));
  const numbers = (w) => /^\d+$/.test(w);
  const details = all.filter((w) => w !== kind && !own.has(w) && consoleIn(w)?.[0] !== platform && !MAKERS.has(w) && (!numbers(w) || !platform));

  const searches = [];
  if (kind) {
    const run = all.filter((w) => !numbers(w) || own.has(w));
    searches.push(run, run.slice(0, -1), run.slice(1), run.filter((w) => !COLORS.has(w)), platform ? [platform, kind] : []);
  } else if (platform) {
    if (details.length) searches.push([platform, ...details]);
    if (details.length > 1) searches.push(...details.slice(0, 3).map((w) => [platform, w]));
    searches.push([platform, 'console']);
  } else {
    searches.push(all, all.slice(0, -1), all.slice(0, 2));
  }
  const clean = (list) => [...new Set(list.map((q) => q.join(' ').toLowerCase()))].filter((q) => q.includes(' ') || q === all.join(' ') || !all.length);
  const text = `${main} ${inside.join(' ')}`.replace(/\b\d+\s?(GB|TB)\b/gi, '').replace(/\b(Console|System)\b/gi, '').replace(/\s+/g, ' ').trim();
  if (!all.length) searches.splice(0, Infinity, [title]);
  return { text: text || title, platform, kind, details, searches: clean(searches).slice(0, 5) };
}

/** How well a photo's name fits, higher is better; null when it's of something else. */
export function hardwareScore({ platform, kind, details }, name) {
  const have = new Set(hardwareWords(name.replace(/\.\w+$/, '')));
  const hits = details.filter((w) => have.has(w) || (w === 'pokemon' && have.has('pikachu'))).length;
  const samePlatform = platform && consoleIn([...have].join(' '))?.[0] === platform;
  // What came with it isn't what the photo is of: "Wii console (black, with Wii Remote and Nunchuk)".
  const subject = hardwareWords(name.replace(/\.\w+$/, '').replace(/\bwith\b.*$/i, ''));
  const sameKind = kind && (subject.includes(kind) || (kind === 'controller' && subject.includes('gamepad')));
  if (platform ? !samePlatform && hits < 2 : hits < Math.min(2, details.length)) return null;
  if (kind && !sameKind && !hits) return null;
  let score = hits * 3 + (samePlatform ? 2 : 0) + (sameKind ? 4 : 0);
  if (!kind && (have.has('console') || have.has('set'))) score += 2;
  if (have.has('fl') || have.has('front')) score += 1;
  const asked = new Set([...details, kind, ...hardwareWords(platform ?? '')]);
  let others = 0;
  for (const w of new Set(subject)) {
    if (asked.has(w)) continue;
    if (OFF_TOPIC.has(w)) score -= 6;
    else if (NOT_FRONT.has(w) || MODELS.has(w)) score -= 3;
    else if (ACCESSORY.has(w)) score -= 2;
    else if (COLORS.has(w)) score -= details.some((d) => COLORS.has(d)) ? 3 : 1;
    else if (/^[a-z]{3,}$/.test(w) && !MAKERS.has(w) && !FILLER.has(w) && !'entertainment front'.includes(w)) others++;
  }
  return score - Math.min(1.5, others * 0.3);
}

/** Keeps the photos that fit, best first, without the same shot over and over. */
export function rankHardware(plan, photos) {
  const seen = new Set(), alike = new Map();
  return photos.map((c, i) => ({ c, i, score: hardwareScore(plan, c._file && c.source === 'Wikipedia' ? `${c.detail} ${c._file}` : c.detail) }))
    .filter((x) => x.score != null && x.score > -3)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .filter(({ c }) => {
      const file = (c._file ?? c.id).replace(/\.\w+$/, '').toLowerCase(); // often there as both PNG and JPEG
      const series = file.replace(/\(.*$/, '').replace(/[^a-z]/g, '');
      if (seen.has(file) || (alike.get(series) ?? 0) >= 2) return false;
      seen.add(file); alike.set(series, (alike.get(series) ?? 0) + 1);
      return true;
    }).slice(0, 18).map((x) => x.c);
}

async function hardware(item, custom, safe) {
  const plan = hardwarePlan(custom != null ? { title: custom } : item);
  const [article, exact, ...rest] = await Promise.all([
    safe(wikipedia(plan.kind ? plan.searches[0] : plan.platform ?? plan.text), 'Wikipedia'),
    ...plan.searches.map((q) => safe(commons(q), 'Wikimedia Commons')),
  ]);
  const found = rankHardware(plan, [...(exact ?? []), ...article.filter((c) => !/^List of /.test(c.detail)), ...rest.flat()]);
  // Your own words are shown what they find, even if it doesn't look like a console.
  return found.length || custom == null ? found : (exact ?? []).slice(0, 12);
}

// ---------- libretro ----------
const LIBRETRO = [
  ['commodore 64', 'Commodore - 64'], // before the Nintendo 64
  ['snes', 'Nintendo - Super Nintendo Entertainment System'], ['super nintendo', 'Nintendo - Super Nintendo Entertainment System'],
  ['nes', 'Nintendo - Nintendo Entertainment System'], ['entertainment system', 'Nintendo - Nintendo Entertainment System'],
  ['64', 'Nintendo - Nintendo 64'], ['gamecube', 'Nintendo - GameCube'], ['wii u', 'Nintendo - Wii U'], ['wii', 'Nintendo - Wii'],
  ['game boy advance', 'Nintendo - Game Boy Advance'], ['game boy color', 'Nintendo - Game Boy Color'], ['game boy', 'Nintendo - Game Boy'],
  ['3ds', 'Nintendo - Nintendo 3DS'], ['ds', 'Nintendo - Nintendo DS'],
  ['playstation 4', 'Sony - PlayStation 4'], ['playstation 3', 'Sony - PlayStation 3'], ['playstation 2', 'Sony - PlayStation 2'],
  ['psp', 'Sony - PlayStation Portable'], ['playstation', 'Sony - PlayStation'],
  ['xbox 360', 'Microsoft - Xbox 360'], ['xbox', 'Microsoft - Xbox'],
  ['genesis', 'Sega - Mega Drive - Genesis'], ['dreamcast', 'Sega - Dreamcast'], ['saturn', 'Sega - Saturn'],
  ['master system', 'Sega - Master System - Mark III'], ['game gear', 'Sega - Game Gear'], ['atari 2600', 'Atari - 2600'],
];
const libretroSystem = (platform) => {
  const p = String(platform).toLowerCase().replace('nintendo ', '');
  return LIBRETRO.find(([k]) => p.includes(k))?.[1];
};
const listings = new Map();
async function libretroNames(system) {
  if (!listings.has(system)) {
    listings.set(system, (async () => {
      const repo = system.replace(/ - /g, '_-_').replace(/ /g, '_');
      const root = await getJSON(`https://api.github.com/repos/libretro-thumbnails/${repo}/git/trees/master`);
      const dir = root.tree.find((t) => t.path === 'Named_Boxarts');
      if (!dir) return { repo, names: [] };
      const tree = await getJSON(`https://api.github.com/repos/libretro-thumbnails/${repo}/git/trees/${dir.sha}`);
      return { repo, names: tree.tree.map((t) => t.path).filter((p) => p.endsWith('.png')).map((p) => p.slice(0, -4)) };
    })().catch((e) => { listings.delete(system); throw e; }));
  }
  return listings.get(system);
}

// Where Steam keeps most covers. Only shown as a preview: the server knows the exact place.
const steamArt = (id) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg`;

async function libretro(platform, title) {
  const system = libretroSystem(platform);
  if (!system) return [];
  const { repo, names } = await libretroNames(system);
  const wantWords = words(title);
  if (!wantWords.length) return [];
  const want = wantWords.join('');
  const scored = [];
  for (const name of names) {
    if (name.includes('[') || /\(\d{4}/.test(name)) continue; // hacks, translations, TOSEC duplicates
    const base = words(name.split('(')[0]).join('');
    const all = new Set(words(name));
    let score;
    if (base === want) score = 0;
    else if (wantWords.every((w) => all.has(w))) score = 10;
    else if (base.startsWith(want) || (want.startsWith(base) && base.length > 3)) score = 20;
    else continue;
    score += name.includes('(USA') ? 0 : name.includes('(World') ? 1 : 3;
    if (/Beta|Proto|Demo/.test(name)) score += 5;
    scored.push([name, score * 1000 + name.length]);
  }
  // Loose prefix matches ("DuckTales 2" for "DuckTales") only when there's nothing closer.
  const close = scored.filter(([, s]) => s < 20000);
  return (close.length ? close : scored).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([name]) => {
    const url = `https://raw.githubusercontent.com/libretro-thumbnails/${repo}/master/Named_Boxarts/${encodeURIComponent(name)}.png`;
    const region = name.match(/\(([^)]*)\)/)?.[1] ?? '';
    return { id: `lr-${name}`, thumb: url, full: url, source: 'libretro', detail: [name.split('(')[0].trim(), region].filter(Boolean).join(' · ') };
  });
}

/** Only the closest few: these are large scans. It also knows games that are spelled a little differently. */
async function launchBox(platform, title) {
  const games = await searchGames(title, platform);
  if (games === 'later') return [];
  const best = Math.min(...games.map((g) => g.fit));
  return games.filter((g) => g.front && g.fit === best).slice(0, best === 3 ? 1 : 3).map(frontCover);
}

// ---------- public ----------
/** Returns {covers, busy}. `onUpdate` gets the same as soon as each music site answers. */
export async function findCovers(item, query, onUpdate) {
  const custom = query?.trim();
  const edited = custom != null && custom !== defaultQuery(item);
  let out = [];
  const result = () => {
    const seen = new Set();
    return { covers: out.filter((c) => !seen.has(c.thumb) && seen.add(c.thumb)), busy: [...busy] };
  };
  const busy = new Set(); // sites that didn't answer, so "nothing found" can be told apart from "couldn't look"
  const safe = async (p, site) => { try { return await p; } catch (e) { if (e.status !== 404) busy.add(site); return []; } };
  if (isPlayed(item.format)) {
    if (item.steamID && !edited && sync.connected) out.push({ id: `st-${item.steamID}`, thumb: steamArt(item.steamID), path: `steam/cover/${item.steamID}`, source: 'Steam', detail: item.title });
    out.push(...await safe(libretro(item.artist, edited ? custom : item.title), 'libretro'));
    if (sync.connected) out.push(...await safe(launchBox(item.artist, edited ? custom : defaultQuery(item)), 'LaunchBox'));
    out.push(...await safe(wikipedia(edited ? custom : `${defaultQuery(item)} ${item.artist} video game`), 'Wikipedia'));
  } else if (item.format === 'gameHardware') {
    out.push(...await hardware(item, edited ? custom : null, safe));
  } else if (isVideo(item.format)) {
    out.push(...await safe(wikipedia(edited ? custom : `${filmTitle(item.title)}${item.year ? ` ${item.year}` : ''} film`, { preferFilm: true }), 'Wikipedia'));
  } else {
    const exactID = !edited && item.discogsID;
    const own = exactID && await discogs.connected() ? await safe(discogs.covers(exactID), 'Discogs') : [];
    out.push(...own);
    // With the real pressing in hand, MusicBrainz (often slow) has nothing to add.
    if (own.length) onUpdate?.(result());
    const parts = [[], [], []]; // best first, whichever answers first
    await Promise.all([
      exactID && !own.length ? safe(musicExact(exactID), 'MusicBrainz') : [],
      safe(appleMusic(item, edited ? custom : null), 'Apple Music'),
      own.length ? [] : safe(edited ? releaseGroups(lucene(custom)) : musicSearch(item), 'MusicBrainz'),
    ].map(async (p, n) => {
      parts[n] = await p;
      out = [...own, ...parts.flat()];
      if (parts[n].length) onUpdate?.(result());
    }));
  }
  return result();
}

/** Downloads the chosen cover (full size, falling back to the thumbnail). */
export async function downloadCover(c) {
  if (c.blob) return c.blob; // pasted
  if (c.path) return (await sync.request(c.path)).blob();
  for (const url of [c.full, c.thumb]) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.blob();
    } catch { /* try the next */ }
  }
  throw new Error('Couldn’t download that cover');
}
