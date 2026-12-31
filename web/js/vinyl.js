// The records in a sleeve and their colors: read from what Discogs says about the pressing, or chosen by hand.
import { trackList } from './model.js';

export const VINYL_COLORS = {
  Black: '#17171a', Gray: '#8d9299', Silver: '#b9bec5', White: '#f1efe9', Clear: '#dfe8ec', Cream: '#eee0bd', Tan: '#cfa87a', Brown: '#6b3a2c',
  Gold: '#c79a2c', Mustard: '#d9b45c', Yellow: '#f3cc35', Orange: '#ee7a29', Salmon: '#f0bba9', Red: '#cf2b2b', Raspberry: '#b0123a', Maroon: '#6f1a28',
  'Light Pink': '#ecd6df', Pink: '#f2a6c1', 'Hot Pink': '#ea4f93', Lavender: '#b9a5dc', Purple: '#7a45b8',
  Navy: '#1d2f5e', Blue: '#2468c4', 'Sky Blue': '#2c97dc', 'Light Blue': '#a9d3ec', Teal: '#0b7894', Turquoise: '#29b3b0', Mint: '#a9dfc4', Lime: '#a4d233', Green: '#2f9151', 'Dark Green': '#1d4d36',
};
export const VINYL_LOOKS = ['Solid', 'Swirl', 'Marbled', 'Smoke', 'Rings', 'Splatter', 'Split', 'Picture Disc'];
export const AMOUNTS = ['A Little', 'Some', 'A Lot'];
export const MOST_COLORS = 4;
export const hasMoreColors = (look) => !['Solid', 'Picture Disc', 'Photo'].includes(look);
export const hasAmount = (look) => hasMoreColors(look) && look !== 'Split';

const ALSO = {
  Black: 'onyx', Gray: 'grey, smoke, smoky, smokey, charcoal', White: 'milky, milky clear', Clear: 'transparent, ultraclear, ultra clear, crystal', Cream: 'bone, ivory, eggshell, vanilla', Tan: 'beige, sand, khaki',
  Brown: 'bronze, chocolate', Gold: 'golden', Mustard: 'custard, honey, butterscotch', Yellow: 'lemon, canary', Orange: 'amber, tangerine, copper, pumpkin', Salmon: 'peach, coral, apricot', Red: 'crimson, ruby, cherry, blood, blood red, scarlet', Maroon: 'oxblood, burgundy, dark red, deep red, wine',
  'Light Pink': 'pale pink, baby pink, pastel pink, soft pink', Pink: 'rose', 'Hot Pink': 'magenta, neon pink, fuchsia, dark pink', Lavender: 'lilac, light purple, pale purple', Purple: 'violet, grape',
  Navy: 'navy blue, dark blue, midnight blue, deep blue', Blue: 'cobalt, sapphire, royal blue', 'Sky Blue': 'bright blue, cyan', 'Light Blue': 'baby blue, pale blue, powder blue, ice blue, pastel blue', Teal: 'mercury blue, petrol, petrol blue', Turquoise: 'aqua, aquamarine',
  Mint: 'mint green, light green, pale green, seafoam, seafoam green, pastel green', Lime: 'lime green, neon green', Green: 'emerald, emerald green', 'Dark Green': 'forest green, olive, olive green, deep green',
};
const BY_WORD = {};
for (const c of Object.keys(VINYL_COLORS)) for (const word of [c.toLowerCase(), ...(ALSO[c]?.split(', ') ?? [])]) BY_WORD[word] = c;
// Longer names first, because "blue" is also in "sky blue".
const COLOR_NAMES = new RegExp(`\\b(${Object.keys(BY_WORD).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g');
const colorsIn = (text) => [...new Set((text.match(COLOR_NAMES) ?? []).map((w) => BY_WORD[w]))];
// "Red Labels" or "Gold Foil Sleeve" is about something else than the record.
const NOT_THE_RECORD = /[\w-]+( (foil|paper|center|centre|printed|text|print))* (labels?|sleeves?|covers?|jackets?|stamp(ed|er|ing)?|foil|lettering|text|print(ing)?|stickers?|obi|numbered|inserts?|logo)\b/g;
const contrast = (color) => (['White', 'Cream', 'Clear', 'Silver'].includes(color) ? 'Black' : 'White');

/** Reads what Discogs says about a pressing, such as 'LP, Album · Blue Translucent'. `found` is false when it names no color. */
export function readVinylColor(pressing) {
  const [about, ...rest] = pressing.split(' · ');
  const text = rest.join(' ').toLowerCase().replace(NOT_THE_RECORD, ' ').replace(/-/g, ' ').replace(/coke bottle( (clear|green))?/g, 'translucent green')
    .replace(/\bsmok(y|ey|e) (clear|translucent|transparent)|(clear|translucent|transparent) smoke?y?\b/g, 'translucent gray').replace(/\brainbow\b/g, 'red cream dark green yellow');
  if (/picture disc/i.test(about) || /picture disc/.test(text)) return { look: 'Picture Disc', colors: ['Black'], clear: false, amount: 'Some', found: true };
  const look = /splatt?er|spatter|speckle|starburst/.test(text) ? 'Splatter'
    : /cornetto|colou?r in colou?r/.test(text) ? 'Rings'
    : /swirl|cyclone|a ?side ?\/ ?b ?side/.test(text) ? 'Swirl'
    : /marble/.test(text) ? 'Marbled'
    : /smok|galaxy|cloud|haze|nebula/.test(text) ? 'Smoke'
    : /\bsplit\b|\bhalf\b(?! ?speed)|tri ?colou?r/.test(text) ? 'Split' : '';
  let clear = /translucent|transparent|see.?through|\bclear\b/.test(text);
  // What's in brackets is mostly the color's fancy name: "White [Cream]" is one color.
  let colors = colorsIn(text.replace(/[[(][^\])]*[\])]/g, ' '));
  if (colors.length < (look ? 2 : 1)) colors = colorsIn(text);
  if (!look && colors.length > 1 && colors.includes('Clear')) colors.splice(colors.indexOf('Clear'), 1); // "Clear Red" is one color
  if (look && colors[0] === 'Clear') clear = false; // only the part that says so
  if (look === 'Smoke' && colors.includes('Black')) colors = ['Black', ...colors.filter((c) => c !== 'Black')]; // a galaxy is a dark one with some color in it
  const found = colors.length > 0 || look === 'Marbled';
  if (!colors.length) colors = look === 'Marbled' ? ['Cream', 'Gray'] : ['Black'];
  const drawn = look || (colors.length > 1 ? 'Marbled' : 'Solid');
  if (hasMoreColors(drawn) && colors.length < 2) colors.push(contrast(colors[0]));
  return { look: drawn, colors: colors.slice(0, MOST_COLORS), clear, amount: look === 'Smoke' && colors[0] === 'Black' ? 'A Little' : 'Some', found };
}

const HEX = /^#[0-9a-f]{6}$/, PICTURE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
export const hexOf = (color) => VINYL_COLORS[color] ?? color;

/** A color chosen by hand is kept as text: 'Splatter, See-through, A Lot, Red, Black, #12ab9f'. A photo is 'Photo, data:image/jpeg;base64,…'. */
export function packVinylColor({ look, colors, clear, amount, photo }) {
  if (look === 'Photo') return `Photo, ${photo}`;
  if (look === 'Picture Disc') return look;
  return [look, ...(clear ? ['See-through'] : []), ...(hasAmount(look) && amount !== 'Some' ? [amount] : []), ...colors.slice(0, hasMoreColors(look) ? MOST_COLORS : 1)].join(', ');
}
export function unpackVinylColor(text) {
  let [look, ...rest] = text.split(', ').map((t) => t.trim());
  if (look === 'Photo') return PICTURE.test(rest[0]) ? { look, photo: rest[0], colors: ['Black'], clear: false, amount: 'Some' } : null;
  if (look === 'See-through') [look, rest] = ['Solid', ['See-through', ...rest]]; // as it was written before patterns could be see-through
  if (!VINYL_LOOKS.includes(look)) return null;
  const clear = rest.includes('See-through'), amount = rest.find((t) => AMOUNTS.includes(t)) ?? 'Some';
  const colors = rest.filter((t) => t !== 'See-through' && !AMOUNTS.includes(t));
  if (!colors.every((c) => VINYL_COLORS[c] || HEX.test(c)) || (!colors.length && look !== 'Picture Disc')) return null;
  if (!colors.length) colors.push('Black');
  if (hasMoreColors(look) && colors.length < 2) colors.push(contrast(colors[0]));
  return { look, colors: colors.slice(0, MOST_COLORS), clear, amount };
}

// ---------- How many there are ----------

export const MOST_RECORDS = 12;
const COUNTED = /^(\d+) × /;
/** Whether Discogs said how many records there are. Pressings looked up by an earlier version don't. */
export const isCounted = (pressing) => COUNTED.test(pressing);
/** To show it. How many of one kind there are is next to their color already. */
export const pressingText = (pressing) => pressing.replace(pressing.includes('\n') ? /^1 × /gm : COUNTED, '');

/** What the sleeve holds by itself: [{pressing, inches}], one for each record. */
function pressed(item) {
  const all = item.pressing.split('\n').flatMap((line) => {
    const pressing = line.replace(COUNTED, ''), inches = Number(/(?:^|[ ,(])(7|10)"/.exec(pressing.split(' · ')[0])?.[1] ?? 12);
    return Array(Math.min(MOST_RECORDS, Number(COUNTED.exec(line)?.[1] ?? 1) || 1)).fill({ pressing, inches });
  }).slice(0, MOST_RECORDS);
  if (isCounted(item.pressing)) return all;
  // Side C is on a second record.
  const tracks = trackList(item), sides = tracks?.exact ? tracks.list.map((t) => /^([A-X])\d*$/.exec(t.n ?? '')?.[1]).filter(Boolean) : [];
  const last = sides.length ? sides.reduce((x, y) => (y > x ? y : x)).charCodeAt(0) - 64 : 0;
  return Array(Math.max(1, Math.ceil(last / 2))).fill(all[0]);
}

// By hand it's a line for each record, or one for all of them; 'Discogs' where nothing was chosen. '3 ×' comes first if their number was.
const AUTO = 'Discogs';
function byHand(text) {
  const lines = text.split('\n'), count = /^(\d+) ×$/.exec(lines[0]);
  if (count) lines.shift();
  return { count: count && Math.max(1, Math.min(MOST_RECORDS, Number(count[1]))), lines };
}
const chosenFor = ({ lines }, n) => (lines.length > 1 ? lines[n] : lines[0]) || AUTO;
function pack(item, count, lines) {
  const all = lines.every((l) => l === lines[0]) ? (lines[0] === AUTO ? [] : [lines[0]]) : lines;
  return [...(count && count !== pressed(item).length ? [`${count} ×`] : []), ...all].join('\n');
}

export const recordCount = (item) => byHand(item.vinylColor).count ?? pressed(item).length;

/** The item's `vinylColor` with another color for record `n`, or for all of them when that's null. No `color` goes back to Discogs'. */
export function withRecordColor(item, n, color) {
  const mine = byHand(item.vinylColor);
  return pack(item, mine.count, Array.from({ length: recordCount(item) }, (_, i) => (n == null || i === n ? color || AUTO : chosenFor(mine, i))));
}
/** The same with another number of records. */
export function withRecordCount(item, count) {
  const mine = byHand(item.vinylColor);
  return pack(item, count, Array.from({ length: count }, (_, i) => chosenFor(mine, i)));
}

/** {look, colors, clear, amount, photo, by} of a record: `by` is 'you', 'Discogs', or '' when nothing is known and it's drawn black. */
export function vinylColor(item, n = 0) {
  const own = unpackVinylColor(chosenFor(byHand(item.vinylColor), n));
  if (own) return { ...own, by: 'you' };
  const all = pressed(item), { found, ...read } = readVinylColor((all[n] ?? all[0]).pressing);
  return { ...read, by: found ? 'Discogs' : '' };
}
/** Every record in the sleeve: its color and its size in inches. */
export function vinylRecords(item) {
  const all = pressed(item);
  return Array.from({ length: recordCount(item) }, (_, n) => ({ ...vinylColor(item, n), inches: (all[n] ?? all[0]).inches }));
}

/** The same with changes made by hand, with as many colors as the pattern needs. */
export function changeVinylColor(now, change) {
  const next = { ...now, ...change };
  if (next.look !== 'Photo') delete next.photo;
  if (hasMoreColors(next.look) && next.colors.length < 2) next.colors = [next.colors[0], contrast(next.colors[0])];
  return packVinylColor(next);
}

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** What to call a color: one of your own is called after the closest one with a name. */
export function colorName(color) {
  if (VINYL_COLORS[color]) return color;
  const mine = parts(color), far = (c) => parts(VINYL_COLORS[c]).reduce((sum, v, i) => sum + (v - mine[i]) ** 2, 0);
  return Object.keys(VINYL_COLORS).filter((c) => c !== 'Clear').reduce((a, b) => (far(b) < far(a) ? b : a));
}

export function vinylColorName({ look, colors, clear }) {
  if (look === 'Picture Disc') return look;
  if (look === 'Photo') return 'From a Photo';
  const names = [...new Set(colors.map(colorName))].slice(0, hasMoreColors(look) ? MOST_COLORS : 1);
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
  return `${clear && names[0] !== 'Clear' ? 'See-through ' : ''}${all}${look === 'Solid' ? '' : ` ${look}`}`;
}
