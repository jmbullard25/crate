// What's inside a cover: the record, tape, disc or cartridge that slides out as an item opens. See vinyl.js for the color of a record, and cart.js for that of a cartridge.
import { dataSide, solidParts, thicknessOf } from './backs.js';
import { cartColor, dyed, hasShell } from './cart.js';
import { CARTRIDGES } from './cartridges.js';
import { isGatefold } from './extras.js';
import { drawingOf } from './hardware.js';
import { interiorName, makeInterior } from './interiors.js';
import { dlcList, FORMATS, playTime } from './model.js';
import { N, paint } from './paint.js';
import { esc, short, sticker, svg, times } from './svg.js';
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

const spool = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f2f2f0"/><g stroke="#3a3a3e" stroke-width="${r * 0.28}">${times(3, (i) => `<path d="M${x - r * 0.82} ${y}H${x + r * 0.82}" transform="rotate(${i * 60} ${x} ${y})"/>`)}</g><circle cx="${x}" cy="${y}" r="${r / 2}" fill="#17171a"/>`;

const disc = (kind, size, out, sheen = 'cd print') => ({ kind, w: size, h: size, out, roll: true, html: `<span class="turn"></span><i class="sheen ${sheen}"></i>` });

/** Width and height are parts of the cover's height, as in real life. `out` is how much of it ends up in sight. */
const MEDIA = {
  ...CARTRIDGES,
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
  umd: (of) => ({ w: 0.52, h: 0.52, out: 0.95, html: svg(65, 65, `<path d="M32.500 0A32.500 32.500 0 0 1 65 32.500V60a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V32.500A32.500 32.500 0 0 1 32.500 0z" fill="#e6e8ec"/><circle cx="32.500" cy="32.500" r="29" fill="#aeb4bf"/><circle cx="32.500" cy="32.500" r="29" fill="none" stroke="#fff" stroke-width="1.200"/>
    <clipPath id="umd"><circle cx="32.500" cy="32.500" r="25.500"/></clipPath><g clip-path="url(#umd)">${sticker(7, 7, 51, 51, of)}</g><circle cx="32.500" cy="32.500" r="7" fill="#dfe2e7" stroke="#9aa0ab"/><circle cx="32.500" cy="32.500" r="2.500" fill="#8a909b"/>`) }),
  huCard: (of) => ({ w: 0.42, h: 0.67, out: 0.98, html: svg(54, 86, `<rect width="54" height="86" rx="3" fill="#f3f3f1"/>${sticker(3, 3, 48, 55, of)}<rect y="62" width="54" height="24" rx="3" fill="#26262b"/><g fill="#d6b25e">${times(15, (i) => `<rect x="${4.5 + i * 3}" y="72" width="2" height="12"/>`)}</g>`) }),
  intellivision: (of) => ({ w: 0.5, h: 0.42, out: 1, html: svg(70, 59, `<path d="M3 0h64a3 3 0 0 1 3 3v36l-8 8v12H8V47l-8-8V3a3 3 0 0 1 3-3z" fill="#2b2622"/><path d="M12 50h46M12 54h46" stroke="#463e37" stroke-width="2"/><rect x="5" y="5" width="60" height="32" fill="#c9a86a"/>${sticker(6.5, 6.5, 57, 29, of)}`) }),
  floppy: (of) => ({ w: 0.56, h: 0.585, out: 0.96, html: svg(90, 94, `<path d="M3 0h80l7 7v84a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#2c3f66"/><rect x="21" y="0" width="50" height="31" rx="1.500" fill="#c6cad1"/><rect x="52" y="4" width="11" height="23" rx="1" fill="#2c3f66"/>
    <rect x="9" y="40" width="72" height="54" rx="2" fill="#f6f5f0"/>${sticker(9, 40, 72, 34, of)}<text x="14" y="85" font-size="6.500" font-weight="700" fill="#222">${short(of.item.title, 19)}</text><rect x="4" y="84" width="4" height="5" fill="#16213a"/>`) }),
  floppy5: (of) => ({ w: 0.74, h: 0.74, out: 0.85, html: svg(133, 133, `<path d="M2 0h129a2 2 0 0 1 2 2v23h-4v10h4v96a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z" fill="#26262a"/><circle cx="66.500" cy="66.500" r="17" fill="#3d342d"/><circle cx="66.500" cy="66.500" r="13.500" fill="#0d0d0f"/><rect x="60" y="93" width="13" height="34" rx="6.500" fill="#4a3c31"/><rect x="66" y="7" width="60" height="34" fill="#f6f5f0"/>${sticker(66, 7, 60, 22, of)}<text x="70" y="37" font-size="6" font-weight="700" fill="#222">${short(of.item.title, 17)}</text>`) }),
  cartridge: (of) => ({ w: 0.62, h: 0.48, out: 0.95, html: svg(90, 70, `<path d="M8 0h74q8 0 8 9v52l-7 9H7l-7-9V9q0-9 8-9z" fill="#2b2b30"/><path d="M0 50h90v11l-7 9H7l-7-9z" fill="#1f1f23"/>
    <rect x="11" y="6" width="68" height="40" rx="3" fill="#3a3a40"/>${sticker(13, 8, 64, 36, of)}<path d="M20 57h50M20 62h50" stroke="#3a3a40" stroke-width="2"/>`) }),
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
  if (!one) return one;
  const thick = thicknessOf(medium);
  if (!hasShell(medium)) return { ...one, thick, solid: solidParts(medium, one.html) };
  const color = cartColor(of.item, medium), html = dyed(one.html, medium, color);
  return { ...one, thick, html, solid: solidParts(medium, html, hexOf(color.color)) };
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

/** What slides out as a solid thing: two sides, the edges between them, and its outline at the far side, which fills the corners. */
function mediumHTML({ html, solid, kind }, item) {
  const face = (name, inner, shade) => `<div class="kit-face ${name}"><div>${inner}</div><span class="kit-shade">${shade}</span></div>`;
  if (solid) return `<div class="kit-core">${solid.shape}</div><i class="kit-edge axle"></i>${solid.sides ? '<i class="kit-edge left"></i><i class="kit-edge right"></i>' : ''}${face('front', html, solid.shape)}${face('back', solid.back, solid.shape)}`;
  const both = kind === 'vinyl' || kind === 'laserDisc'; // plays on both sides
  return `<div class="kit-core round${kind === 'vinyl' ? ' lp' : ''}"></div><i class="kit-edge axle"></i>${face('front', html, '')}${face('back', both ? html : `<span class="data ${dataSide(item, kind)}"></span><i class="sheen cd"></i>`, '')}`;
}

const LIGHT = '<span class="kit-light" aria-hidden="true"><i></i><i></i></span>';

/** The color of a picture along its left edge, or null. */
function toneOf(img) {
  try {
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, Math.max(1, img.naturalWidth * 0.03), img.naturalHeight, 0, 0, 1, 1);
    return `rgb(${g.getImageData(0, 0, 1, 1).data.slice(0, 3).join(' ')})`;
  } catch { return null; }
}

/** How thick a closed one is, as a part of its height: roughly the real thing's, a little more for sleeves so that it shows at this size. */
function thickness(item, inside) {
  if (item.format === 'vinyl') return 0.02 + 0.008 * (inside - 1) + (isGatefold(item) ? 0.01 : 0);
  if (item.format === 'videoGame') return gameMedium(item.artist) === 'disc' ? 0.08 : 0.15;
  return { laserDisc: 0.022, cd: 0.085, cassette: 0.15, vhs: 0.13, betamax: 0.15, dcc: 0.15, eightTrack: 0.17, miniDisc: 0.12, reelToReel: 0.08 }[item.format] ?? 0.075;
}

/**
 * Makes a kit something with a front, a back, a spine and an open side, that turns around its middle. Each is a flat piece that's placed by
 * itself and hidden when it faces away, so nothing depends on 3D layers. `room` is what's free above and below it.
 * Returns turn and showBack, see makeKit.
 */
function solid({ el, cover, w, h, total, item, media }, thick, room) {
  const part = (name) => el.querySelector(name), spine = part('.spine'), mouth = part('.mouth'), reverse = part('.kit-back'), inner = part('.kit-in'), shadow = part('.kit-shadow');
  const axis = total / 2, t = Math.max(2, Math.round(thick * h)), far = total * 3.2, paper = ['vinyl', 'laserDisc'].includes(item.format);
  const closest = far * (1 - h / (h + 2 * room)); // any nearer, and it would stick out of the stage
  cover.style.transformOrigin = `${axis}px 50%`;
  reverse.style.left = `${total - w}px`; // where it ends up, the right way around
  reverse.style.transformOrigin = `${w - axis}px 50%`;
  for (const side of [spine, mouth]) side.style.cssText = `width:${t}px;left:${axis - t / 2}px`;
  el.classList.toggle('paper', paper);
  const hollow = paper ? null : makeInterior(interiorName(item, ['disc', 'miniDVD'].includes(gameMedium(item.artist))), t, h, w);
  if (hollow) mouth.append(hollow.el);
  for (const one of media) {
    const get = (name) => one.el.querySelector(name), m = one.m = Math.max(2, Math.min(t - 1, Math.round(one.thick * one.w)));
    Object.assign(one, { core: get('.kit-core'), axle: get('.axle'), left: get('.left'), right: get('.right'), front: get('.front'), back: get('.back') });
    for (const edge of [one.axle, one.left, one.right]) if (edge) edge.style.width = `${m}px`;
    for (const side of [one.left, one.right]) if (side) side.style.height = `${(1 - one.sides[0] - one.sides[1]) * 100}%`;
  }

  /** The spine is as the art is at its edge. A case has that color all around, so that its back isn't blank without a picture. */
  function dress() {
    const img = cover.querySelector('.art img'), src = img?.src;
    if (!src || spine.src === src || !img.naturalWidth) return;
    spine.src = src;
    Object.assign(spine.style, { backgroundImage: `var(--folds), url("${src}")`, backgroundSize: `100% 100%, ${t * 40}px 100%`, backgroundPosition: '0 0, left center' });
    const tone = !paper && toneOf(img);
    if (tone) el.style.setProperty('--case', tone);
  }

  /** The light comes from the upper left: a side that turns away from it gets darker, and a reflection passes over it. */
  function light(face, a) {
    const [shade, glare] = face.querySelector('.kit-light').children, off = Math.abs(a), rad = a * Math.PI / 180;
    shade.style.opacity = Math.max(0, Math.min(0.42, (1 - Math.cos(rad) + 0.5 * Math.sin(rad)) * 0.42)).toFixed(3);
    glare.style.opacity = off < 70 ? (0.5 * Math.sin(Math.PI * off / 70)).toFixed(3) : 0;
    glare.style.transform = `translateX(${(Math.sign(a) * (off - 35) * 3).toFixed(1)}%)`;
  }

  let last = 0, base = '', eye = 0;
  /** What slid out: at (x, y) from the cover's corner and `tilt` degrees on its way there. It turns around the same line as the cover. */
  function place(one, x, y, tilt) {
    const flat = `translate(${x}px, ${y}px)`, { m } = one;
    if (!base) { // it lies flat, on either side
      const back = last === 180;
      one.el.style.transform = back ? `translateX(${total - 2 * x - one.w}px) ${flat}${tilt ? ` rotate(${-tilt}deg)` : ''}` : `${flat}${tilt ? ` rotate(${tilt}deg)` : ''}`;
      if (one.at !== last) {
        one.front.classList.toggle('seen', !back);
        one.back.classList.toggle('seen', back);
        one.front.style.transform = one.back.style.transform = '';
        one.at = last;
      }
      return;
    }
    one.at = null;
    one.el.style.transform = '';
    const rad = last * Math.PI / 180, sin = Math.sin(rad), cos = Math.cos(rad), z = cos * (t - m) / 2, left = x - axis, right = left + one.w; // flush with the cover at rest
    const set = (piece, tx, ty, tz, more = '') => {
      piece.style.transformOrigin = `${axis}px ${h / 2}px`;
      piece.style.transform = `${base} translate3d(${tx}px, ${ty}px, ${tz}px)${more}`;
    };
    const tilted = tilt ? ` translate(${one.w / 2 - axis}px, ${(one.h - h) / 2}px) rotate(${tilt}deg) translate(${axis - one.w / 2}px, ${(h - one.h) / 2}px)` : '';
    const front = cos * eye > z + m / 2, back = cos * eye < z - m / 2, dim = (nx) => Math.max(0, Math.min(0.5, (1 - cos * nx + 0.5 * sin * nx) * 0.42)).toFixed(3);
    one.front.classList.toggle('seen', front);
    one.back.classList.toggle('seen', back);
    if (front) { set(one.front, x, y, z + m / 2, tilted); one.front.lastElementChild.style.opacity = dim(1); }
    if (back) { set(one.back, x, y, z - m / 2, tilted); one.back.lastElementChild.style.opacity = dim(-1); }
    set(one.core, x, y, z - (cos > 0 ? m : -m) / 2, tilted);
    // An edge stands upright on the line that everything turns around, and goes to its place from there.
    const edge = (piece, at, way, top = y) => { piece.style.transformOrigin = `${m / 2}px ${h / 2}px`; piece.style.transform = `translateX(${axis - m / 2}px) ${base} translate3d(${at}px, ${top}px, ${z}px) rotateY(${way * 90}deg)`; };
    const upright = !tilt, thin = upright && (one.solid || Math.abs(cos) < 0.12); // it would show in the hole of a disc
    one.axle.classList.toggle('seen', thin);
    if (thin) edge(one.axle, (left + right) / 2, sin > 0 ? -1 : 1);
    if (!one.left) return;
    const l = upright && -sin * eye < left, r = upright && -sin * eye > right;
    one.left.classList.toggle('seen', l);
    one.right.classList.toggle('seen', r);
    if (l) edge(one.left, left, -1, y + one.sides[0] * one.h);
    if (r) edge(one.right, right, 1, y + one.sides[0] * one.h);
  }

  const turn = (n) => {
    const a = (((n % 2) + 2) % 2) * 180;
    if (a === last) return;
    last = a;
    const turned = a > 90 && a < 270, still = a % 180 === 0;
    el.classList.toggle('turned', turned);
    el.classList.toggle('spinning', !still);
    backsUp(turned);
    base = '';
    if (still) {
      for (const one of [cover, reverse]) one.style.transform = '';
      cover.classList.toggle('away', turned);
      reverse.classList.toggle('seen', turned);
      el.style.removeProperty('--glint');
      for (const one of [cover, reverse]) light(one, 0);
      return;
    }
    dress();
    const rad = a * Math.PI / 180, sin = Math.sin(rad), cos = Math.cos(rad), up = Math.abs(sin), near = Math.min(total * 0.025, closest - axis) * up;
    // It comes a little towards you if there's room, tips slightly, and turns. At rest the side that faces you is where it is when flat.
    base = `perspective(${far}px) translateZ(${near - t / 2}px) rotateX(${(3 * up).toFixed(2)}deg) rotateY(${a.toFixed(2)}deg)`;
    eye = far - near + t / 2;
    cover.style.transform = `${base} translateZ(${t / 2}px)`;
    reverse.style.transform = `${base} rotateY(180deg) translateZ(${t / 2}px)`;
    spine.style.transform = `${base} rotateY(-90deg) translateZ(${axis}px)`;
    mouth.style.transform = `${base} rotateY(90deg) translateZ(${w - axis}px)`;
    // A side is seen when you are in front of it.
    cover.classList.toggle('away', cos * eye <= t / 2);
    reverse.classList.toggle('seen', -cos * eye > t / 2);
    spine.classList.toggle('seen', sin * eye > axis);
    mouth.classList.toggle('seen', -sin * eye > w - axis);
    if (hollow && mouth.classList.contains('seen')) { // from where you are, as seen by the box
      const tip = 3 * up * Math.PI / 180, level = eye * Math.cos(tip);
      hollow.look(-level * cos, eye * Math.sin(tip), -level * sin - (w - axis));
    }
    light(cover, a > 180 ? a - 360 : a);
    light(reverse, a - 180);
    // The shadow is as wide as the cover looks, and a little less than that, so only its soft edge shows.
    const seenAt = (x) => (x * cos * far) / (far - near + x * sin), from = seenAt(-axis), to = seenAt(w - axis);
    const wide = Math.max(t, Math.abs(to - from) * (1 - 0.06 * up));
    shadow.style.transform = `translate(${((from + to - wide) / 2 + axis).toFixed(1)}px, ${(up * h * 0.03).toFixed(1)}px) scale(${(wide / w).toFixed(4)}, ${(far / (far - near) * (1 - 0.06 * up)).toFixed(4)})`;
    shadow.style.opacity = (1 - 0.35 * up).toFixed(3);
    el.style.setProperty('--glint', `${(sin * 40).toFixed(1)}deg`);
  };
  /** From behind, the furthest of several records is the nearest. */
  const backsUp = (turned) => [...inner.children].forEach((one, i, all) => { one.style.zIndex = turned ? all.length - i : ''; });
  return { turn, place, showBack(picture) { reverse.firstElementChild.innerHTML = picture ? `<img alt="" decoding="sync" src="${picture}">` : ''; } };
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
  const media = inside.map((p) => `<div class="kit-medium" aria-hidden="true" style="${size(p.w * h, p.h * h)};--shell:${p.solid?.shell ?? (p.kind === 'vinyl' ? '#1b1b1d' : '#b9bec6')}">${mediumHTML(p, item)}</div>`).reverse().join(''); // the front one last, so it's on top
  el.innerHTML = boxed ? `<div class="kit-cover">${cover}</div><div class="kit-carton" aria-hidden="true">${CARTON}</div>`
    : `<i class="kit-shadow"></i><i class="kit-side mouth"></i><div class="kit-in">${media}</div><div class="kit-cover">${cover}${LIGHT}</div><div class="kit-back" aria-hidden="true"><div></div>${LIGHT}</div><i class="kit-side spine"></i>`;
  const front = el.querySelector('.kit-cover'), backs = [...el.querySelectorAll('.kit-medium, .kit-carton')].reverse();

  const kit = { el, cover: front, w, h, ar, src, total: span * h, item, pieces: inside.length };
  kit.media = boxed ? [] : inside.map((p, n) => ({ el: backs[n], w: p.w * h, h: p.h * h, thick: p.thick, solid: !!p.solid, sides: p.solid?.sides }));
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
      kit.place(kit.media[n], from + (to - from) * out, (h - p.h * h) / 2, p.turn ? 90 * (1 - ease((out - 0.5) / 0.45)) : 0);
      if (p.roll) for (const [side, way] of [['front', 1], ['back', -1]]) kit.media[n][side].firstElementChild.firstElementChild.style.transform = `rotate(${way * ((out - 1) * 150 + n * 80)}deg)`; // turned, so that two of a kind aren't the same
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
    const now = !boxed && drawing({ ...of, src: kit.src }), html = now?.html;
    if (!html || html === drawn) return;
    drawn = html;
    backs[0].style.setProperty('--shell', now.solid.shell);
    for (const [side, picture] of [['front', html], ['back', now.solid.back]]) {
      const next = document.createElement('template');
      next.innerHTML = picture;
      fadeIn(kit.media[0][side].firstElementChild, next.content.firstElementChild);
    }
  }

  // boxed ones don't turn
  Object.assign(kit, boxed ? { turn() {}, showBack() {} } : solid(kit, thickness(item, inside.length), (height - h) / 2 + 12));

  const shown = inside.map(() => ({ latest: 0, url: null }));
  async function show(n, painted, photo) {
    const at = shown[n], mine = ++at.latest, sides = backs[n].querySelectorAll('.turn'), blob = await painted;
    if (!blob || mine !== at.latest) return; // a newer color is on its way
    const next = URL.createObjectURL(blob), img = new Image();
    img.className = 'disc';
    img.alt = '';
    img.src = next;
    await img.decode().catch(() => {});
    if (mine !== at.latest) { URL.revokeObjectURL(next); return; }
    backs[n].classList.toggle('from-photo', !!photo); // which has its own light
    for (const side of sides) fadeIn(side, side === sides[0] ? img : img.cloneNode());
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
      if (color?.colors?.length) backs[i].style.setProperty('--shell', hexOf(color.colors[0])); // its edge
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
