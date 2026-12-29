// Cover art from keyless sources (the Mac app uses the same ones, except Apple Music):
//   music    → MusicBrainz + Cover Art Archive (exact pressing via the Discogs ID when known), and Apple Music
//              or Discogs itself, through your own Crate server, once it has your Discogs token
//   film     → Wikipedia
//   games    → libretro-thumbnails box art, then Wikipedia
//   hardware → Wikipedia, then Wikimedia Commons photos
import { FORMATS } from './model.js';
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
export function hardwareQuery(t) {
  return t.replace(/\b\d+\s?(GB|TB)\b/gi, '').replace(/\b(Console|System)\b/gi, '')
    .replace(/^Nintendo\s+(?=S?NES\b)/i, '')
    .replace(/\bSNES\b/gi, 'Super Nintendo Entertainment System')
    .replace(/\bNES\b(?!\s+\w+\s*(Controller|Zapper|Advantage|Max))/gi, 'Nintendo Entertainment System')
    .replace(/\s+/g, ' ').trim();
}

export function defaultQuery(item) {
  if (item.format === 'videoGame') return item.title.replace(/\s*\[.*?\]/g, '');
  if (item.format === 'gameHardware') return hardwareQuery(item.title);
  if (isVideo(item.format) || !item.artist) return item.title;
  return `${item.artist} ${item.title}`;
}

// ---------- Discogs, through the Crate server ----------
let discogsOn = null; // null until asked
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
  async tracks(id) {
    const { tracks = [], url } = await (await sync.request(`discogs/release/${id}`)).json();
    return { tracks, url };
  },
  async covers(id) {
    const { images, url } = await (await sync.request(`discogs/release/${id}`)).json();
    return images.map((img, n) => ({ id: `dg-${id}-${n}`, thumb: img.thumb, path: `discogs/release/${id}/image/${n}`, link: url,
      source: 'Discogs', detail: `Your pressing${img.type === 'primary' ? ' · Main image' : ''}` }));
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

let relay; // false once we know this page's host can't ask Apple for us
async function apple(mine, path, params) {
  await paceApple(); // about 20 a minute
  // On iPhones Apple sends these to its Music app instead of answering, so ask through whatever serves this page when
  // it can: your server, or the small helper that comes with a hosted copy (api/apple-music.js).
  const query = `apple-music?${new URLSearchParams(mine)}`;
  if (sync.connected) {
    try { return (await (await sync.request(query)).json()).results ?? []; } catch { /* ask directly */ }
  } else if (relay !== false) {
    try {
      const res = await fetch(`api/${query}`);
      if ([401, 404, 405, 501].includes(res.status)) relay = false; // a plain web host, or a server not signed in to
      const { results } = res.ok ? await res.json() : {};
      if (Array.isArray(results)) return results;
    } catch { /* ask directly */ }
  }
  return (await getJSON(`https://itunes.apple.com/${path}?${new URLSearchParams(params)}`)).results ?? [];
}
const appleAlbums = async (term) => (await apple({ term }, 'search', { term, media: 'music', entity: 'album', limit: '25' }))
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
async function wikipedia(query, { preferFilm = false } = {}) {
  await pace('wiki', 500);
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: query,
    gsrlimit: '10', prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '1000', pilicense: 'any' });
  const json = await getJSON(`https://en.wikipedia.org/w/api.php?${q}`);
  let out = Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index)
    .filter((p) => p.thumbnail && !/\.svg$/i.test(p.pageimage ?? ''))
    .map((p) => ({ id: `wp-${p.title}`, thumb: p.thumbnail.source.replace('/1000px-', '/400px-'), full: p.thumbnail.source,
      source: 'Wikipedia', detail: p.title }));
  if (preferFilm) {
    const other = /\((soundtrack|album|song|novel|.*TV series|.*video game|musical|book|comics)/i;
    out = [...out.filter((c) => !other.test(c.detail)), ...out.filter((c) => other.test(c.detail))];
  }
  return out;
}

async function commons(query) {
  await pace('wiki', 500);
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search',
    gsrsearch: `${query} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '1000' });
  const json = await getJSON(`https://commons.wikimedia.org/w/api.php?${q}`);
  return Object.values(json.query?.pages ?? {}).sort((a, b) => a.index - b.index).flatMap((p) => {
    const info = p.imageinfo?.[0];
    if (!info?.thumburl) return [];
    const name = p.title.replace(/^File:/, '').replace(/\.[^.]+$/, '').replace(/-/g, ' ');
    return [{ id: `wc-${p.title}`, thumb: info.thumburl.replace('/1000px-', '/400px-'), full: info.thumburl,
      source: 'Wikimedia Commons', detail: name }];
  });
}

// ---------- libretro ----------
const LIBRETRO = [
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
  if (item.format === 'videoGame') {
    out.push(...await safe(libretro(item.artist, edited ? custom : item.title), 'libretro'));
    out.push(...await safe(wikipedia(edited ? custom : `${defaultQuery(item)} ${item.artist} video game`), 'Wikipedia'));
  } else if (item.format === 'gameHardware') {
    const q = edited ? custom : hardwareQuery(item.title);
    out.push(...await safe(wikipedia(q), 'Wikipedia'));
    out.push(...await safe(commons(q), 'Wikimedia Commons'));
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
  if (c.path) return (await sync.request(c.path)).blob();
  for (const url of [c.full, c.thumb]) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.blob();
    } catch { /* try the next */ }
  }
  throw new Error('Couldn’t download that cover');
}
