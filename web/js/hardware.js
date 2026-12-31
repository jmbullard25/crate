// Consoles and accessories that are drawn instead of shown as a photo: which drawing an item gets, and how that comes to life.
import { consoleIn } from './barcode.js';
import { DRAWINGS } from './consoles.js';

const KINDS = { // by a console's usual name
  'Nintendo Switch 2': 'switch2', 'Nintendo Switch': 'switch', 'Super Nintendo': 'snes', NES: 'nes', 'Super Famicom': 'superFamicom', Famicom: 'famicom', 'Nintendo 64': 'n64',
  GameCube: 'gamecube', 'Wii U': 'wiiu', Wii: 'wii', 'Game Boy Advance': 'gameBoyAdvance', 'Game Boy Color': 'gbc', 'Game Boy': 'gameBoy', 'Nintendo 3DS': 'ds3', 'Nintendo DS': 'ds', 'Virtual Boy': 'virtualBoy',
  'PlayStation 5': 'ps5', 'PlayStation 4': 'ps4', 'PlayStation 3': 'ps3', 'PlayStation 2': 'ps2', PlayStation: 'ps1', 'PlayStation Vita': 'vita', PSP: 'psp',
  'Xbox Series X': 'xboxSeries', 'Xbox One': 'xboxOne', 'Xbox 360': 'xbox360', Xbox: 'xbox',
  'Sega Genesis': 'genesis', 'Sega Dreamcast': 'dreamcast', 'Sega Saturn': 'saturn', 'Sega CD': 'segaCd', 'Sega Master System': 'masterSystem', 'Sega Game Gear': 'gameGear', 'Sega 32X': 'sega32x',
  'Atari 5200': 'atari5200', 'Atari 7800': 'atari7800', 'Atari Lynx': 'lynx', 'Atari Jaguar': 'jaguar', 'Atari 2600': 'atari2600',
  'TurboGrafx-16': 'turboGrafx16', 'Neo Geo': 'neoGeo', '3DO': 'threeDO', Intellivision: 'intellivision', ColecoVision: 'colecoVision', 'Commodore 64': 'commodore64',
};
export const drawnConsoles = [...Object.keys(KINDS), 'PC'];
const NAMES = Object.fromEntries(Object.entries(KINDS).map(([name, kind]) => [kind, name]));

const ACCESSORY = /\b(controllers?|control(ler)? ?pad|game ?pads?|joy ?sticks?|arcade stick|fight ?stick|paddles?|remotes?|wii ?mote|nunchu[ck]k?s?|joy-?cons?$|^joy-?cons?|memory (card|unit)s?|vmu|cables?|cords?|adapt[eo]rs?|converters?|power (supply|brick|glove|pad)|chargers?|charging|batter(y|ies)|dock|stand|mount|case|bag|pouch|skin|cover|shell|zapper|light ?gun|blaster|super scope|guncon|expansion|jumper|(rumble|transfer|controller|tremor) ?pa[kc]k?|multi-?tap|link|camera|printer|microphone|mic|head(set|phones?)|speakers?|keyboard|mouse|wheel|pedals|guitar|drums?|bongos|dance (mat|pad)|balance board|motion ?plus|sensor bar|kinect|eye ?toy|move|vr2?|game boy player|super game ?boy|game genie|gameshark|action replay|e-?reader|r\.?o\.?b\b|cleaning|cleaner|modem|broadband|hard drive|hdd|disk drive|datasette|monitor|manual|poster|box only|parts?|screen protector|stylus|strap)\b/;
/** Models that share a name with one that's drawn, and look nothing like it. */
const UNLIKE = /advance sp|\bsp\b|micro\b|switch lite|\bmini\b|\b2ds\b(?! xl)|top.?load|nes.?101|playstation tv|vita tv|\bnomad\b|psp ?go|\bseries s\b|turbo ?express|steam deck|flashback|evercade|analogue|retron|\bshield\b/;
const USUAL = { n64: 'Charcoal', gbc: 'Grape', wii: 'White' }; // where the first color is a special one
const NOT_COLORS = new Set(['and', 'lite', 'one', 's', 'swirl', 'sports', 'sega', 'play', 'it', 'loud', 'piano', 'crystal', 'cosmo', 'smoke']);

/** Which color a title says it has, as a place in the drawing's list. */
function colorIn(kind, title) {
  const colors = DRAWINGS[kind].colors ?? [], words = new Set(title.replace(/grey/g, 'gray').replace(/colou?r/g, '').match(/[a-z]+/g) ?? []);
  let best = -1, most = 0;
  colors.forEach(([name], i) => {
    const all = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]+/g), said = all.filter((w) => words.has(w));
    const score = said.some((w) => !NOT_COLORS.has(w)) || said.length === all.length ? said.length / all.length + said.length / 100 : 0;
    if (score > most) [best, most] = [i, score];
  });
  return best >= 0 ? best : Math.max(0, colors.findIndex(([name]) => name === USUAL[kind]));
}

function kindOfHardware(item, title) {
  const plain = title.replace(/[[(].*?[\])]/g, ' '), head = plain.split(/\b(?:with|w\/|plus|and|for|includes?)\s|[+&]/)[0].trim() || title;
  const name = (consoleIn(head) ?? consoleIn(item.artist) ?? consoleIn(title))?.[0];
  if (/hdmi/.test(title) && /convert|adapt/.test(title)) return name === 'Wii' ? 'hdmi' : null;
  if (/quick ?shot.*python/.test(title)) return 'python';
  if (ACCESSORY.test(head)) {
    if (name === 'NES' && /controller|game ?pad/.test(head) && !/advantage|max|arcade|four|power|satellite|wireless/.test(head)) return 'nespad';
    return name === 'Wii' && /remote|wii ?mote/.test(head) ? 'remote' : null;
  }
  if (UNLIKE.test(title)) return null;
  if (name) return KINDS[name];
  return /\bpc\b|computer|desktop|tower/.test(head) ? 'pc' : null;
}

const found = new Map(); // what an item says -> its drawing; asked for on every redraw of the shelf
/**
 * The drawing for an item as {kind, color, by}, or null when a photo tells more. `color` is a place in the drawing's colors
 * and `by` 'you' for one chosen by hand. Without a photo, hardware that has no drawing of its own gets a plain one.
 */
export function drawnAs(item) {
  if (item.format !== 'gameHardware') return null;
  const key = JSON.stringify([item.title, item.artist, item.vinylColor, item.hasArtwork]);
  if (found.size > 2000) found.clear();
  if (!found.has(key)) {
    const title = item.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), kind = kindOfHardware(item, title);
    const own = kind ? (DRAWINGS[kind].colors ?? []).findIndex(([name]) => name === item.vinylColor) : -1;
    found.set(key, kind ? { kind, color: own >= 0 ? own : colorIn(kind, title), by: own >= 0 ? 'you' : '' } : item.hasArtwork ? null : { kind: 'other', color: 0, by: '' });
  }
  return found.get(key);
}
/** Kept in `vinylColor`, where a chosen color goes, for hardware that shows its photo after all. */
export const AS_PHOTO = 'Photo';
/** The drawing it shows, if it shows one. */
export const drawingOf = (item) => (item.vinylColor === AS_PHOTO && item.hasArtwork ? null : drawnAs(item));
export const hardwareColors = ({ kind }) => (DRAWINGS[kind].colors ?? []).map(([name, one, two]) => ({ name, css: / and /.test(name) ? `linear-gradient(90deg, ${one} 50%, ${two} 50%)` : one }));

/** Which games go in: yours for the same console, the ones with a cover if there are any. */
export function gamesFor(item, items) {
  const name = NAMES[drawnAs(item)?.kind];
  const all = name ? items.filter((i) => i.format === 'videoGame' && !i.isWishlist && consoleIn(i.artist)?.[0] === name) : [], covered = all.filter((i) => i.hasArtwork);
  return covered.length ? covered : all;
}

// ---------- On the page ----------

const VARS = ['--c1', '--c2', '--see', '--k1', '--k2', '--k3'];
let made = 0;
/** The drawing as an element with its parts at hand. */
function draw({ kind, color }, box) {
  const d = DRAWINGS[kind], el = document.createElement('div');
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}" aria-hidden="true"><g transform="${d.tf ?? ''}">${d.draw(`hw${made++}`)}</g></svg>`;
  const svg = el.firstChild, parts = {};
  for (const part of svg.querySelectorAll('[data-p]')) parts[part.dataset.p] = part;
  const c = d.colors?.[color];
  if (c) VARS.forEach((name, i) => { if (c[i + 1] != null) svg.style.setProperty(name, c[i + 1]); });
  d.tint?.(parts, color);
  d.pose(parts, 0);
  return { svg, parts };
}

const pictures = new Map();
/** The address of a drawing as the shelf shows it. A picture is lighter for the page than all those shapes. */
export function hardwarePicture(drawn) {
  const key = `${drawn.kind} ${drawn.color}`;
  if (!pictures.has(key)) pictures.set(key, `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(draw(drawn, DRAWINGS[drawn.kind].crop).svg))}`);
  return pictures.get(key);
}

const WIDE = 240, HIGH = 150, INSET = 0.09; // the last one as in .drawn img
/**
 * What makeKit in media.js returns, for a drawing. It comes off its tile whole, and pose(out) plays the show: `seconds` long, and just
 * as well backward. `tile` is the shape of the tile. insert(game, src) puts a game's cover, or else its name, on what goes in.
 */
export function makeHardwareKit(item, drawn, { tile = 1, width, height }) {
  const d = DRAWINGS[drawn.kind], h = Math.floor(Math.min(height, width * HIGH / WIDE)), w = Math.round(h * WIDE / HIGH);
  const el = document.createElement('div');
  el.className = 'kit hardware';
  el.style.cssText = `width:${w}px;height:${h}px`;
  el.innerHTML = '<div class="kit-cover"><div class="art drawn"></div></div>';
  const { svg, parts } = draw(drawn, [0, 0, WIDE, HIGH]), cover = el.firstElementChild;
  el.append(svg);
  // How it sat on its tile: that part of it, as large as fits.
  const [cx, cy, cw, ch] = d.crop, room = 1 - 2 * INSET, small = Math.min(room * h * tile / cw, room * h / ch);
  const from = { k: small / (w / WIDE), x: h * tile / 2 - (cx + cw / 2) * small, y: h / 2 - (cy + ch / 2) * small };
  let at = 0;
  const label = svg.querySelector('[data-game]'), size = Number(label?.getAttribute('font-size'));
  const kit = { el, cover, w, h, ar: w / h, src: true, total: w, item, pieces: 1, seconds: d.d, turn() {}, showBack() {}, forget() {}, paint: () => Promise.resolve(), painted: Promise.resolve() };
  kit.pose = (all, open) => {
    svg.style.transform = open === 1 ? '' : `translate(${from.x * (1 - open)}px, ${from.y * (1 - open)}px) scale(${from.k + (1 - from.k) * open})`;
    cover.style.opacity = Math.max(0, Math.min(1, 1.15 - open * 1.4));
    const t = Math.max(0, Math.min(1, all)) * d.d;
    if (t !== at) { at = t; d.pose(parts, t); }
  };
  kit.insert = (game, src) => {
    if (!label) return;
    svg.querySelector('.game-cover')?.remove();
    label.textContent = game && !src ? (game.title.length > 24 ? `${game.title.slice(0, 23)}…` : game.title) : '';
    label.setAttribute('font-size', size * Math.min(1, 13 / Math.max(1, label.textContent.length)));
    if (!src) return;
    const cut = svg.querySelector('[data-cover]'), given = cut?.dataset.cover ?? label.dataset.label;
    let on = label.previousElementSibling;
    while (!given && on && on.tagName !== 'rect') on = on.previousElementSibling; // the label is the last thing with straight sides before its text
    const box = given ? given.split(' ') : on && ['x', 'y', 'width', 'height'].map((name) => on.getAttribute(name));
    if (!box) return;
    const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    ['x', 'y', 'width', 'height'].forEach((name, i) => img.setAttribute(name, box[i]));
    img.setAttribute('preserveAspectRatio', 'xMidYMin slice'); // the name is near the top of a box
    img.setAttribute('href', src);
    img.setAttribute('class', 'game-cover');
    if (cut) cut.append(img); else label.before(img);
  };
  kit.insert(null);
  return kit;
}
