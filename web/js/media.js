// What's inside a cover: the record, tape, disc or cartridge that slides out as an item opens, and the color of a record.
import { dlcList, FORMATS, playTime } from './model.js';

// ---------- The color of a record ----------

export const VINYL_COLORS = {
  Black: '#17171a', White: '#f1efe9', Clear: '#dfe8ec', Gray: '#8d9299', Silver: '#b9bec5', Gold: '#c79a3a', Yellow: '#f3cc35', Orange: '#ee7a29',
  Red: '#cf2b2b', Pink: '#f08fb1', Purple: '#7a45b8', Blue: '#2468c4', Turquoise: '#29b3b0', Green: '#2f9151', Brown: '#79492b',
};
export const VINYL_LOOKS = ['Solid', 'See-through', 'Splatter', 'Marbled', 'Split', 'Picture Disc'];
export const hasTwoColors = (look) => ['Splatter', 'Marbled', 'Split'].includes(look);

const ALSO = {
  oxblood: 'Red', maroon: 'Red', crimson: 'Red', ruby: 'Red', cherry: 'Red', burgundy: 'Red', blood: 'Red', grey: 'Gray', smoke: 'Gray', smoky: 'Gray', smokey: 'Gray',
  teal: 'Turquoise', aqua: 'Turquoise', cyan: 'Turquoise', violet: 'Purple', lavender: 'Purple', lilac: 'Purple', magenta: 'Pink', rose: 'Pink', peach: 'Orange',
  amber: 'Orange', tangerine: 'Orange', copper: 'Orange', mustard: 'Yellow', lemon: 'Yellow', bone: 'White', cream: 'White', ivory: 'White', milky: 'White',
  lime: 'Green', mint: 'Green', olive: 'Green', emerald: 'Green', navy: 'Blue', cobalt: 'Blue', sapphire: 'Blue', bronze: 'Brown', transparent: 'Clear', ultraclear: 'Clear',
};
const BY_WORD = { ...Object.fromEntries(Object.keys(VINYL_COLORS).map((c) => [c.toLowerCase(), c])), ...ALSO };
// "Red Labels" or "Gold Foil Sleeve" is about something else than the record.
const NOT_THE_RECORD = /[\w-]+( (foil|paper|center|centre|printed|text|print))* (labels?|sleeves?|covers?|jackets?|stamp(ed|er|ing)?|foil|lettering|text|print(ing)?|stickers?|obi|numbered|inserts?|logo)\b/g;

/** Reads what Discogs says about a pressing, such as 'LP, Album · Blue Translucent'. `found` is false when it names no color. */
export function readVinylColor(pressing) {
  const [about, ...rest] = pressing.split(' · ');
  const text = rest.join(' ').toLowerCase().replace(NOT_THE_RECORD, ' ').replace(/coke[ -]bottle( (clear|green))?/g, 'translucent green');
  if (/picture disc/i.test(about) || /picture disc/.test(text)) return { look: 'Picture Disc', a: 'Black', b: 'White', found: true };
  const found = [...new Set((text.match(/[a-z]+/g) ?? []).map((w) => BY_WORD[w]).filter(Boolean))];
  const look = /splatter|speckle/.test(text) ? 'Splatter'
    : /marble|swirl|smok|galaxy|cloud|haze/.test(text) ? 'Marbled'
    : /\bsplit\b|\bhalf\b(?![ -]?speed)/.test(text) ? 'Split'
    : /translucent|transparent|clear|see.?through/.test(text) ? 'See-through'
    : found.length > 1 ? 'Marbled' : 'Solid';
  if (look === 'See-through' && found.length > 1 && found.includes('Clear')) found.splice(found.indexOf('Clear'), 1); // "Clear Red" is one color
  if (!found.length && look === 'See-through') found.push('Clear');
  const a = found[0] ?? 'Black';
  return { look, a, b: found[1] ?? (a === 'White' ? 'Black' : 'White'), found: found.length > 0 };
}

/** The color chosen by hand is kept as text: 'Splatter, Red, Black'. */
export const packVinylColor = ({ look, a, b }) => [look, a, ...(hasTwoColors(look) ? [b] : [])].join(', ');
function unpackVinylColor(text) {
  const [look, a, b = a === 'White' ? 'Black' : 'White'] = text.split(',').map((t) => t.trim());
  return VINYL_LOOKS.includes(look) && VINYL_COLORS[a] && VINYL_COLORS[b] ? { look, a, b, found: true } : null;
}

/** {look, a, b, by}: `by` is 'you', 'Discogs', or '' when nothing is known and it's drawn black. */
export function vinylColor(item) {
  const own = unpackVinylColor(item.vinylColor);
  if (own) return { ...own, by: 'you' };
  const read = readVinylColor(item.pressing);
  return { ...read, by: read.found ? 'Discogs' : '' };
}

export function vinylColorName({ look, a, b }) {
  if (look === 'Picture Disc') return look;
  if (hasTwoColors(look)) return `${a} & ${b} ${look}`;
  return look === 'See-through' && a !== 'Clear' ? `See-through ${a}` : a;
}

// ---------- What a game comes on ----------

const CONSOLES = [ // the first that fits
  [/switch/, 'card'], [/\b([23]ds|ds|dsi|vita)\b/, 'card'],
  [/super (nintendo|famicom|nes)|\bsnes\b/, 'snes'], [/nintendo 64|\bn64\b/, 'n64'],
  [/game ?boy|\bgb[ac]?\b/, 'gameBoy'],
  [/game ?cube|\bwii\b|dreamcast|saturn|sega[ -]cd|mega[ -]?cd|cd-?i\b|playstation|\bps ?[1-5x]\b|\bpsp\b|xbox|3do|turbografx-cd|neo geo cd/, 'disc'],
  [/\bnes\b|nintendo entertainment|famicom/, 'nes'],
  [/genesis|mega drive|master system|32x|game gear|atari|colecovision|intellivision|turbografx|pc engine|neo geo|lynx|virtual boy|vectrex|odyssey|wonderswan/, 'cartridge'],
];
export const gameMedium = (console) => CONSOLES.find(([names]) => names.test(console.toLowerCase()))?.[1] ?? 'disc';

/** What's drawn for an item. For hardware and the like, the picture is the thing itself: it comes out of a plain box. */
export const mediumOf = (item) => (item.format === 'videoGame' ? gameMedium(item.artist) : ['gameHardware', 'other'].includes(item.format) ? 'box' : item.format);

// ---------- Drawings ----------
// Records and discs are painted once and then only moved, which is smoother than live shapes. They're shown as pictures:
// Safari's engine leaves a canvas blank that was painted out of sight.

const N = 640, C = N / 2;
const loaded = async (src) => { if (!src) return null; const img = new Image(); img.src = src; try { await img.decode(); return img; } catch { return null; } };
const circle = (g, r, fill) => { g.beginPath(); g.arc(C, C, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } };
const ring = (g, r, width, color) => { circle(g, r); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
const hole = (g, r) => { g.globalCompositeOperation = 'destination-out'; circle(g, r, '#000'); g.globalCompositeOperation = 'source-over'; };
function picture(g, img, r, tint) { // the middle of the cover, or the format's color without one
  g.save();
  circle(g, r, tint);
  g.clip();
  const w = img?.naturalWidth, h = img?.naturalHeight, m = Math.min(w, h);
  if (m) g.drawImage(img, (w - m) / 2, (h - m) / 2, m, m, C - r, C - r, 2 * r, 2 * r);
  g.restore();
}
/** The same "random" numbers every time, so a record keeps its splatter. */
const seeded = (s) => () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; };

function drawRecord(g, img, { look, a, b }, tint) {
  const first = VINYL_COLORS[a], second = VINYL_COLORS[b], random = seeded(7);
  g.save();
  circle(g, C - 1);
  g.clip();
  g.globalAlpha = look !== 'See-through' ? 1 : a === 'Clear' ? 0.42 : 0.72;
  g.fillStyle = first;
  g.fillRect(0, 0, N, N);
  g.globalAlpha = 1;
  g.fillStyle = g.strokeStyle = second;
  if (look === 'Split') g.fillRect(C, 0, C, N);
  if (look === 'Splatter') {
    g.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
      const t = random() * 2 * Math.PI, r = 90 + random() * 235, size = random() ** 3 * 13 + 1.4, to = r + random() * size * 4;
      g.lineWidth = size;
      g.beginPath();
      g.moveTo(C + Math.cos(t) * r, C + Math.sin(t) * r);
      g.lineTo(C + Math.cos(t) * to, C + Math.sin(t) * to);
      g.stroke();
    }
  }
  if (look === 'Marbled') {
    g.globalAlpha = 0.05;
    for (let i = 0; i < 26; i++) {
      let x = random() * N, y = random() * N, t = random() * 6;
      for (let k = 0; k < 90; k++) {
        t += (random() - 0.47) * 0.5;
        x += Math.cos(t) * 7;
        y += Math.sin(t) * 7;
        g.beginPath();
        g.arc(x, y, 16 + 22 * Math.sin((k / 90) * Math.PI) * random(), 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  if (look === 'Picture Disc') picture(g, img, C - 1, tint);
  const dark = look !== 'Picture Disc' && ['Black', 'Brown', 'Purple', 'Blue'].includes(a);
  for (let r = 122; r < C - 10; r += 2.6) ring(g, r, 0.9, dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)');
  for (const r of [156, 196, 232, 274]) ring(g, r, 3.5, dark ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.13)');
  ring(g, C - 3, 5, 'rgba(0,0,0,.22)');
  if (look !== 'Picture Disc') { picture(g, img, 108, tint); ring(g, 108, 1.5, 'rgba(0,0,0,.3)'); }
  g.restore();
  hole(g, 9);
}

function drawDisc(g, img, kind, tint) {
  const silver = g.createLinearGradient(0, 0, N, N);
  silver.addColorStop(0, '#eceff3'); silver.addColorStop(0.5, '#b4bac3'); silver.addColorStop(1, '#e4e8ed');
  circle(g, C - 1, silver);
  if (kind === 'laserDisc') {
    for (let r = 130; r < C - 12; r += 4) ring(g, r, 1, 'rgba(60,60,80,.1)');
    picture(g, img, 104, tint);
    hole(g, 38);
    return;
  }
  if (kind === 'cd') ring(g, 118, 2, 'rgba(60,60,80,.25)'); else picture(g, img, C - 9, tint);
  circle(g, 100, kind === 'bluRay' ? '#8fc0ff' : '#d3d8df');
  circle(g, 72, 'rgba(255,255,255,.55)');
  ring(g, 100, 1.5, 'rgba(0,0,0,.18)');
  hole(g, 42);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (s, n) => esc(s.length > n ? `${s.slice(0, n - 1)}…` : s);
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" font-family="-apple-system, Helvetica, Arial, sans-serif">${inner}</svg>`;
const sticker = (x, y, w, h, { src, tint }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tint}"/>${src ? `<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : ''}`;
const spool = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f2f2f0"/><g stroke="#3a3a3e" stroke-width="${r * 0.28}">${times(3, (i) => `<path d="M${x - r * 0.82} ${y}H${x + r * 0.82}" transform="rotate(${i * 60} ${x} ${y})"/>`)}</g><circle cx="${x}" cy="${y}" r="${r / 2}" fill="#17171a"/>`;

const disc = (size, out, sheen, draw) => ({ w: size, h: size, out, roll: true, html: `<img class="disc" alt="" decoding="sync"><i class="sheen ${sheen}"></i>`, draw });

/** Width and height are parts of the cover's height, as in real life. `out` is how much of it ends up in sight. */
const MEDIA = {
  vinyl: () => disc(0.965, 0.68, 'lp', (g, img, { item, tint }) => drawRecord(g, img, vinylColor(item), tint)),
  laserDisc: () => disc(0.965, 0.68, 'cd', (g, img, { tint }) => drawDisc(g, img, 'laserDisc', tint)),
  cd: () => disc(0.92, 0.66, 'cd', (g, img, { tint }) => drawDisc(g, img, 'cd', tint)),
  dvd: () => disc(0.65, 0.78, 'cd print', (g, img, { tint }) => drawDisc(g, img, 'dvd', tint)),
  bluRay: () => disc(0.7, 0.76, 'cd print', (g, img, { tint }) => drawDisc(g, img, 'bluRay', tint)),
  disc: () => disc(0.65, 0.78, 'cd print', (g, img, { tint }) => drawDisc(g, img, 'dvd', tint)),
  reelToReel: () => ({ w: 0.94, h: 0.94, out: 0.66, roll: true, html: svg(100, 100, `<circle cx="50" cy="50" r="40" fill="#5d3a28"/>
    ${times(9, (i) => `<circle cx="50" cy="50" r="${23 + i * 2}" fill="none" stroke="#6f4833" stroke-width=".5"/>`)}
    <path fill-rule="evenodd" fill="#d9dde2" d="M50 0a50 50 0 1 0 .01 0zM50 8c9 0 17 3 24 8L60 36a16 16 0 0 0-20 0L26 16c7-5 15-8 24-8zM90 60c-3 10-9 18-17 23L62 61c3-3 4-7 4-11l24 0zM10 60c3 10 9 18 17 23L38 61c-3-3-4-7-4-11l-24 0z"/>
    <circle cx="50" cy="50" r="49.3" fill="none" stroke="#9ba1a9" stroke-width="1.2"/><circle cx="50" cy="50" r="13" fill="#eef0f3" stroke="#a6acb4"/>
    <g fill="#4b4f56"><circle cx="50" cy="50" r="4"/>${times(3, (i) => `<rect x="48.8" y="42" width="2.4" height="6" transform="rotate(${i * 120} 50 50)"/>`)}</g>`) }),
  cassette: (of) => ({ w: 0.92, h: 0.58, out: 0.97, turn: true, html: svg(100, 63, `<rect width="100" height="63" rx="4" fill="#cfc9bb"/><rect x="6" y="5" width="88" height="42" rx="3" fill="#fff"/>
    ${sticker(6, 5, 88, 12, of)}<text x="10" y="24.5" font-size="5.4" font-weight="700" fill="#222">${short(of.item.title, 28)}</text>
    <rect x="22" y="28" width="56" height="16" rx="8" fill="#2a2a2e"/><rect x="41" y="31" width="18" height="10" rx="1.5" fill="#6b4a36"/>${spool(31, 36, 5.4)}${spool(69, 36, 5.4)}
    <path d="M20 63l4-12h52l4 12z" fill="#b9b2a2"/><circle cx="33" cy="58" r="1.7" fill="#55524b"/><circle cx="67" cy="58" r="1.7" fill="#55524b"/>`) }),
  eightTrack: (of) => ({ w: 0.74, h: 0.96, out: 0.9, html: svg(74, 96, `<rect width="74" height="96" rx="3" fill="#c9bda4"/><rect x="3" y="3" width="68" height="78" rx="2" fill="#e2d8c2"/>
    ${sticker(7, 7, 60, 58, of)}<text x="7" y="74" font-size="5" font-weight="700" fill="#3b2a18">${short(of.item.title, 21)}</text>
    <rect x="8" y="84" width="58" height="12" fill="#7b7059"/>${[14, 32, 50].map((x) => `<rect x="${x}" y="87" width="10" height="9" fill="#2c261b"/>`).join('')}`) }),
  miniDisc: (of) => ({ w: 0.62, h: 0.585, out: 0.95, html: svg(72, 68, `<rect width="72" height="68" rx="3" fill="#2f8f98"/><rect x="1.5" y="1.5" width="69" height="65" rx="2" fill="#3fb0b8" opacity=".55"/>
    <circle cx="33" cy="34" r="29" fill="#dfe6ea" opacity=".75"/><circle cx="33" cy="34" r="8" fill="#8b949c"/><rect x="6" y="6" width="44" height="17" rx="1.5" fill="#fff"/>
    ${sticker(6, 6, 14, 17, of)}<text x="22" y="16" font-size="4.3" font-weight="700" fill="#143c40">${short(of.item.title, 12)}</text>
    <rect x="54" y="12" width="18" height="44" rx="1.5" fill="#c4cad0"/><path d="M58 16v36M62 16v36" stroke="#98a0a8"/>`) }),
  vhs: (of) => ({ w: 0.54, h: 0.985, out: 0.9, html: svg(54, 98.5, `<rect width="54" height="98.5" rx="2" fill="#1d1d21"/><rect x="2" y="2" width="50" height="94.5" rx="1.5" fill="#29292e"/>
    ${[18, 80].map((y) => `<rect x="6" y="${y - 10}" width="24" height="20" rx="10" fill="#0d0d10"/><circle cx="18" cy="${y}" r="8" fill="#f1f1ee"/><circle cx="18" cy="${y}" r="3.6" fill="#29292e"/>`).join('')}
    <rect x="6" y="33" width="24" height="32" fill="#f4f1e8"/>${sticker(6, 33, 24, 9, of)}<text transform="translate(26.5 63.5) rotate(-90)" font-size="3.7" font-weight="700" fill="#222">${short(of.item.title, 10)}</text>
    <rect x="36" y="4" width="14" height="90.5" rx="1" fill="#1a1a1d"/><path d="M39 6v86M42 6v86M45 6v86" stroke="#303036"/>`) }),
  nes: (of) => ({ w: 0.67, h: 0.75, out: 0.95, html: svg(67, 75, `<path d="M2 0h63a2 2 0 0 1 2 2v66l-4 7H4l-4-7V2a2 2 0 0 1 2-2z" fill="#a5a6a8"/><path d="M0 6h16v62H0z" fill="#959699"/>
    ${times(8, (i) => `<path d="M2 ${12 + i * 7}h12" stroke="#7b7c80" stroke-width="2"/>`)}<rect x="19" y="3" width="44" height="56" fill="#6e6f73"/>${sticker(20, 4, 42, 54, of)}<path d="M36 63h12l-6 7z" fill="#7b7c80"/>`) }),
  snes: (of) => ({ w: 1, h: 0.65, out: 0.86, html: svg(100, 65, `<path d="M18 0h64v5h15a3 3 0 0 1 3 3v52l-6 5H6l-6-5V8a3 3 0 0 1 3-3h15z" fill="#b9b8bd"/><path d="M0 14h14v44H0zM86 14h14v44H86z" fill="#a5a4aa"/>
    ${times(5, (i) => `<path d="M2 ${20 + i * 8}h10M88 ${20 + i * 8}h10" stroke="#8b8a91" stroke-width="2.4"/>`)}<rect x="18" y="6" width="64" height="38" rx="3" fill="#8d8c93"/>${sticker(20, 8, 60, 34, of)}<rect x="30" y="50" width="40" height="15" fill="#a5a4aa"/>`) }),
  n64: (of) => ({ w: 0.92, h: 0.6, out: 0.88, html: svg(92, 60, `<path d="M10 3Q46-5 82 3q9 3 9 12l1 45H0l1-45q0-9 9-12z" fill="#7c7f85"/><path d="M0 52h92v8H0z" fill="#696c72"/>
    <rect x="15" y="7" width="62" height="40" rx="5" fill="#5d6066"/>${sticker(18, 9, 56, 36, of)}<path d="M5 20v26M87 20v26" stroke="#696c72" stroke-width="3"/>`) }),
  gameBoy: (of) => ({ w: 0.47, h: 0.53, out: 1.04, html: svg(57, 65, `<path d="M3 0h47v5h7v57a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#a9abb0"/><rect x="6" y="3" width="42" height="7" rx="3.5" fill="#94969c"/>
    <rect x="6" y="15" width="45" height="41" rx="3" fill="#8b8d93"/>${sticker(8, 17, 41, 37, of)}<path d="M24 59h9l-4.5 4.5z" fill="#7c7e84"/>`) }),
  cartridge: (of) => ({ w: 0.62, h: 0.48, out: 0.95, html: svg(90, 70, `<path d="M8 0h74q8 0 8 9v52l-7 9H7l-7-9V9q0-9 8-9z" fill="#2b2b30"/><path d="M0 50h90v11l-7 9H7l-7-9z" fill="#1f1f23"/>
    <rect x="11" y="6" width="68" height="40" rx="3" fill="#3a3a40"/>${sticker(13, 8, 64, 36, of)}<path d="M20 57h50M20 62h50" stroke="#3a3a40" stroke-width="2"/>`) }),
  card: (of) => ({ w: 0.27, h: 0.39, out: 1.12, html: svg(21, 31, `<rect width="21" height="31" rx="2" fill="#3a3b40"/>${sticker(1.5, 3, 18, 21, of)}<path d="M7.500 27h6l-3 2.500z" fill="#6a6b72"/>`) }), // larger than life, to be seen at all
  digitalGame: ({ item }) => {
    const [amount, unit] = playTime(item).split(' '), n = dlcList(item).length;
    return { w: 0.72, h: 0.82, out: 0.92, html: svg(72, 82, `<rect width="72" height="82" rx="6" fill="#164a59"/><rect x=".5" y=".5" width="71" height="81" rx="5.5" fill="none" stroke="#8fd3e0" stroke-opacity=".5"/>
      <circle cx="36" cy="34" r="20" fill="none" stroke="#7fe0c9" stroke-width="3"/><g fill="#fff" text-anchor="middle">
      ${amount ? `<text x="36" y="37" font-size="${amount.length > 4 ? 10 : 13}" font-weight="800">${esc(amount)}</text><text x="36" y="44" font-size="5">${unit === 'min' ? 'minutes' : 'hours'}</text>` : '<path d="M31 25.500v17l14-8.500z"/>'}
      <text x="36" y="66" font-size="6" font-weight="700">${amount ? 'Played' : 'Not Played Yet'}</text>${n ? `<text x="36" y="74" font-size="5" opacity=".85">${n} DLC</text>` : ''}</g>`) };
  },
};
const CARTON = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><path d="M-50-50h200v200h-200z" fill="#c79a66"/><path d="M-50-50h200V7h-200z" fill="#b38553"/><path d="M43-50h14v80l-3.500-3-3.500 3-3.500-3-3.500 3z" fill="#e3c79b"/>
  <g fill="none" stroke="#7d5830" stroke-width="2"><path d="M74 88V74M70 78l4-4 4 4M86 88V74M82 78l4-4 4 4M68 91h24"/></g></svg>`;

// ---------- The cover and what's in it ----------

const ease = (v) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

/**
 * A cover with its medium behind it, as large as fits. `cover` is the cover's HTML, `src` its picture (or null), `ar` its shape.
 * pose(out, open) moves the medium: `out` 0 is inside, 1 is out; `open` is how far the item has come from the shelf.
 */
export function makeKit(item, { cover, src, ar, width, height }) {
  const of = { item, src, tint: FORMATS[item.format].tint };
  const medium = MEDIA[mediumOf(item)]?.(of);
  // Not every picture has its format's usual shape. What's inside has to fit behind it.
  const wide = medium && (medium.turn ? medium.h : medium.w);
  const fit = medium ? Math.min(1, (ar * 0.98) / wide) : 1;
  const span = medium ? ar + medium.out * medium.w * fit : ar * 1.72;
  const h = Math.floor(Math.min(height, width / span)), w = Math.round(h * ar);
  const el = document.createElement('div');
  el.className = `kit${medium ? '' : ' boxed'}`;
  const size = (sw, sh) => `width:${sw}px;height:${sh}px`;
  el.style.cssText = size(w, h);
  const mw = medium && medium.w * fit * h, mh = medium && medium.h * fit * h;
  el.innerHTML = `<div class="kit-cover">${cover}</div>${medium ? `<div class="kit-medium" aria-hidden="true" style="${size(mw, mh)}">${medium.html}</div>` : `<div class="kit-carton" aria-hidden="true">${CARTON}</div>`}`;
  const front = el.firstElementChild, back = el.lastElementChild, first = back.firstElementChild;

  const kit = { el, w, h, ar, src, total: span * h, item };
  if (medium) {
    const from = (w - mw) / 2, to = w - mw * (1 - medium.out), y = (h - mh) / 2;
    kit.pose = (out) => {
      back.style.visibility = out < 0.01 ? 'hidden' : '';
      const turn = medium.turn ? ` rotate(${90 * (1 - ease((out - 0.5) / 0.45))}deg)` : '';
      back.style.transform = `translate(${from + (to - from) * out}px, ${y}px)${turn}`;
      if (medium.roll) first.style.transform = `rotate(${(out - 1) * 150}deg)`;
    };
  } else {
    // The box closes around the picture on its way over, then lets it out.
    kit.pose = (out, open) => {
      back.style.opacity = ease((open - 0.35) / 0.4);
      front.style.transform = `translateX(${out * 0.72 * w}px)`;
    };
  }
  /** Draws a record or disc; resolves once that's done. */
  let latest = 0, url = null;
  kit.paint = async () => {
    if (!medium?.draw) return;
    const mine = ++latest;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = N;
    medium.draw(canvas.getContext('2d'), await loaded(kit.src), of);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve); });
    if (!blob || mine !== latest) return; // a newer color is on its way
    const next = URL.createObjectURL(blob);
    await loaded(next);
    if (mine !== latest) { URL.revokeObjectURL(next); return; }
    first.src = next;
    if (url) URL.revokeObjectURL(url);
    url = next;
  };
  kit.forget = () => { latest++; if (url) URL.revokeObjectURL(url); };
  kit.painted = kit.paint();
  return kit;
}

/** Everything a kit shows apart from its cover's picture: when this changes, it has to be made again. */
export const kitKey = (item) => JSON.stringify([mediumOf(item), item.format, item.title, item.hasArtwork, ...(item.format === 'digitalGame' ? [playTime(item), item.dlc] : [])]);
