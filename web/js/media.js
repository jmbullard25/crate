// What's inside a cover: the record, tape, disc or cartridge that slides out as an item opens. See vinyl.js for the color of a record, and cart.js for that of a cartridge.
import { cartColor, dyed, hasShell } from './cart.js';
import { drawingOf } from './hardware.js';
import { dlcList, FORMATS, playTime } from './model.js';
import { N, paint } from './paint.js';
import { hexOf, vinylRecords } from './vinyl.js';

// ---------- What a game comes on ----------

const CONSOLES = [ // the first that fits; "NES/Famicom" is an NES, so those come before their Japanese versions
  [/switch ?2/, 'switch2'], [/switch/, 'card'], [/\bvita\b/, 'vita'], [/\b3ds\b/, 'ds3'], [/\b(2ds|ds|dsi)\b/, 'ds'],
  [/super (nintendo|nes)|\bsnes\b/, 'snes'], [/super famicom/, 'superFamicom'], [/nintendo 64|\bn64\b/, 'n64'],
  [/game ?boy advance|\bgba\b/, 'gameBoyAdvance'], [/game ?boy colou?r|\bgbc\b/, 'gameBoyColor'], [/game ?boy|\bgb\b/, 'gameBoy'],
  [/game ?cube/, 'miniDVD'], [/\bpsp\b|playstation portable|\bumd\b/, 'umd'],
  [/\bwii\b|\bwii ?u\b|dreamcast|saturn|sega[ -]cd|mega[ -]?cd|cd-?i\b|playstation|\bps ?[1-5x]\b|xbox|3do|turbografx-cd|neo geo cd|amiga cd|jaguar cd/, 'disc'],
  [/\bnes\b|nintendo entertainment/, 'nes'], [/famicom/, 'famicom'], [/virtual boy/, 'virtualBoy'],
  [/master system/, 'masterSystem'], [/game gear/, 'gameGear'], [/turbografx|pc engine|hucard/, 'huCard'], [/neo geo(?! pocket)/, 'neoGeo'],
  [/lynx/, 'lynx'], [/jaguar/, 'jaguar'], [/atari st\b|amiga|ms-?dos|\bdos\b|macintosh|3\.5/, 'floppy'], [/commodore|\bc64\b|apple ii|atari (400|800)|5\.25/, 'floppy5'],
  [/atari/, 'atari'], [/intellivision/, 'intellivision'],
  [/genesis|mega ?drive|32x|colecovision|vectrex|odyssey|wonderswan|neo geo pocket|\bmsx\b|channel f/, 'cartridge'],
];
export const gameMedium = (console) => CONSOLES.find(([names]) => names.test(console.toLowerCase()))?.[1] ?? 'disc';

/** What's drawn for an item. The picture of something else is the thing itself: it comes out of a plain box. So does hardware without a drawing, see hardware.js. */
export const mediumOf = (item) => (item.format === 'videoGame' ? gameMedium(item.artist) : ['gameHardware', 'other'].includes(item.format) ? 'box' : item.format);

// ---------- Drawings ----------
// Records and discs are painted once (see paint.js) and then only moved, which is smoother than live shapes. They're shown as pictures:
// Safari's engine leaves a canvas blank that was painted out of sight.

const loaded = async (src) => { if (!src) return null; const img = new Image(); img.src = src; try { await img.decode(); return img; } catch { return null; } };

let painter = null, jobs = 0;
const waiting = new Map();
/** The picture of a record or disc, painted off the page's own thread. null when this browser can't. */
function inWorker(bitmap, job) {
  if (painter === false || !window.OffscreenCanvas) return null;
  try {
    painter ??= Object.assign(new Worker(new URL('./paint.js', import.meta.url), { type: 'module' }), {
      onmessage: ({ data }) => { waiting.get(data.id)?.(data.blob); waiting.delete(data.id); },
      onerror: () => { painter = false; for (const resolve of waiting.values()) resolve(null); waiting.clear(); },
    });
    return new Promise((resolve) => { waiting.set(++jobs, resolve); painter.postMessage({ id: jobs, img: bitmap, job }, bitmap ? [bitmap] : []); });
  } catch { return null; }
}
async function paintJob(src, job) {
  const img = await loaded(src);
  const small = () => { const m = Math.max(img.naturalWidth, img.naturalHeight), k = Math.min(1, 900 / m); return createImageBitmap(img, { resizeWidth: Math.round(img.naturalWidth * k), resizeHeight: Math.round(img.naturalHeight * k) }); };
  const blob = await inWorker(img && await small().catch(() => null), job);
  if (blob) return blob;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  paint(canvas.getContext('2d'), img && await small().catch(() => null), job);
  return new Promise((resolve) => { canvas.toBlob(resolve); });
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (s, n) => esc(s.length > n ? `${s.slice(0, n - 1)}…` : s);
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" font-family="-apple-system, Helvetica, Arial, sans-serif">${inner}</svg>`;
const sticker = (x, y, w, h, { src, tint }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tint}"/>${src ? `<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : ''}`;
const spool = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f2f2f0"/><g stroke="#3a3a3e" stroke-width="${r * 0.28}">${times(3, (i) => `<path d="M${x - r * 0.82} ${y}H${x + r * 0.82}" transform="rotate(${i * 60} ${x} ${y})"/>`)}</g><circle cx="${x}" cy="${y}" r="${r / 2}" fill="#17171a"/>`;

const disc = (kind, size, out, sheen = 'cd print') => ({ kind, w: size, h: size, out, roll: true, html: `<span class="turn"></span><i class="sheen ${sheen}"></i>` });

/** Width and height are parts of the cover's height, as in real life. `out` is how much of it ends up in sight. */
const MEDIA = {
  vinyl: () => disc('vinyl', 0.965, 0.68, 'lp'),
  laserDisc: () => disc('laserDisc', 0.965, 0.68, 'cd'),
  cd: () => disc('cd', 0.92, 0.66, 'cd'),
  dvd: () => disc('dvd', 0.65, 0.78),
  hdDVD: () => disc('dvd', 0.7, 0.76),
  bluRay: () => disc('bluRay', 0.7, 0.76),
  uhd: () => disc('uhd', 0.7, 0.76),
  disc: () => disc('dvd', 0.65, 0.78),
  miniDVD: () => disc('mini', 0.5, 0.9), // GameCube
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
  n64: (of) => ({ w: 0.92, h: 0.59, out: 0.9, html: svg(117, 75, `<path d="M6 10.500Q58.500-9 111 10.500q6 2.300 6 8.500v52a4 4 0 0 1-4 4H94v-3H23v3H4a4 4 0 0 1-4-4V19q0-6.200 6-8.500z" fill="#8e9095"/>
    <path d="M1 19q0-5.500 5.500-7.600Q58.500-8 110.500 11.400q5.500 2.100 5.500 7.600" fill="none" stroke="#a6a8ad" stroke-width="1.600"/><path d="M0 66h23v9H4a4 4 0 0 1-4-4zM94 66h23v5a4 4 0 0 1-4 4H94zM23 66h71v6H23z" fill="#7f8186"/>
    <path d="M23 5.300V75M94 5.300V75" stroke="#66686d" stroke-width="1.200"/><path d="M24.200 5V72M95.200 5.600V75" stroke="#a6a8ad" stroke-width=".8"/><path d="M0 53h8.500q4 0 4 4v9M117 53h-8.500q-4 0-4 4v9" fill="none" stroke="#74767b" stroke-width="1.200"/>
    <path d="M31 8.300Q58.500 1.700 86 8.300q3.500.9 3.500 4.400V58a4 4 0 0 1-4 4h-54a4 4 0 0 1-4-4V12.700q0-3.500 3.500-4.400z" fill="#66686d"/>
    <clipPath id="n64"><path d="M31.500 9.500Q58.500 3.100 85.500 9.500q2.800.7 2.800 3.500V57.700a3 3 0 0 1-3 3h-53.600a3 3 0 0 1-3-3V13q0-2.800 2.800-3.500z"/></clipPath><g clip-path="url(#n64)">${sticker(28.500, 5.500, 60, 55.500, of)}</g>`) }),
  // Handheld games are drawn larger than life next to their box, to be seen at all.
  gameBoy: (of) => ({ w: 0.47, h: 0.53, out: 1.04, html: svg(57, 65, `<path d="M3 0h47v5h7v57a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#a9abb0"/><rect x="6" y="3" width="42" height="7" rx="3.5" fill="#94969c"/>
    <rect x="6" y="15" width="45" height="41" rx="3" fill="#8b8d93"/>${sticker(8, 17, 41, 37, of)}<path d="M24 59h9l-4.5 4.5z" fill="#7c7e84"/>`) }),
  gameBoyColor: (of) => ({ w: 0.47, h: 0.53, out: 1.04, html: svg(57, 65, `<path d="M3 1.500q25.500-3 51 0a3 3 0 0 1 3 3V62a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V4.500a3 3 0 0 1 3-3z" fill="#a59cc9"/>
    <path d="M9 4.500q19.500-2.500 39 0a3 3 0 0 1 0 6q-19.500-2-39 0a3 3 0 0 1 0-6z" fill="#fff" opacity=".28"/><rect x="6.500" y="14" width="44" height="41" rx="4" fill="#efeaf8" opacity=".75"/>${sticker(8, 15.5, 41, 38, of)}
    <path d="M3 1.500q25.500-3 51 0v2q-25.500-3-51 0z" fill="#fff" opacity=".4"/>`) }),
  gameBoyAdvance: (of) => ({ w: 0.6, h: 0.375, out: 1.02, html: svg(57, 35.6, `<path d="M2.500 0h52a2.500 2.500 0 0 1 2.500 2.500V9l-2 1.500V33a2.600 2.600 0 0 1-2.600 2.600H4.600A2.600 2.600 0 0 1 2 33V10.500L0 9V2.500A2.500 2.500 0 0 1 2.500 0z" fill="#56575f"/>
    <path d="M0 5.500V2.500A2.500 2.500 0 0 1 2.500 0h52A2.500 2.500 0 0 1 57 2.500v3q-28.500-3-57 0z" fill="#6b6c75"/><rect x="6" y="6.500" width="45" height="23" rx="2.500" fill="#3f4047"/>${sticker(7.2, 7.7, 42.6, 20.6, of)}<path d="M25.500 31.200h6l-3 2.800z" fill="#8a8b94"/>`) }),
  ds: (of) => ({ w: 0.36, h: 0.38, out: 1.06, html: svg(33, 35, `<path d="M1.500 0h28L33 3.500v30a1.500 1.500 0 0 1-1.500 1.500h-30A1.500 1.500 0 0 1 0 33.500v-32A1.500 1.500 0 0 1 1.500 0z" fill="#3b3c42"/><rect x="2" y="4" width="29" height="24" rx="1" fill="#2a2b30"/>${sticker(2.8, 4.8, 27.4, 22.4, of)}<path d="M13.500 30h6l-3 2.800z" fill="#77787f"/>`) }),
  ds3: (of) => ({ w: 0.36, h: 0.38, out: 1.06, html: svg(33, 35, `<path d="M1.500 0h27A1.500 1.500 0 0 1 30 1.500V4h1.500A1.500 1.500 0 0 1 33 5.500v28a1.500 1.500 0 0 1-1.500 1.500h-30A1.500 1.500 0 0 1 0 33.500v-32A1.500 1.500 0 0 1 1.500 0z" fill="#d3d5da"/><rect x="2" y="5.500" width="29" height="22.500" rx="1" fill="#b4b7be"/>${sticker(2.8, 6.3, 27.4, 20.9, of)}<path d="M13.500 30h6l-3 2.800z" fill="#8c9098"/>`) }),
  vita: (of) => ({ w: 0.27, h: 0.37, out: 1.1, html: svg(22, 30, `<path d="M2 0h18a2 2 0 0 1 2 2v26a2 2 0 0 1-2 2H5l-5-4V2a2 2 0 0 1 2-2z" fill="#26282f"/>${sticker(1.8, 2.5, 18.4, 19, of)}<path d="M7 25.500h11" stroke="#4d505a" stroke-width="1.400"/>`) }),
  umd: (of) => ({ w: 0.52, h: 0.52, out: 0.95, html: svg(65, 65, `<path d="M32.500 0A32.500 32.500 0 0 1 65 32.500V60a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V32.500A32.500 32.500 0 0 1 32.500 0z" fill="#e6e8ec"/><circle cx="32.500" cy="32.500" r="29" fill="#aeb4bf"/><circle cx="32.500" cy="32.500" r="29" fill="none" stroke="#fff" stroke-width="1.200"/>
    <clipPath id="umd"><circle cx="32.500" cy="32.500" r="25.500"/></clipPath><g clip-path="url(#umd)">${sticker(7, 7, 51, 51, of)}</g><circle cx="32.500" cy="32.500" r="7" fill="#dfe2e7" stroke="#9aa0ab"/><circle cx="32.500" cy="32.500" r="2.500" fill="#8a909b"/>`) }),
  famicom: (of) => ({ w: 0.8, h: 0.52, out: 0.95, html: svg(108, 70, `<path d="M4 0h100a4 4 0 0 1 4 4v52l-7 5v9H7v-9l-7-5V4a4 4 0 0 1 4-4z" fill="#c33b34"/><path d="M0 48h108v8l-7 5v9H7v-9l-7-5z" fill="#a52f2a"/><rect x="12" y="6" width="84" height="38" rx="2" fill="#8f2823"/>${sticker(14, 8, 80, 34, of)}<path d="M20 55h68M20 60h68" stroke="#8f2823" stroke-width="2"/>`) }),
  superFamicom: (of) => ({ w: 0.86, h: 0.58, out: 0.92, html: svg(128, 86, `<path d="M22 0h84q22 0 22 24v56a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V24Q0 0 22 0z" fill="#b6b7bb"/><path d="M0 60h128v20a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill="#a4a5aa"/><rect x="17" y="7" width="94" height="48" rx="7" fill="#8b8c92"/>${sticker(20, 10, 88, 42, of)}<rect x="42" y="66" width="44" height="20" fill="#93949a"/>`) }),
  virtualBoy: (of) => ({ w: 0.55, h: 0.5, out: 1, html: svg(66, 60, `<path d="M3 0h60a3 3 0 0 1 3 3v50l-5 7H5l-5-7V3a3 3 0 0 1 3-3z" fill="#2a2a2f"/><path d="M0 9h66" stroke="#b3242b" stroke-width="2"/><rect x="7" y="14" width="52" height="33" rx="2" fill="#17171a"/>${sticker(8.5, 15.5, 49, 30, of)}<path d="M30 52h6l-3 3.500z" fill="#b3242b"/>`) }),
  masterSystem: (of) => ({ w: 0.62, h: 0.42, out: 0.98, html: svg(108, 73, `<path d="M3 0h102a3 3 0 0 1 3 3v60l-5 10H5L0 63V3a3 3 0 0 1 3-3z" fill="#26262a"/>${times(9, (i) => `<path d="M${5 + i * 12.2} 2v9" stroke="#3c3c42" stroke-width="5"/>`)}<rect x="12" y="15" width="84" height="38" fill="#c22f33"/>${sticker(14, 21, 80, 30, of)}<path d="M50 58h8l-4 5z" fill="#6a6a72"/>`) }),
  gameGear: (of) => ({ w: 0.52, h: 0.51, out: 1.02, html: svg(68, 67, `<path d="M9 0h50l9 8v55a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V8z" fill="#2c2c31"/><path d="M14 4.500h40" stroke="#48484f" stroke-width="3" stroke-linecap="round"/><rect x="7" y="12" width="54" height="41" rx="3" fill="#1b1b1f"/>${sticker(9, 14, 50, 37, of)}<path d="M30 57.500h8l-4 5z" fill="#6a6a72"/>`) }),
  huCard: (of) => ({ w: 0.42, h: 0.67, out: 0.98, html: svg(54, 86, `<rect width="54" height="86" rx="3" fill="#f3f3f1"/>${sticker(3, 3, 48, 55, of)}<rect y="62" width="54" height="24" rx="3" fill="#26262b"/><g fill="#d6b25e">${times(15, (i) => `<rect x="${4.5 + i * 3}" y="72" width="2" height="12"/>`)}</g>`) }),
  neoGeo: (of) => ({ w: 0.7, h: 0.92, out: 0.88, html: svg(146, 190, `<path d="M6 0h134a6 6 0 0 1 6 6v158l-10 26H10L0 164V6a6 6 0 0 1 6-6z" fill="#202024"/><path d="M0 146h146v18l-10 26H10L0 164z" fill="#17171a"/>${times(5, (i) => `<path d="M16 ${154 + i * 7}h114" stroke="#303036" stroke-width="3"/>`)}<rect x="14" y="14" width="118" height="122" rx="4" fill="#37373d"/>${sticker(18, 18, 110, 114, of)}`) }),
  atari: (of) => ({ w: 0.54, h: 0.62, out: 0.97, html: svg(82, 94, `<path d="M3 0h76a3 3 0 0 1 3 3v84l-3 7H3l-3-7V3a3 3 0 0 1 3-3z" fill="#222226"/><path d="M0 3a3 3 0 0 1 3-3h76a3 3 0 0 1 3 3v11H0z" fill="#303036"/>${times(16, (i) => `<path d="M${4 + i * 4.95} 74v18" stroke="#36363c" stroke-width="2"/>`)}<rect x="7" y="19" width="68" height="50" fill="#111113"/>${sticker(8.5, 20.5, 65, 47, of)}`) }),
  lynx: (of) => ({ w: 0.5, h: 0.53, out: 1.02, html: svg(56, 60, `<path d="M2 7h52a2 2 0 0 1 2 2v49a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" fill="#3b3c42"/><path d="M5 0h46q4 0 4 4v5H1V4q0-4 4-4z" fill="#53545b"/>${sticker(4, 12, 48, 36, of)}<g fill="#d6b25e">${times(17, (i) => `<rect x="${3.4 + i * 2.95}" y="52" width="1.900" height="7"/>`)}</g>`) }),
  jaguar: (of) => ({ w: 0.66, h: 0.58, out: 0.96, html: svg(112, 98, `<path fill-rule="evenodd" d="M22 0h68q12 0 14 14l3 10h5v66l-5 8H5l-5-8V24h5L8 14Q10 0 22 0zM26 8q-6 0-7 6l-1 4h76l-1-4q-1-6-7-6z" fill="#26262a"/><rect x="9" y="30" width="94" height="50" rx="3" fill="#111113"/>${sticker(11, 32, 90, 46, of)}<path d="M14 88h84" stroke="#b3242b" stroke-width="2.500"/>`) }),
  intellivision: (of) => ({ w: 0.5, h: 0.42, out: 1, html: svg(70, 59, `<path d="M3 0h64a3 3 0 0 1 3 3v36l-8 8v12H8V47l-8-8V3a3 3 0 0 1 3-3z" fill="#2b2622"/><path d="M12 50h46M12 54h46" stroke="#463e37" stroke-width="2"/><rect x="5" y="5" width="60" height="32" fill="#c9a86a"/>${sticker(6.5, 6.5, 57, 29, of)}`) }),
  floppy: (of) => ({ w: 0.56, h: 0.585, out: 0.96, html: svg(90, 94, `<path d="M3 0h80l7 7v84a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#2c3f66"/><rect x="21" y="0" width="50" height="31" rx="1.500" fill="#c6cad1"/><rect x="52" y="4" width="11" height="23" rx="1" fill="#2c3f66"/>
    <rect x="9" y="40" width="72" height="54" rx="2" fill="#f6f5f0"/>${sticker(9, 40, 72, 34, of)}<text x="14" y="85" font-size="6.500" font-weight="700" fill="#222">${short(of.item.title, 19)}</text><rect x="4" y="84" width="4" height="5" fill="#16213a"/>`) }),
  floppy5: (of) => ({ w: 0.74, h: 0.74, out: 0.85, html: svg(133, 133, `<path d="M2 0h129a2 2 0 0 1 2 2v23h-4v10h4v96a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z" fill="#26262a"/><circle cx="66.500" cy="66.500" r="17" fill="#3d342d"/><circle cx="66.500" cy="66.500" r="13.500" fill="#0d0d0f"/><rect x="60" y="93" width="13" height="34" rx="6.500" fill="#4a3c31"/><rect x="66" y="7" width="60" height="34" fill="#f6f5f0"/>${sticker(66, 7, 60, 22, of)}<text x="70" y="37" font-size="6" font-weight="700" fill="#222">${short(of.item.title, 17)}</text>`) }),
  cartridge: (of) => ({ w: 0.62, h: 0.48, out: 0.95, html: svg(90, 70, `<path d="M8 0h74q8 0 8 9v52l-7 9H7l-7-9V9q0-9 8-9z" fill="#2b2b30"/><path d="M0 50h90v11l-7 9H7l-7-9z" fill="#1f1f23"/>
    <rect x="11" y="6" width="68" height="40" rx="3" fill="#3a3a40"/>${sticker(13, 8, 64, 36, of)}<path d="M20 57h50M20 62h50" stroke="#3a3a40" stroke-width="2"/>`) }),
  card: (of) => ({ w: 0.27, h: 0.39, out: 1.12, html: svg(21, 31, `<rect width="21" height="31" rx="2" fill="#3a3b40"/>${sticker(1.5, 3, 18, 21, of)}<path d="M7.500 27h6l-3 2.500z" fill="#6a6b72"/>`) }), // larger than life, to be seen at all
  switch2: (of) => ({ w: 0.27, h: 0.39, out: 1.12, html: svg(21, 31, `<rect width="21" height="31" rx="2" fill="#d2342f"/>${sticker(1.5, 3, 18, 21, of)}<path d="M7.500 27h6l-3 2.500z" fill="#f0a29d"/>`) }),
  betamax: (of) => ({ w: 0.6, h: 0.97, out: 0.9, html: svg(96, 156, `<rect width="96" height="156" rx="4" fill="#202025"/><rect x="3" y="3" width="90" height="150" rx="3" fill="#2c2c32"/><rect x="12" y="14" width="42" height="56" rx="4" fill="#0d0d10"/><circle cx="33" cy="42" r="17" fill="#6b4a36"/>${spool(33, 42, 9)}${spool(33, 118, 9)}
    <rect x="59" y="10" width="22" height="136" fill="#f4f1e8"/>${sticker(59, 10, 22, 34, of)}<text transform="translate(74 140) rotate(-90)" font-size="8" font-weight="700" fill="#222">${short(of.item.title, 18)}</text><path d="M87 6v144" stroke="#1a1a1d" stroke-width="5"/>`) }),
  dcc: (of) => ({ w: 0.92, h: 0.58, out: 0.97, turn: true, html: svg(100, 63, `<rect width="100" height="63" rx="3" fill="#3a3c44"/>${sticker(5, 5, 90, 36, of)}<rect x="5" y="41" width="90" height="8" fill="#f3f2ee"/><text x="9" y="47" font-size="5" font-weight="700" fill="#222">${short(of.item.title, 32)}</text><rect x="18" y="52" width="64" height="11" rx="1" fill="#b9bdc6"/><path d="M50 52v11" stroke="#8b8f99"/>`) }),
  digitalGame: ({ item }) => {
    const [amount, unit] = playTime(item).split(' '), n = dlcList(item).length;
    return { w: 0.72, h: 0.82, out: 0.92, html: svg(72, 82, `<rect width="72" height="82" rx="6" fill="#164a59"/><rect x=".5" y=".5" width="71" height="81" rx="5.5" fill="none" stroke="#8fd3e0" stroke-opacity=".5"/>
      <circle cx="36" cy="34" r="20" fill="none" stroke="#7fe0c9" stroke-width="3"/><g fill="#fff" text-anchor="middle">
      ${amount ? `<text x="36" y="37" font-size="${amount.length > 4 ? 10 : 13}" font-weight="800">${esc(amount)}</text><text x="36" y="44" font-size="5">${unit === 'min' ? 'minutes' : 'hours'}</text>` : '<path d="M31 25.500v17l14-8.500z"/>'}
      <text x="36" y="66" font-size="6" font-weight="700">${amount ? 'Played' : 'Not Played Yet'}</text>${n ? `<text x="36" y="74" font-size="5" opacity=".85">${n} DLC</text>` : ''}</g>`) };
  },
};
/** The drawing for an item, with a cartridge in its color. */
function drawing(of) {
  const medium = mediumOf(of.item), one = MEDIA[medium]?.(of);
  return one && hasShell(medium) ? { ...one, html: dyed(one.html, medium, cartColor(of.item, medium)) } : one;
}
export const hasDrawing = (medium) => !!MEDIA[medium];
const CARTON = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><path d="M-50-50h200v200h-200z" fill="#c79a66"/><path d="M-50-50h200V7h-200z" fill="#b38553"/><path d="M43-50h14v80l-3.500-3-3.500 3-3.500-3-3.500 3z" fill="#e3c79b"/>
  <g fill="none" stroke="#7d5830" stroke-width="2"><path d="M74 88V74M70 78l4-4 4 4M86 88V74M82 78l4-4 4 4M68 91h24"/></g></svg>`;

// ---------- The cover and what's in it ----------

export const ease = (v) => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

/** What slides out: [{w, h, edge, inches, html…}], the front one first. `edge` is how far it ends up beyond the cover. */
function pieces(item, medium, ar) {
  if (!medium) return [];
  // Not every picture has its format's usual shape. What's inside has to fit behind it.
  const fit = Math.min(1, (ar * 0.98) / (medium.turn ? medium.h : medium.w));
  const one = { ...medium, w: medium.w * fit, h: medium.h * fit, edge: medium.out * medium.w * fit };
  if (medium.kind !== 'vinyl') return [one];
  // Several records fan out in the room that one takes. The furthest is where a single one would be.
  const records = vinylRecords(item).slice(0, 5), largest = Math.max(...records.map((r) => r.inches));
  const step = Math.min(0.17, 0.33 / Math.max(1, records.length - 1)) * fit;
  return records.map(({ inches }, n) => ({ ...one, inches, w: one.w * inches / largest, h: one.h * inches / largest, edge: one.edge - (records.length - 1 - n) * step }));
}

/**
 * A cover with its medium behind it, as large as fits. `cover` is the cover's HTML, `src` its picture (or null), `ar` its shape.
 * pose(out, open) moves the medium: `out` 0 is inside, 1 is out; `open` is how far the item has come from the shelf.
 * turn(n) turns all of it over, n half turns. showBack(src) sets what's on the back; without a picture that's plain.
 */
export function makeKit(item, { cover, src, ar, width, height }) {
  const of = { item, src, tint: FORMATS[item.format].tint };
  const inside = pieces(item, drawing(of), ar), boxed = !inside.length;
  const span = boxed ? ar * 1.72 : ar + inside.at(-1).edge;
  const h = Math.floor(Math.min(height, width / span)), w = Math.round(h * ar);
  const el = document.createElement('div');
  el.className = `kit${boxed ? ' boxed' : ''}`;
  const size = (sw, sh) => `width:${sw}px;height:${sh}px`;
  el.style.cssText = size(w, h);
  el.innerHTML = `<div class="kit-turn" style="transform-origin:${span * h / 2}px 50%"><div class="kit-cover">${cover}</div><div class="kit-back" aria-hidden="true"></div>${boxed ? `<div class="kit-carton" aria-hidden="true">${CARTON}</div>`
    : inside.map((p) => `<div class="kit-medium" aria-hidden="true" style="${size(p.w * h, p.h * h)}">${p.html}</div>`).reverse().join('')}</div>`; // the front one last, so it's on top
  const plane = el.firstElementChild, [front, reverse, ...media] = plane.children, backs = media.reverse();

  const kit = { el, cover: front, w, h, ar, src, total: span * h, item, pieces: inside.length };
  if (boxed) {
    // The box closes around the picture on its way over, then lets it out.
    kit.pose = (out, open) => {
      backs[0].style.opacity = ease((open - 0.35) / 0.4);
      front.style.transform = `translateX(${out * 0.72 * w}px)`;
    };
  } else {
    kit.pose = (all) => inside.forEach((p, n) => {
      const back = backs[n], after = inside.length - 1 - n; // the furthest leads, and the others follow one by one
      const late = after * Math.min(0.42, 0.6 / (inside.length - 1));
      const out = all < 1 ? Math.max(0, (all - late) / (1 - late)) : 1 + (all - 1) * (1 + after * 0.6);
      const from = (w - p.w * h) / 2, to = w + (p.edge - p.w) * h;
      back.style.visibility = out < 0.01 ? 'hidden' : '';
      const turn = p.turn ? ` rotate(${90 * (1 - ease((out - 0.5) / 0.45))}deg)` : '';
      back.style.transform = `translate(${from + (to - from) * out}px, ${(h - p.h * h) / 2}px)${turn}`;
      if (p.roll) back.firstElementChild.style.transform = `rotate(${(out - 1) * 150 + n * 80}deg)`; // turned, so that two of a kind aren't the same
    });
  }

  /** A new color fades in over the old one. */
  function fadeIn(at, next) {
    const old = [...at.children];
    at.append(next);
    if (!old.length) return;
    next.animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease-out' });
    setTimeout(() => { for (const el of old) el.remove(); }, 260);
  }
  let drawn = inside[0]?.html;
  /** Draws a cartridge anew when its color or its picture changed. */
  function dye() {
    const html = !boxed && drawing({ ...of, src: kit.src }).html;
    if (!html || html === drawn) return;
    drawn = html;
    const next = document.createElement('template');
    next.innerHTML = html;
    fadeIn(backs[0], next.content.firstElementChild);
  }

  // It turns as one flat thing, so past the edge everything is mirrored; the styles for .turned undo that for each part.
  kit.turn = (n) => {
    const a = (((n % 2) + 2) % 2) * 180;
    plane.style.transform = a ? `perspective(${Math.round(kit.total * 4)}px) rotateY(${a}deg)` : '';
    el.classList.toggle('turned', a > 90 && a < 270);
  };
  kit.showBack = (picture) => { reverse.innerHTML = picture ? `<img alt="" decoding="sync" src="${picture}">` : ''; };

  const shown = inside.map(() => ({ latest: 0, url: null }));
  async function show(n, painted, photo) {
    const at = shown[n], mine = ++at.latest, first = backs[n].firstElementChild, blob = await painted;
    if (!blob || mine !== at.latest) return; // a newer color is on its way
    const next = URL.createObjectURL(blob), img = new Image();
    img.className = 'disc';
    img.alt = '';
    img.src = next;
    await img.decode().catch(() => {});
    if (mine !== at.latest) { URL.revokeObjectURL(next); return; }
    backs[n].classList.toggle('from-photo', !!photo); // which has its own light
    fadeIn(first, img);
    if (at.url) URL.revokeObjectURL(at.url);
    at.url = next;
  }
  /** Draws the records, the disc or the cartridge; resolves once that's done. `trying` is a color to show for record `n`, or for all when that's null. */
  kit.paint = (trying = null, n = null) => {
    const kind = inside[0]?.kind;
    if (!kind) { dye(); return Promise.resolve(); }
    const colors = kind === 'vinyl' ? vinylRecords(item) : [], done = new Map(); // records of one color are painted once
    let queue = Promise.resolve();
    return Promise.all(inside.map((p, i) => {
      const color = trying && (n == null || n === i) ? trying : colors[i], { look, amount, photo, clear } = color ?? {};
      const alpha = (c) => (c === 'Clear' ? 0.42 : clear ? 0.72 : 1);
      const job = { kind, tint: of.tint, single: p.inches === 7, color: color && { look, amount, colors: color.colors.map((c) => ({ hex: hexOf(c), alpha: alpha(c) })) } };
      const key = JSON.stringify([job, photo]);
      if (!done.has(key)) { queue = queue.then(() => paintJob(photo ?? kit.src, job)); done.set(key, queue); } // one after the other, to keep things moving
      return show(i, done.get(key), photo);
    }));
  };
  kit.forget = () => { for (const at of shown) { at.latest++; if (at.url) URL.revokeObjectURL(at.url); } };
  kit.painted = kit.paint();
  return kit;
}

/** Everything a kit shows apart from its cover's picture: when this changes, it has to be made again. */
export const kitKey = (item) => JSON.stringify([mediumOf(item), item.format, item.title, item.hasArtwork, ...(item.format === 'digitalGame' ? [playTime(item), item.dlc] : []),
  ...(item.format === 'gameHardware' ? [drawingOf(item)] : []), ...(item.format === 'vinyl' ? vinylRecords(item).map((r) => r.inches) : [])]);
