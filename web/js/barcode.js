// What a scanned barcode is. Music comes from Discogs (through your own server, with your token) or MusicBrainz;
// films and games from UPCitemdb, which only answers through your own server.
import { discogsFormat } from './io.js';
import { mb } from './covers.js';
import { FORMATS } from './model.js';
import { sync } from './sync.js';

// ---------- numbers ----------

/** Digits only, with the short form some small packages carry (UPC-E) written out in full. */
export function barcodeDigits(text, format = '') {
  const d = String(text ?? '').replace(/\D/g, '');
  if (!/^UPC-?E$/i.test(format) || d.length !== 8) return d;
  const [n, a, b, c, x, y, last, check] = d;
  const body = '012'.includes(last) ? `${a}${b}${last}0000${c}${x}${y}` : last === '3' ? `${a}${b}${c}00000${x}${y}`
    : last === '4' ? `${a}${b}${c}${x}00000${y}` : `${a}${b}${c}${x}${y}0000${last}`;
  return n + body + check;
}

/** The same product, however its number is written: a UPC is an EAN without its leading zero. '' when it isn't one. */
export function barcodeKey(text) {
  const d = String(text ?? '').replace(/\D/g, '').replace(/^0+/, '');
  return d.length >= 7 ? d : '';
}

/** UPC-A is twelve digits; scanners often report it as thirteen with a zero in front. */
export const tidyBarcode = (d) => (d.length === 13 && d[0] === '0' ? d.slice(1) : d);

/** Whether the last digit fits the others, which catches nearly every mistyped number. */
export function validBarcode(d) {
  if (![8, 12, 13].includes(d.length)) return false;
  const sum = [...d].reverse().reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}

// ---------- consoles ----------

// Newer and longer names first, because "Xbox" is also in "Xbox 360".
const CONSOLES = [
  // By others, for the games of those below. First, so that "Analogue Pocket for Game Boy" is what it is.
  ['Analogue Pocket', /analogue pocket/], ['Analogue 3D', /analogue 3d/], ['Analogue Duo', /analogue duo/], ['Analogue Super Nt', /(analogue )?super nt( ?\+| plus)?/],
  ['Analogue Mega Sg', /(analogue )?mega sg( ?\+| plus)?/], ['Analogue Nt mini', /(analogue )?nt mini( noir)?|analogue nt/],
  ['ModRetro Chromatic', /mod ?retro chromatic|^chromatic$/], ['ModRetro M64', /mod ?retro m64|^m64$/],
  ['RetroN 5', /(hyperkin )?retron ?5( hd)?/], ['RetroN 3', /(hyperkin )?retron ?3( hd| av)?/], ['RetroN 77', /(hyperkin )?retron ?77/], ['RetroN 1', /(hyperkin )?retron ?(1( hd| av)?|hd)/], ['SupaBoy', /(hyperkin )?supa ?boy( sfc| se| s)?/],
  ['Evercade VS', /evercade vs(-r)?/], ['Evercade', /evercade( exp(-r)?)?/], ['Polymega', /polymega/], ['MiSTer FPGA', /mister fpga/],
  ['Miyoo Mini', /miyoo mini(?! flip)( plus| ?\+)?/], ['Anbernic RG35XX', /(anbernic )?rg ?35 ?xx(?! ?(h|sp|pro)\b)( plus)?/], ['Retroid Pocket', /retroid pocket(?! flip)( \d)?/], ['Steam Deck', /(valve )?steam deck( oled| lcd)?/],
  ['Nintendo Switch 2', /(nintendo )?switch 2/], ['Nintendo Switch', /nintendo switch|\bswitch$|^switch\b/],
  ['Super Nintendo', /super (nintendo|nes)( entertainment system)?|\bsnes\b/],
  ['NES', /nintendo entertainment system|(nintendo )?\bnes\b/],
  ['Super Famicom', /(nintendo )?super famicom/], ['Famicom', /(nintendo )?(famicom|family computer)/], // "NES/Famicom" is an NES, above
  ['Nintendo 64', /nintendo 64|\bn64\b/], ['GameCube', /(nintendo )?game ?cube/], ['Wii U', /(nintendo )?wii ?u/], ['Wii', /(nintendo )?wii/],
  ['Game Boy Advance', /(nintendo )?game ?boy advance|\bgba\b/], ['Game Boy Color', /(nintendo )?game ?boy colou?r|\bgbc\b/],
  ['Game Boy', /(nintendo )?game ?boy/], ['Nintendo 3DS', /(nintendo )?(new )?\b[23]ds( xl)?/], ['Nintendo DS', /(nintendo )?\bdsi?\b/],
  ['PlayStation 5', /(sony )?(playstation|ps) ?5/], ['PlayStation 4', /(sony )?(playstation|ps) ?4/],
  ['PlayStation 3', /(sony )?(playstation|ps) ?3/], ['PlayStation 2', /(sony )?(playstation|ps) ?2/],
  ['PlayStation Vita', /(sony )?(playstation|ps) ?vita/], ['PSP', /(sony )?(playstation portable|psp)/], ['PlayStation', /(sony )?(playstation( 1| one)?|\bps(1|x|one)\b)/],
  ['Xbox Series X', /(microsoft )?xbox series [xs]( ?[|/&] ?(series )?[xs])?/], ['Xbox One', /(microsoft )?xbox one/],
  ['Xbox 360', /(microsoft )?xbox ?360/], ['Xbox', /(microsoft )?xbox/],
  ['Sega Genesis', /(sega )?genesis|mega drive/], ['Sega Dreamcast', /(sega )?dreamcast/], ['Sega Saturn', /sega saturn/],
  ['Sega CD', /sega cd/], ['Sega Master System', /(sega )?master system/], ['Sega Game Gear', /(sega )?game gear/],
  ['Sega 32X', /(sega )?(genesis )?32x/],
  ['Atari 5200', /atari 5200/], ['Atari 7800', /atari 7800/], ['Atari Lynx', /atari lynx/], ['Atari Jaguar', /atari jaguar/], ['Atari 2600', /atari( 2600)?/],
  ['TurboGrafx-16', /turbografx(-| )?(16)?/], ['Neo Geo', /neo ?geo( aes)?/], ['Virtual Boy', /(nintendo )?virtual boy/], ['3DO', /(panasonic )?3do/],
  ['Intellivision', /(mattel )?intellivision/], ['ColecoVision', /colecovision/], ['Commodore 64', /commodore 64|\bc64\b/],
];

/** Usual names, newest first. */
export const consoleNames = CONSOLES.map(([name]) => name);

/** The console a text names, as [usual name, pattern], or null. */
export const consoleIn = (text) => CONSOLES.find(([, re]) => new RegExp(`(?<![a-z0-9])(?:${re.source})(?![a-z0-9])`).test(text.toLowerCase())) ?? null;

/**
 * The usual name of a console, when the text is nothing but that: "Nintendo Entertainment System" and "NES/Famicom" are
 * "NES". Otherwise null.
 */
export function consoleNamed(text) {
  const all = text.trim().toLowerCase();
  for (const name of [all, ...all.split('/').map((s) => s.trim())]) {
    const found = CONSOLES.find(([, re]) => new RegExp(`^(?:${re.source})$`).test(name));
    if (found) return found[0];
  }
  return null;
}

const MAKERS = [['Nintendo', /nintendo|^nes$|famicom|game ?(boy|cube)|wii|virtual boy/i], ['PlayStation', /playstation|psp/i], ['Xbox', /xbox/i],
  ['Sega', /sega/i], ['Atari', /atari/i], ['Analogue', /analogue/i], ['Other Makers', /modretro|retron|supaboy|evercade|polymega|mister|miyoo|anbernic|retroid|steam deck/i], ['More', /./]];

/**
 * What a console can be picked from, as [[heading, names]]: first those in the collection, spelled as they are there, then
 * the usual ones it doesn't have yet. `current` is always among them, so that a list never changes what an item says.
 */
export function consoleChoices(own, current = '') {
  const yours = current && !own.includes(current) ? [...own, current].sort((a, b) => a.localeCompare(b)) : own;
  const have = new Set(yours.map((name) => consoleNamed(name) ?? name.trim().toUpperCase()));
  const groups = new Map([['Your Consoles', yours], ...MAKERS.map(([maker]) => [maker, []])]);
  for (const name of [...consoleNames, 'PC']) if (!have.has(name)) groups.get(MAKERS.find(([, names]) => names.test(name))[0]).push(name);
  return [...groups].filter(([, names]) => names.length);
}

/** Your own spelling of a console when you already have games for it: "Gamecube" rather than "GameCube". */
export function ownConsole(name, items) {
  const uses = new Map();
  for (const i of items) if (FORMATS[i.format].game && i.artist.trim() && consoleIn(i.artist)?.[0] === name) uses.set(i.artist.trim(), (uses.get(i.artist.trim()) ?? 0) + 1);
  return [...uses].sort((a, b) => b[1] - a[1])[0]?.[0] ?? name;
}

// ---------- shop names ----------

const VIDEO = [['uhd', /\b4k\b|ultra hd|\buhd\b/i], ['bluRay', /blu-?ray/i], ['hdDVD', /\bhd[ -]?dvd\b/i], ['dvd', /\bdvds?\b/i], ['vhs', /\bvhs\b/i], ['betamax', /\bbetamax\b/i], ['laserDisc', /laser ?disc/i]];
const MUSIC = [['cassette', /\bcassette\b/i], ['vinyl', /\bvinyl\b|\blp\b/i], ['cd', /\bcds?\b|compact disc/i]];
// What shops put in brackets that isn't part of the name.
const NOISE = /\b(dvds?|blu-?ray|4k|ultra hd|uhd|digital|vhs|laser ?disc|discs?|cds?|lp|vinyl|cassette|wide ?screen|full ?screen|new|sealed|used|pre-?owned|refurbished|region|ntsc|pal|video ?games?|\d{4}|e10\+?|rated|esrb)\b/i;

/** Makes an item out of a shop's product name, such as "Halo 3 (Microsoft Xbox 360, 2007)". */
export function parseProduct({ title = '', category = '' }) {
  const brackets = [...title.matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1]);
  const tail = title.split(/\s+[-–|]\s+/).slice(1).join(' ');
  const aside = [...brackets, tail].join(' , '); // where the format and console usually are
  const videoShelf = /DVDs? & Videos|Movies/i.test(category);
  const named = (list) => list.find(([, re]) => re.test(aside))?.[0] ?? list.find(([, re]) => re.test(title))?.[0];
  let platform = consoleIn(aside) ?? consoleIn(title);
  let format = null;
  if (!videoShelf && (/Video Game/i.test(category) || (platform && !named(VIDEO)))) {
    format = /Console|Accessor|Controller/i.test(category) ? 'gameHardware' : 'videoGame';
  } else {
    platform = null;
    format = /Music/i.test(category) ? named(MUSIC) ?? 'cd' : named(VIDEO) ?? (videoShelf ? 'dvd' : named(MUSIC)) ?? null;
  }

  let name = title.replace(/\s*[([]([^)\]]*)[)\]]/g, (all, inside) => (NOISE.test(inside) || consoleIn(inside) ? ' ' : all));
  if (platform && format === 'videoGame') {
    const re = platform[1].source;
    name = name.replace(new RegExp(`\\s*(?:[-–|:,]|\\bfor\\b(?: the)?)\\s*(?:${re})(?![a-z0-9]).*$`, 'i'), '');
    // Without a dash only the maker's full name goes, so "New Super Mario Bros. Wii" and "Mario Kart DS" stay whole.
    name = name.replace(/\s+(Nintendo|Sony|Microsoft|Sega)\s+(\S+\s*){1,4}$/i, (all) => (consoleIn(all) ? '' : all));
  }
  if (FORMATS[format]?.video || ['cassette', 'vinyl', 'cd'].includes(format)) {
    name = name.replace(/\s*[-–|:,]?\s*\b(on )?(4k ultra hd|4k|dvd|blu-?ray|vhs|laser ?disc|vinyl|lp|cassette|cd)\b([\s,+/&]*(dvd|blu-?ray|digital|hd|copy|code|tape|movie|video|video|\d{4}))*\s*$/i, '');
  }
  name = name.replace(/\s+/g, ' ').replace(/\s*[-–|:,+/]+\s*$/, '').trim() || title.trim();

  const out = { title: name, format };
  if (platform) out.artist = platform[0];
  else if (FORMATS[format] && !FORMATS[format].video && format !== 'videoGame') {
    const [artist, ...rest] = name.split(/\s+-\s+/);
    if (rest.length) Object.assign(out, { artist, title: rest.join(' - ') });
  }
  // The year on a disc is when that edition came out, not the film, so only games keep it.
  const year = format === 'videoGame' && brackets.join(' ').match(/\b(19[7-9]\d|20[0-4]\d)\b/)?.[1];
  if (year) out.year = Number(year);
  return out;
}

// ---------- looking up ----------

const plainArtist = (s) => s.replace(/\s\(\d+\)/g, '').replace(/\*/g, '').trim();
const facts = (...parts) => [...new Set(parts.filter(Boolean).map(String))].join(' · ');
const known = (s) => (s && !/^(none|\[none\]|not on label.*|unknown.*)$/i.test(s) ? s : '');

/** Discogs' search result → what the Add form needs. */
export function fromDiscogs(r) {
  const [artist, ...rest] = String(r.title ?? '').split(' - ');
  const formats = (r.format ?? []).join(', ');
  return {
    source: 'Discogs', thumb: r.thumb, detail: facts(formats, r.country, r.year, r.label, r.catno),
    genres: [...(r.genre ?? []), ...(r.style ?? [])],
    fields: { title: rest.join(' - ') || artist, artist: rest.length ? plainArtist(artist) : '', format: discogsFormat(formats),
      year: Number(r.year) || null, label: known(r.label), catalogNumber: known(r.catno), discogsID: r.id },
  };
}

const MB_FORMATS = [['vinyl', /vinyl|shellac|acetate/i], ['cassette', /cassette/i], ['eightTrack', /8-track/i], ['reelToReel', /reel/i], ['miniDisc', /minidisc/i], ['dcc', /\bdcc\b/i],
  ['bluRay', /blu-ray/i], ['hdDVD', /hd-?dvd/i], ['dvd', /dvd/i], ['vhs', /vhs/i], ['betamax', /betamax/i], ['laserDisc', /laserdisc/i], ['cd', /cd/i]];

export function fromMusicBrainz(r) {
  const media = (r.media ?? []).map((m) => m.format).filter(Boolean).join(', ');
  const info = r['label-info']?.[0];
  const year = parseInt(r.date, 10) || null;
  return {
    source: 'MusicBrainz', cover: r.id, thumb: `https://coverartarchive.org/release/${r.id}/front-250`,
    detail: facts(media, r.country, year, info?.label?.name, info?.['catalog-number']), genres: [],
    fields: { title: r.title, artist: (r['artist-credit'] ?? []).map((c) => (c.name ?? '') + (c.joinphrase ?? '')).join(''),
      format: MB_FORMATS.find(([, re]) => re.test(media))?.[0] ?? 'cd', year,
      label: known(info?.label?.name), catalogNumber: known(info?.['catalog-number']) },
  };
}

const ask = async (path) => (await sync.request(path)).json();

/**
 * Looks a barcode up. Returns {matches: [{source, detail, thumb, fields, …}], trouble: [what didn't answer]}.
 * Music first: it finds the exact pressing, and the shop listings allow only 100 lookups a day.
 */
export async function lookUpBarcode(code) {
  const trouble = [];
  const attempt = async (site, fn) => {
    try { return await fn(); } catch (e) {
      if (e.status !== 404) trouble.push(e.reason ?? `${site} didn’t answer.`);
      return [];
    }
  };
  let on = false;
  if (sync.connected) { try { on = (await ask('discogs')).connected; } catch { /* offline, or an older server */ } }
  let matches = on ? await attempt('Discogs', async () => (await ask(`discogs/barcode/${code}`)).results.map(fromDiscogs)) : [];
  // MusicBrainz is often too busy, so it gets two tries and not the usual six.
  if (!matches.length) {
    matches = await attempt('MusicBrainz', async () => {
      // Filed as printed, so perhaps with the zero that makes a UPC an EAN. Bootlegs borrow real barcodes; they go last.
      const query = code.length === 12 ? `barcode:(${code} OR 0${code})` : `barcode:${code}`;
      const { releases = [] } = await mb('release', { query, limit: '15' }, 2);
      return releases.sort((a, b) => (a.status === 'Bootleg') - (b.status === 'Bootleg')).map(fromMusicBrainz);
    });
  }
  if (!matches.length && sync.connected) {
    matches = await attempt('UPCitemdb', async () => (await ask(`products/${code}`)).products
      .map((p) => ({ source: 'UPCitemdb', detail: p.title, genres: [], fields: parseProduct(p) })));
  }
  return { matches, trouble };
}
