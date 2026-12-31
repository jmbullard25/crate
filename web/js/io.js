// Import/export: Discogs CSV, Crate CSV export, and full backups (JSON with artwork).
import { CONDITIONS as C, copiesOf, FORMATS, newItem, normalize, ORIGINALITY, quantity, withCopy } from './model.js';
import { consoleNamed } from './barcode.js';
import { ownPictures } from './extras.js';
import { parseMoney, priceInNotes } from './value.js';

/** RFC 4180 CSV reader: quoted fields, escaped quotes, newlines inside quotes. */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// ---------- Discogs ----------

const cleanArtist = (s) => s.replace(/\s\(\d+\)/g, '').replace(/\*/g, '').trim();

function dedupeList(s) {
  const seen = new Set();
  return s.split(',').map(cleanArtist).filter((x) => x && !seen.has(x) && seen.add(x)).join(', ');
}

export function discogsFormat(s, folder = '') {
  const tokens = s.split(/[,+]/).map((t) => t.trim().toLowerCase().replace(/^\d+x/, ''));
  for (const t of tokens) {
    if (['lp', '7"', '10"', '12"', 'flexi', 'vinyl', 'shellac', 'lathe cut', 'acetate'].includes(t)) return 'vinyl';
    if (['cass', 'cassette', 'microcassette'].includes(t)) return 'cassette';
    if (['cd', 'cdr', 'hdcd', 'sacd', 'hybrid', 'cdv', 'minimax'].includes(t)) return 'cd';
    if (['8-trk', '8-track cartridge'].includes(t)) return 'eightTrack';
    if (['reel', 'reel-to-reel'].includes(t)) return 'reelToReel';
    if (['minidisc', 'md'].includes(t)) return 'miniDisc';
    if (t === 'dcc') return 'dcc';
    if (t === 'vhs') return 'vhs';
    if (t === 'betamax') return 'betamax';
    if (t === 'hd dvd') return 'hdDVD';
    if (['dvd', 'dvd-v', 'dvd-a', 'dvdr'].includes(t)) return 'dvd';
    if (['blu-ray', 'blu-ray-r'].includes(t)) return 'bluRay';
    if (['laserdisc', 'ld'].includes(t)) return 'laserDisc';
  }
  const f = folder.toLowerCase();
  if (/record|vinyl|lp/.test(f)) return 'vinyl';
  if (/cass|tape/.test(f)) return 'cassette';
  if (/cd/.test(f)) return 'cd';
  return 'other';
}

const DISCOGS_CONDITION = {
  'Mint (M)': 'mint', 'Near Mint (NM or M-)': 'nearMint', 'Very Good Plus (VG+)': 'veryGoodPlus',
  'Very Good (VG)': 'veryGood', 'Good Plus (G+)': 'goodPlus', 'Good (G)': 'good', 'Fair (F)': 'fair', 'Poor (P)': 'poor',
};

// Discogs names collection fields "Collection <field>". These have their own place in Crate;
// any others (price paid, seller…) are the collector's own, and go into the notes by name.
const DISCOGS_OWN_FIELDS = ['Collection Media Condition', 'Collection Sleeve Condition', 'Collection Genre', 'Collection Notes'];

// Folders usually sort a collection by genre. Ones named after a format say nothing about that, so they stay shelves.
const FORMAT_FOLDER = /^(records?|vinyls?|lps?|albums?|singles?|7"|10"|12"|45s?|78s?|cds?|cd['’]s|cassettes?|tapes?|8-?tracks?)$/i;

// Same Discogs release added at the same second = same physical copy.
const importKey = (i) => (i.discogsID ? `${i.discogsID}@${Math.floor(Date.parse(i.dateAdded) / 1000)}` : null);

/**
 * The rows of a Discogs collection that Crate doesn't have yet. Copies are told apart by when they were added, but one
 * that was scanned or typed in here has a time of its own, so whatever is left over is matched by release alone.
 */
function newToCollection(rows, existing) {
  const unmatched = new Map(); // release -> the import keys of the copies here
  for (const i of existing) {
    if (!i.discogsID || i.isWishlist) continue;
    unmatched.set(i.discogsID, [...(unmatched.get(i.discogsID) ?? []), ...copiesOf(i).map((c) => importKey({ ...i, ...c }))]);
  }
  const take = (item, at) => { const have = unmatched.get(item.discogsID); if (!have || at(have) < 0) return false; have.splice(at(have), 1); return true; };
  return rows
    .filter((i) => !take(i, (have) => have.indexOf(importKey(i)))) // exact ones first, whatever the order of the rows
    .filter((i) => !take(i, (have) => have.length - 1));
}

// ---------- iCollect Everything (Movies) ----------

/** "Godfather, The" → "The Godfather" */
function articleFirst(s) {
  const m = s.match(/^(.*), (The|A|An)$/);
  return m ? `${m[2]} ${m[1]}` : s;
}

function icollectFormat(s) {
  const first = (s.split(',')[0] || '').trim().toLowerCase();
  if (first === 'vhs') return 'vhs';
  if (first === 'dvd' || first === 'dvd-r') return 'dvd';
  if (first === '4k ultra hd' || first === '4k') return 'uhd';
  if (first === 'blu-ray') return 'bluRay';
  if (first === 'hd dvd' || first === 'hd-dvd') return 'hdDVD';
  if (first === 'betamax') return 'betamax';
  if (first === 'laser disc' || first === 'laserdisc') return 'laserDisc';
  return 'other';
}

export function parseICollect(text, existing) {
  const rows = parseCSV(text);
  const header = (rows[0] || []).map((h) => h.trim());
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  // Barcode + title identifies a copy. Counting lets genuine duplicate copies through,
  // while re-importing the same file adds nothing.
  const key = (i) => `${i.barcode}|${i.title.toLowerCase()}`;
  const already = new Map();
  for (const i of existing) already.set(key(i), (already.get(key(i)) ?? 0) + quantity(i));

  const items = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    if (!row.some((f) => f.trim())) continue;
    const f = (name) => (col[name] != null ? (row[col[name]] ?? '').trim() : '');
    const formats = f('Format');
    const item = newItem({
      title: articleFirst(f('Title')),
      format: icollectFormat(formats),
      year: parseInt(f('Movie Release Year'), 10) || null,
      barcode: f('Barcode'),
      isWishlist: f('Collection/Wishlist').toLowerCase().startsWith('wish'),
      notes: formats.includes(',') ? `Formats: ${formats}` : '',
    });
    const n = already.get(key(item)) ?? 0;
    if (n > 0) { already.set(key(item), n - 1); skipped++; continue; }
    items.push(item);
  }
  return { items, skipped };
}

// ---------- PriceCharting (video games & hardware) ----------

const isHardware = (title) => ['console', 'controller', 'system', 'zapper', 'light gun', 'game genie', 'dualshock', 'nes max', 'nes advantage']
  .some((w) => title.toLowerCase().includes(w));

export function parsePriceCharting(text, existing) {
  const rows = parseCSV(text);
  const header = (rows[0] || []).map((h) => h.trim());
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  // Title + platform + format identifies a copy; counting keeps real duplicates (quantity > 1)
  // while re-importing the same file adds nothing.
  const key = (i) => `${i.title.toLowerCase()}|${i.artist.toLowerCase()}|${i.format}`;
  const already = new Map();
  for (const i of existing) if (FORMATS[i.format].game) already.set(key(i), (already.get(key(i)) ?? 0) + quantity(i));

  const items = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const f = (name) => (col[name] != null ? (row[col[name]] ?? '').trim() : '');
    const title = f('product-name');
    if (!title) continue;
    const date = new Date(`${f('date-entered')}T00:00:00`);
    const base = {
      title,
      artist: f('console-name').replace(/Playstation/g, 'PlayStation'),
      format: isHardware(title) ? 'gameHardware' : 'videoGame',
      dateAdded: isNaN(date) ? undefined : date.toISOString(),
      notes: [f('include-string') && `Includes: ${f('include-string')}`, f('notes')].filter(Boolean).join('\n'),
      isWishlist: f('folder').toLowerCase().includes('wish'),
    };
    const qty = Math.max(1, parseInt(f('quantity'), 10) || 1);
    let item = null; // more than one of the same become copies of one item
    for (let n = 0; n < qty; n++) {
      const have = already.get(key(base)) ?? 0;
      if (have > 0) { already.set(key(base), have - 1); skipped++; continue; }
      if (item && !base.isWishlist) Object.assign(item, withCopy(item, base)); else items.push(item = newItem(base));
    }
  }
  return { items, skipped };
}

// ---------- GAMEYE (video games & hardware) ----------

/** GAMEYE has one name for the American and the Japanese console, "NES/Famicom". Their cartridges differ, so it's the American one. */
const gameyeConsole = (name) => name.replace(/\s*\/\s*(super )?famicom$/i, '');

export function parseGameye(text, existing) {
  const rows = parseCSV(text);
  const header = (rows[0] || []).map((h) => h.trim());
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  // Title + platform + format identifies a game; counting keeps real duplicates, while re-importing adds nothing.
  // Any name of the platform will do: earlier imports kept "NES/Famicom".
  const key = (i, wanted) => JSON.stringify([i.title.toLowerCase(), (consoleNamed(i.artist) ?? i.artist).toLowerCase(), i.format, wanted]);
  const already = new Map();
  for (const i of existing) if (FORMATS[i.format].game) already.set(key(i, i.isWishlist), (already.get(key(i, i.isWishlist)) ?? 0) + quantity(i));

  const items = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const f = (name) => {
      const v = col[name] != null ? (row[col[name]] ?? '').trim() : '';
      return v === 'null' ? '' : v;
    };
    if (!f('Title')) continue;
    const isWishlist = f('UserRecordType').toLowerCase().startsWith('wish');
    // "2026-04-08 00:25:26 +0000 UTC", which not every browser can read as it is.
    const added = f('CreatedAt').match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)/);
    // GAMEYE grades from 0 to 1, and 0 means not graded. That isn't Crate's scale, so grades go in the notes.
    const grade = (name, label) => parseFloat(f(name)) > 0 && `${label}: ${Math.round(parseFloat(f(name)) * 100)}%`;
    const item = newItem({
      title: f('Title'),
      artist: gameyeConsole(f('Platform')),
      format: f('Category').toLowerCase() === 'games' ? 'videoGame' : 'gameHardware',
      isWishlist,
      dateAdded: added ? `${added[1]}T${added[2]}Z` : undefined,
      notes: [
        f('Notes'),
        !isWishlist && f('Ownership') && `Ownership: ${f('Ownership')}`,
        grade('ItemCondition', 'Item condition'),
        grade('BoxCondition', 'Box condition'),
        grade('ManualCondition', 'Manual condition'),
        grade('OtherCondition', 'Other condition'),
        parseFloat(f('PricePaid')) > 0 && `Price paid: ${f('PricePaid')}`,
        f('Country') !== 'United States of America' && f('Country') && `Country: ${f('Country')}`,
        f('Tags') && `Tags: ${f('Tags')}`,
      ].filter(Boolean).join('\n'),
    });
    if (!isWishlist) item.pricePaid = priceInNotes(item.notes);
    // A wanted game that's since been bought in Crate shouldn't come back as wanted.
    const match = [key(item, isWishlist), ...(isWishlist ? [key(item, false)] : [])].find((k) => already.get(k) > 0);
    if (match) { already.set(match, already.get(match) - 1); skipped++; continue; }
    items.push(item);
  }
  return { items, skipped };
}

// ---------- Crate's own CSV export (web or Mac) ----------

const FORMAT_BY_NAME = Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [f.name, k]));
const ORIGINALITY_BY_NAME = Object.fromEntries(Object.entries(ORIGINALITY).map(([k, o]) => [o.name, k]));
const CONDITION_BY_SHORT = Object.fromEntries(Object.entries(C).map(([k, c]) => [c.short, k]));

export function parseCrate(text, existing) {
  const rows = parseCSV(text);
  const header = (rows[0] || []).map((h) => h.trim());
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  // Title + artist + format + the second it was added identifies a copy (the Mac app exports whole seconds).
  // Counting keeps identical copies, while re-importing the same file adds nothing.
  const key = (i) => JSON.stringify([i.title, i.artist, i.format, Math.floor(Date.parse(i.dateAdded) / 1000)]);
  const already = new Map();
  for (const i of existing) for (const c of copiesOf(i)) { const k = key({ ...i, ...c }); already.set(k, (already.get(k) ?? 0) + 1); }

  const items = [];
  let skipped = 0, last = null; // the item that the rows of its other copies belong to
  for (const row of rows.slice(1)) {
    if (!row.some((f) => f.trim())) continue;
    const f = (name) => row[col[name]] ?? '';
    const item = newItem({
      title: f('Title'),
      artist: f('Artist'),
      format: FORMAT_BY_NAME[f('Format')],
      year: f('Year'),
      label: f('Label'),
      catalogNumber: f('Catalog #'),
      barcode: f('Barcode'),
      genre: f('Genre'),
      condition: CONDITION_BY_SHORT[f('Condition')],
      sleeveCondition: CONDITION_BY_SHORT[f('Sleeve')],
      location: f('Location'),
      rating: f('Rating'),
      isFavorite: f('Favorite') === 'Yes',
      isWishlist: f('Wishlist') === 'Yes',
      dateAdded: f('Date Added'),
      discogsID: f('Discogs Release'), // missing from older Mac app exports
      notes: f('Notes'),
      playMinutes: Math.round(parseFloat(f('Hours Played')) * 60),
      dlc: f('DLC'),
      steamID: f('Steam App'),
      pricePaid: parseMoney(f('Price Paid')),
      value: parseMoney(f('Value')),
      valued: f('Valued'),
      originality: ORIGINALITY_BY_NAME[f('Originality')],
      mods: f('Modifications'),
    });
    const another = parseInt(f('Copy'), 10) > 1;
    if (!another) last = null;
    const n = already.get(key(item)) ?? 0;
    if (n > 0) { already.set(key(item), n - 1); skipped++; continue; }
    if (another && last && ['title', 'artist', 'format'].every((k) => last[k] === item[k])) { Object.assign(last, withCopy(last, item)); continue; }
    items.push(last = item);
  }
  return { items, skipped };
}

/** Reads a Crate, Discogs, iCollect Everything, PriceCharting or GAMEYE CSV export, picked by its columns. */
export function parseCollectionCSV(text, existing) {
  const header = (parseCSV(text.slice(0, 4000))[0] || []).map((h) => h.trim());
  // Before Discogs: Crate's export also has Artist, Title and Format columns.
  if (['Title', 'Format', 'Catalog #', 'Favorite', 'Wishlist'].every((h) => header.includes(h))) return parseCrate(text, existing);
  if (header.includes('product-name') && header.includes('console-name')) return parsePriceCharting(text, existing);
  if (header.includes('UserRecordType') && header.includes('Platform')) return parseGameye(text, existing);
  if (header.includes('Item ID') || header.includes('Movie Release Year')) return parseICollect(text, existing);
  return parseDiscogs(text, existing);
}

export function parseDiscogs(text, existing) {
  const rows = parseCSV(text);
  const header = (rows[0] || []).map((h) => h.trim());
  if (!['Artist', 'Title', 'Format'].every((h) => header.includes(h))) {
    throw new Error("This doesn't look like a Discogs, iCollect, PriceCharting, GAMEYE or Crate export.");
  }
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const customFields = header.filter((h) => h.startsWith('Collection ') && !DISCOGS_OWN_FIELDS.includes(h));
  // A wantlist export has the release but no collection folder. Its rows go on the wishlist, once per release:
  // they have no copy to tell apart, and one that's since been bought shouldn't come back as wanted.
  const isWantlist = header.includes('release_id') && !header.includes('CollectionFolder');
  const keyOf = isWantlist ? (i) => i.discogsID : importKey;
  const seen = new Set(isWantlist ? existing.map(keyOf).filter(Boolean) : []);
  const items = [];
  let skipped = 0;

  for (const row of rows.slice(1)) {
    if (!row.some((f) => f.trim())) continue;
    const f = (name) => (col[name] != null ? (row[col[name]] ?? '').trim() : '');
    const sleeve = f('Collection Sleeve Condition');
    const catalog = f('Catalog#');
    // Discogs dates are local time "YYYY-MM-DD HH:MM:SS".
    const added = new Date(f('Date Added').replace(' ', 'T'));
    const folder = f('CollectionFolder') === 'Uncategorized' ? '' : f('CollectionFolder'); // Discogs' folder for anything not filed
    const ownGenre = f('Collection Genre');
    const folderIsGenre = !ownGenre && !FORMAT_FOLDER.test(folder);
    const notes = [
      f('Collection Notes') || f('Notes'),
      ['No Cover', 'Generic'].includes(sleeve) && `Sleeve: ${sleeve}`,
      ...customFields.map((h) => f(h) && `${h.slice('Collection '.length)}: ${f(h)}`),
    ].filter(Boolean).join('\n');

    const item = newItem({
      title: f('Title'),
      artist: cleanArtist(f('Artist')),
      format: discogsFormat(f('Format'), folder),
      year: parseInt(f('Released'), 10) || null,
      label: dedupeList(f('Label')),
      catalogNumber: catalog.toLowerCase() === 'none' ? '' : catalog,
      genre: folderIsGenre ? folder : ownGenre,
      condition: DISCOGS_CONDITION[f('Collection Media Condition')] ?? 'unknown',
      sleeveCondition: DISCOGS_CONDITION[sleeve] ?? 'unknown',
      location: folderIsGenre ? '' : folder,
      rating: parseInt(f('Rating'), 10) || 0,
      discogsID: parseInt(f('release_id'), 10) || null,
      isWishlist: isWantlist,
      dateAdded: isNaN(added) ? new Date().toISOString() : added.toISOString(),
      notes,
    });
    if (!isWantlist) item.pricePaid = priceInNotes(notes);
    const key = keyOf(item);
    if (key && seen.has(key)) { skipped++; continue; }
    if (key) seen.add(key);
    items.push(item);
  }
  if (isWantlist) return { items, skipped };
  const fresh = newToCollection(items, existing);
  return { items: fresh, skipped: skipped + items.length - fresh.length };
}

// ---------- CSV export ----------

/** A row for each copy; those of one item are numbered in the last column. */
export function exportCSV(items) {
  const header = ['Title', 'Artist', 'Format', 'Year', 'Label', 'Catalog #', 'Barcode', 'Genre', 'Condition', 'Sleeve',
                  'Location', 'Rating', 'Favorite', 'Wishlist', 'Date Added', 'Discogs Release', 'Notes', 'Copy', 'Hours Played', 'DLC', 'Steam App',
                  'Price Paid', 'Value', 'Valued', 'Originality', 'Modifications'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = items.flatMap((i) => copiesOf(i).map((c, n, all) => [
    i.title, i.artist, FORMATS[i.format].name, i.year ?? '', i.label, i.catalogNumber, i.barcode, i.genre,
    C[c.condition].short, C[c.sleeveCondition].short, c.location, i.rating || '', i.isFavorite ? 'Yes' : '',
    i.isWishlist ? 'Yes' : '', c.dateAdded, i.discogsID ?? '', c.notes, all.length > 1 ? n + 1 : '',
    ...(n ? ['', '', ''] : [i.playMinutes ? Math.round(i.playMinutes / 0.6) / 100 : '', i.dlc, i.steamID ?? '']),
    ...[c.pricePaid, c.value].map((cents) => (cents == null ? '' : (cents / 100).toFixed(2))), c.valued,
    c.originality && ORIGINALITY[c.originality].name, c.mods,
  ].map(esc).join(',')));
  return [header.map(esc).join(','), ...rows].join('\n');
}

// ---------- Backups ----------

const blobToDataURL = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

export async function makeBackup(items, getArtwork, getPicture) {
  const artwork = {}, pictures = {};
  for (const i of items) {
    for (const id of ownPictures(i)) {
      const blob = await getPicture(id);
      if (blob) pictures[id] = await blobToDataURL(blob);
    }
    if (!i.hasArtwork) continue;
    const blob = await getArtwork(i.id);
    if (blob) artwork[i.id] = await blobToDataURL(blob);
  }
  return JSON.stringify({ app: 'Crate', version: 1, exportedAt: new Date().toISOString(), items, artwork, pictures });
}

/** Accepts a Crate web backup ({items, artwork, pictures}) or the Mac app's library.json (a bare array). */
export async function readBackup(text) {
  const data = JSON.parse(text);
  const rawItems = Array.isArray(data) ? data : data.items;
  if (!Array.isArray(rawItems)) throw new Error("This file isn't a Crate backup.");
  const read = async (urls) => {
    const blobs = new Map();
    for (const [id, url] of Object.entries(urls ?? {})) blobs.set(id, await (await fetch(url)).blob());
    return blobs;
  };
  const artwork = await read(data.artwork), pictures = await read(data.pictures);
  const items = rawItems.map((raw) => {
    const item = normalize(raw);
    item.hasArtwork = artwork.has(item.id); // Mac library.json has no embedded art
    return item;
  });
  return { items, artwork, pictures };
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downscale an image file to a JPEG blob (or another type), longest side ≤ max. */
export async function downscaleImage(file, max = 800, type = 'image/jpeg') {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement('canvas'), {
    width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale),
  });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

