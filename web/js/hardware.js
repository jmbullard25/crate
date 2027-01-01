// Consoles and accessories that are drawn instead of shown as a photo: which drawing an item gets, and how that comes to life.
import { consoleIn } from './barcode.js';
import { dyes } from './cart.js';
import { DRAWINGS } from './lively.js';

const KINDS = { // by a console's usual name
  'Nintendo Switch 2': 'switch2', 'Nintendo Switch': 'switch', 'Super Nintendo': 'snes', NES: 'nes', 'Super Famicom': 'superFamicom', Famicom: 'famicom', 'Nintendo 64': 'n64',
  GameCube: 'gamecube', 'Wii U': 'wiiu', Wii: 'wii', 'Game Boy Advance': 'gameBoyAdvance', 'Game Boy Color': 'gbc', 'Game Boy': 'gameBoy', 'Nintendo 3DS': 'ds3', 'Nintendo DS': 'ds', 'Virtual Boy': 'virtualBoy',
  'PlayStation 5': 'ps5', 'PlayStation 4': 'ps4', 'PlayStation 3': 'ps3', 'PlayStation 2': 'ps2', PlayStation: 'ps1', 'PlayStation Vita': 'vita', PSP: 'psp',
  'Xbox Series X': 'xboxSeries', 'Xbox One': 'xboxOne', 'Xbox 360': 'xbox360', Xbox: 'xbox',
  'Sega Genesis': 'genesis', 'Sega Dreamcast': 'dreamcast', 'Sega Saturn': 'saturn', 'Sega CD': 'segaCd', 'Sega Master System': 'masterSystem', 'Sega Game Gear': 'gameGear', 'Sega 32X': 'sega32x',
  'Atari 5200': 'atari5200', 'Atari 7800': 'atari7800', 'Atari Lynx': 'lynx', 'Atari Jaguar': 'jaguar', 'Atari 2600': 'atari2600',
  'TurboGrafx-16': 'turboGrafx16', 'Neo Geo': 'neoGeo', '3DO': 'threeDO', Intellivision: 'intellivision', ColecoVision: 'colecoVision', 'Commodore 64': 'commodore64',
};
const OTHERS = { // the same for those made to play the games of another
  'Analogue Pocket': 'analoguePocket', 'Analogue 3D': 'analogue3D', 'Analogue Duo': 'analogueDuo', 'Analogue Super Nt': 'superNt', 'Analogue Mega Sg': 'megaSg', 'Analogue Nt mini': 'ntMini', 'ModRetro Chromatic': 'chromatic', 'ModRetro M64': 'm64',
  'RetroN 5': 'retron5', 'RetroN 3': 'retron3', 'RetroN 77': 'retron77', 'RetroN 1': 'retron1', SupaBoy: 'supaboy', 'Evercade VS': 'evercadeVs', Evercade: 'evercade', Polymega: 'polymega', 'MiSTer FPGA': 'mister',
  'Miyoo Mini': 'miyooMini', 'Anbernic RG35XX': 'rg35xx', 'Retroid Pocket': 'retroidPocket', 'Steam Deck': 'steamDeck',
};
export const drawnConsoles = [...Object.keys(KINDS), ...Object.keys(OTHERS), 'PC'];
const NAMES = { ...Object.fromEntries(Object.entries(KINDS).map(([name, kind]) => [kind, name])), gameGenie: 'NES', superGameBoy: 'Game Boy',
  analoguePocket: ['Game Boy Color', 'Game Boy'], chromatic: ['Game Boy Color', 'Game Boy'], superNt: 'Super Nintendo', supaboy: 'Super Nintendo', retron3: 'Super Nintendo', megaSg: 'Sega Genesis', ntMini: 'NES', retron5: 'NES', retron1: 'NES',
  analogue3D: 'Nintendo 64', m64: 'Nintendo 64', analogueDuo: 'TurboGrafx-16', retron77: 'Atari 2600', evercade: 'Evercade', evercadeVs: 'Evercade' }; // whose games go in

const ACCESSORY = /\b(accessor(y|ies)|peripherals?|advantage|controllers?|button (arcade )?pad|dual ?shock( ?\d)?|dual ?sense|six-?axis|wave ?bird|cx-?40|duke|visual memory|pocket (camera|printer)|ps ?vr2?|control(ler)? ?pad|game ?pads?|joy ?sticks?|arcade stick|fight ?stick|paddles?|remotes?|wii ?mote|nunchu[ck]k?s?|joy-?cons?$|^joy-?cons?|memory (card|unit)s?|vmu|cables?|cords?|adapt[eo]rs?|converters?|power (supply|brick|glove|pad)|chargers?|charging|batter(y|ies)|dock|stand|mount|case|bag|pouch|skin|cover|shell|zapper|light ?gun|blaster|super scope|guncon|expansion|jumper|(rumble|transfer|controller|tremor) ?pa[kc]k?|multi-?tap|link|camera|printer|microphone|mic|head(set|phones?)|speakers?|keyboard|mouse|wheel|pedals|guitar|les paul|stratocaster|drums?|bongos|dance (mat|pad)|balance board|motion ?plus|sensor bar|kinect|eye ?toy|move|vr2?|game boy player|super game ?boy|game genie|gameshark|action replay|e-?reader|r\.?o\.?b\b|cleaning|cleaner|modem|broadband|hard drive|hdd|disk drive|datasette|monitor|manual|poster|box only|parts?|screen protector|stylus|strap)\b/;
/** Models that share a name with one that's drawn, and look nothing like it. */
const UNLIKE = /advance sp|\bsp\b|micro\b|switch lite|\bmini\b|\b2ds\b(?! xl)|top.?load|nes.?101|playstation tv|vita tv|\bnomad\b|psp ?go|\bseries s\b|turbo ?express|steam deck|flashback|evercade|analogue|retron|\bshield\b/;
const USUAL = { n64: 'Charcoal', gbc: 'Grape', wii: 'White' }; // where the first color is a special one
const NOT_COLORS = new Set(['and', 'lite', 'one', 's', 'swirl', 'sports', 'sega', 'play', 'it', 'loud', 'piano', 'crystal', 'cosmo', 'smoke', 'switch', 'super', 'nintendo']);

/** Which color a title says it has, as a place in the drawing's list. If it says none, `usual` does. */
function colorIn(kind, title, usual) {
  const colors = DRAWINGS[kind].colors ?? [], words = new Set(title.replace(/grey/g, 'gray').replace(/colou?r/g, '').match(/[a-z]+/g) ?? []);
  let best = -1, most = 0;
  colors.forEach(([name], i) => {
    const all = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]+/g), said = all.filter((w) => words.has(w));
    const score = said.some((w) => !NOT_COLORS.has(w)) || said.length === all.length ? said.length / all.length + said.length / 100 : 0;
    if (score > most) [best, most] = [i, score];
  });
  return best >= 0 ? best : usual ? colorIn(kind, usual) : Math.max(0, colors.findIndex(([name]) => name === USUAL[kind]));
}

/** Who mostly makes controllers, also when the name doesn't say that it is one: "8BitDo Ultimate". */
const PADS_BY = /\b(8bitdo|mobapad|gulikit|gamesir|nyxi|easysmx|flydigi|powera|scuf|hori(pad)?|binbok|bigbig ?won|victrix|nacon|afterglow)\b/;
/** Made by others, or a special model: not like the one that's drawn. Then what only goes with one. */
const ANOTHER = /\b(mad ?catz|hori(pad)?|logitech|logic ?3|8bitdo|nyko|pelican|interact|intec|powera|pdp|afterglow|razer|scuf|thrustmaster|ascii(pad|ware)?|third.?party|generic|hyperkin|retro-?bit|gamesir|mobapad|gulikit|nyxi|easysmx|flydigi|binbok|bigbig ?won|victrix|nacon|turtle ?beach|brawler(64)?|elite|adaptive|arcade|fight|advantage|turbo|max|mini|satellite|edge|access|third|3rd)\b/;
const GEAR = /\b(charg\w*|cables?|cords?|docks?|stands?|mounts?|cases?|bags?|pouch|skins?|covers?|shells?|grips?|batter\w*|adapt\w*|converters?|extension|holders?|straps?|receivers?|parts?|box only|manual|cleaning|cleaner|link|multi-?tap|film|paper|replacement)\b/;
const PAD = /controller|control(ler)? ?pad|game ?pad|joy ?pad|\bpad\b/;
/** Which accessory it is: [its drawing, the color it usually has], from what it's called and the console it's for. */
function accessory(head, name) {
  const is = (words) => words.test(head), pad = is(PAD);
  if (is(GEAR)) return null;
  if (is(/super game ?boy/)) return is(/super game ?boy 2/) ? null : ['superGameBoy'];
  if (is(/(game ?boy|pocket) camera/)) return ['gbCamera'];
  if (is(/(game ?boy|pocket) printer/)) return ['gbPrinter'];
  if (is(/super scope/)) return ['superscope'];
  if (is(/power glove/)) return ['powerglove'];
  if (is(/bongos/)) return ['bongos'];
  if (is(/balance board/)) return ['balanceBoard'];
  if (is(/ps ?vr|playstation vr/)) return is(/vr ?2/) ? null : ['psvr'];
  if (is(/guitar|les paul|stratocaster/)) return is(/drum/) ? null : ['guitar']; // one for every game and console: the item says which console
  if (name === 'Sega Genesis' && is(/\b(6|six).?button arcade pad/)) return ['gen6'];
  if (is(ANOTHER)) return null;
  if (is(/joy-?cons?\b/)) return is(/\b(left|right|l|r|wheel)\b/) ? null : ['joycon'];
  if (is(/dual ?sense/)) return ['dualsense'];
  if (is(/dual ?shock ?4/)) return ['dualshock4'];
  if (is(/dual ?shock ?3|six-?axis/)) return ['dualshock3'];
  if (is(/wave ?bird/)) return ['wavebird'];
  if (is(/\bduke\b/)) return ['duke'];
  const card = is(/memory (card|unit)/);
  switch (name) {
    case 'NES':
      if (is(/zapper|light ?gun/)) return ['zapper'];
      if (is(/\br\.?o\.?b\b/)) return ['rob'];
      if (is(/game genie/)) return ['gameGenie'];
      return pad && !is(/four|power|wireless/) ? ['nespad'] : null;
    case 'Super Nintendo': return pad && !is(/wireless/) ? ['snespad'] : null;
    case 'Super Famicom': return pad && !is(/wireless/) ? ['snespad', 'super famicom'] : null;
    case 'Nintendo 64':
      if (is(/rumble ?pa[ck]k?/)) return ['rumblePak'];
      if (is(/expansion ?pa[ck]k?/)) return ['expansionPak'];
      return pad && !is(/pa[ck]k?\b|wireless/) ? ['n64pad'] : null;
    case 'GameCube': return card ? ['gcCard', is(/251/) ? 'black' : is(/1019/) ? 'white' : ''] : pad && !is(/wireless/) ? ['gcpad'] : null;
    case 'Wii':
      if (is(/nunchu[ck]k?/)) return ['nunchuk'];
      if (is(/classic/)) return is(/\bpro\b/) ? null : ['classic'];
      if (is(/wheel/)) return ['wiiWheel'];
      return is(/remote|wii ?mote/) ? ['remote'] : null;
    case 'Nintendo Switch': return pad && is(/\bpro\b/) ? ['switchpro'] : null;
    case 'Nintendo Switch 2': return pad && is(/\bpro\b/) ? ['switchpro', 'light gray sticks'] : null;
    case 'PlayStation': return card ? ['ps1Card'] : pad || is(/dual ?shock/) ? ['dualshock'] : null;
    case 'PlayStation 2': return card ? ['ps2Card'] : pad || is(/dual ?shock/) ? ['dualshock', 'black'] : null;
    case 'PlayStation 3': return is(/\bmove\b/) ? (is(/navigation|sharp ?shooter/) ? null : ['psMove']) : pad ? ['dualshock3'] : null;
    case 'PlayStation 4': return is(/\bmove\b/) ? ['psMove'] : pad ? ['dualshock4'] : null;
    case 'PlayStation 5': return pad ? ['dualsense'] : null;
    case 'Xbox': return pad ? [is(/wireless/) ? 'xboxPad' : 'controllerS'] : null;
    case 'Xbox 360': return is(/kinect/) ? ['kinect'] : pad ? ['pad360'] : null;
    case 'Xbox One': case 'Xbox Series X': return pad ? ['xboxPad'] : null;
    case 'Sega Genesis': return pad ? [is(/\b(6|six)\b/) ? 'gen6' : 'gen3'] : null;
    case 'Sega Saturn': return pad && !is(/3d/) ? ['saturnPad'] : null;
    case 'Sega Dreamcast': return card || is(/\bvmu\b|visual memory/) ? ['vmu'] : pad ? ['dcPad'] : null;
    case 'Sega Master System': return pad ? ['smsPad'] : null;
    case 'Atari 2600': return is(/joy ?stick|cx-?40|controller/) && !is(/paddle|driving|keyboard|wireless|kids|video touch/) ? ['cx40'] : null;
    default: return null;
  }
}

const lower = (title) => title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** What a title is about, without what comes with it. */
const headOf = (title) => title.replace(/[[(].*?[\])]/g, ' ').split(/\b(?:with|w\/|plus|and|for|includes?)\s|[+&]/)[0].trim() || title;
/** Whether it's called something that goes with a console, rather than one. */
export const isAccessory = (item) => !!anyOf(item) || [ACCESSORY, PADS_BY].some((re) => re.test(headOf(lower(item.title))));

/** The one drawing for all controllers without their own, and the one for everything else that goes with a console. */
export const GENERIC = { anyPad: 'Other Controller', anyGear: 'Other Accessory' };
/** Which of those was picked by hand: kept in `vinylColor` before the color, "Other Controller, White". */
const anyOf = ({ vinylColor }) => Object.keys(GENERIC).find((kind) => vinylColor?.split(', ')[0] === GENERIC[kind]);
/** Things with nothing to plug in or press: a photo says more. */
const PLAIN = /\b(manual|poster|box only|cases?|bags?|pouch|skins?|covers?|shells?|stands?|mounts?|straps?|stylus|screen protector|parts?|cleaning|cleaner)\b/;
const generic = (head) => [(PAD.test(head) || (PADS_BY.test(head) && !ACCESSORY.test(head)) || /joy ?stick|fight ?stick|arcade stick|advantage|remote|joy-?con|wii ?mote/.test(head)) && !GEAR.test(head) && !/pa[ck]k?\b/.test(head) ? 'anyPad' : 'anyGear'];
/** What to keep in `vinylColor` for a color chosen by hand, or for none. */
export const packHardwareColor = (item, color = '') => [GENERIC[anyOf(item)], color].filter(Boolean).join(', ');

/** Which drawing it gets and the color that has if the title says nothing, or null. */
function kindOfHardware(item, title) {
  const head = headOf(title), any = anyOf(item);
  if (any) return [any];
  const name = (consoleIn(head) ?? consoleIn(item.artist) ?? consoleIn(title))?.[0];
  if (/hdmi/.test(title) && /convert|adapt/.test(title)) return [name === 'Wii' ? 'hdmi' : 'anyGear'];
  if (/quick ?shot.*python/.test(title)) return ['python'];
  if (ACCESSORY.test(head) || PADS_BY.test(head)) return accessory(head, consoleIn(item.artist)?.[0] ?? name) ?? (PLAIN.test(head) && item.hasArtwork ? null : generic(head)); // "Super Game Boy" isn't for a Game Boy
  if (OTHERS[name]) return [OTHERS[name]];
  if (UNLIKE.test(title)) return null;
  if (name) return [KINDS[name]];
  return /\bpc\b|computer|desktop|tower/.test(head) ? ['pc'] : null;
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
    const title = lower(item.title), [kind, usual] = kindOfHardware(item, title) ?? [];
    const own = kind ? (DRAWINGS[kind].colors ?? []).findIndex(([name]) => name === item.vinylColor?.split(', ').at(-1)) : -1;
    found.set(key, kind ? { kind, color: own >= 0 ? own : colorIn(kind, title, usual), by: own >= 0 ? 'you' : '' } : item.hasArtwork ? null : { kind: 'other', color: 0, by: '' });
  }
  return found.get(key);
}
/** Kept in `vinylColor`, where a chosen color goes, for hardware that shows its photo after all. */
export const AS_PHOTO = 'Photo';
/** The drawing it shows, if it shows one. */
export const drawingOf = (item) => (item.vinylColor?.split(', ').at(-1) === AS_PHOTO && item.hasArtwork ? null : drawnAs(item));
export const hardwareColors = ({ kind }) => (DRAWINGS[kind].colors ?? []).map(([name, one, two]) => ({ name, css: / and /.test(name) ? `linear-gradient(90deg, ${one} 50%, ${two} 50%)` : one }));

/** Which games go in: yours for the same console, the ones with a cover if there are any. In a Pokémon edition of the Game Boy Color, your Pokémon games. */
export function gamesFor(item, items) {
  const kind = drawnAs(item)?.kind, name = NAMES[kind], mine = (...names) => items.filter((i) => i.format === 'videoGame' && !i.isWishlist && names.includes(consoleIn(i.artist)?.[0]));
  const pokemon = (i) => /pok[eé]mon/i.test(i.title);
  let all = name ? mine(...[name].flat()) : [];
  if (kind === 'gbc' && pokemon(item)) { const those = mine(name, 'Game Boy').filter(pokemon); if (those.length) all = those; } // it plays the older ones too
  const covered = all.filter((i) => i.hasArtwork);
  return covered.length ? covered : all;
}

/**
 * The games that take turns in it: the ones above, and in a Game Boy Color all its others after those, since it plays both kinds.
 * `first` is how many of them it can start with.
 */
export function turnsFor(item, items) {
  const games = gamesFor(item, items), first = games.length;
  if (drawnAs(item)?.kind !== 'gbc') return { games, first };
  const plays = items.filter((i) => i.format === 'videoGame' && !i.isWishlist && ['Game Boy Color', 'Game Boy'].includes(consoleIn(i.artist)?.[0]) && !games.includes(i));
  const covered = plays.filter((i) => i.hasArtwork);
  return { games: [...games, ...(covered.length ? covered : plays)], first: first || plays.length };
}

/** Whether a click takes its game out and puts the next one in. */
export const swapsGames = (item) => !!DRAWINGS[drawingOf(item)?.kind]?.swap;

// ---------- On the page ----------

const VARS = ['--c1', '--c2', '--see', '--k1', '--k2', '--k3'];
let made = 0;
/** The drawing as an element with its parts at hand. */
function draw({ kind, color }, box) {
  const d = DRAWINGS[kind], el = document.createElement('div');
  // geometricPrecision: Safari fits letters to their size on screen, so a name would jump when its console has grown.
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}" text-rendering="geometricPrecision" aria-hidden="true"><g transform="${d.tf ?? ''}">${d.draw(`hw${made++}`)}</g></svg>`;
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

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/, six = (hex) => (hex.length === 4 ? hex.replace(/[0-9a-f]/g, '$&$&') : hex);
/** Where a shape is in its drawing. Only a page can measure one. */
function boxOf(shape) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.cssText = 'position:absolute;visibility:hidden;width:1px;height:1px';
  const copy = svg.appendChild(shape.cloneNode());
  document.body.append(svg);
  const box = copy.getBBox();
  svg.remove();
  return box;
}
/** Gives the cartridge around a label the color its game has in Crate, see cartColor in cart.js. null: as it was drawn. */
function dye(label, look) {
  const cart = label.closest('[data-p]'), shell = cart.querySelector('path, rect');
  for (const old of cart.querySelectorAll('.see-in')) old.remove();
  const shapes = [...cart.querySelectorAll('path, rect, text')].filter((el) => el !== label);
  const paints = shapes.flatMap((el) => ['fill', 'stroke'].map((kind) => {
    const was = el.dataset[kind] ?? el.getAttribute(kind);
    if (!HEX.test(was ?? '')) return null;
    el.dataset[kind] = was;
    el.setAttribute(kind, was);
    el.removeAttribute(`${kind}-opacity`);
    return { el, kind, was: six(was) };
  })).filter(Boolean);
  if (!look) return;
  const to = dyes(paints.map(({ was }) => was), look);
  for (const { el, kind, was } of paints) if (to[was]) {
    el.setAttribute(kind, to[was]);
    if (look.clear) el.setAttribute(`${kind}-opacity`, el === shell ? 0.58 : 0.45);
  }
  if (!look.clear) return;
  // See-through: the light behind it, and its board.
  const { x, y, width, height } = boxOf(shell), back = shell.cloneNode(), board = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  Object.entries({ x: x + width * 0.09, y: y + height * 0.1, width: width * 0.82, height: height * 0.86, rx: 1, fill: '#24583f' }).forEach(([name, value]) => board.setAttribute(name, value));
  back.setAttribute('fill', '#d3d7dc');
  back.removeAttribute('fill-opacity');
  for (const el of [back, board]) { el.classList.add('see-in'); delete el.dataset.fill; shell.before(el); }
}

const WIDE = 240, HIGH = 150, INSET = 0.09; // the last one as in .drawn img
const GAMES = ['cart', 'card', 'disc', 'umd']; // the parts that aren't the console's own
const SLIDES = new Set(['hdmi', 'expansionPak', 'gcCard', 'ps1Card', 'ps2Card']); // what goes into something else simply comes out again
/**
 * What makeKit in media.js returns, for a drawing. It comes off its tile whole, and pose(out) plays the show: `seconds` long, and just
 * as well backward. `tile` is the shape of the tile. insert(game, src) puts a game's cover, or else its name, on what goes in.
 * `swap`, if it has one, is how far along the show the game is in and the power still off: from there it can come out for the next one.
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
  let at = 0, frame = 0, rest = null, left = 0;
  const playOn = () => {
    if (!d.playOn || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const since = performance.now(), next = (now) => { frame = d.playOn(parts, Math.max(0, now - since) / 1000) ? requestAnimationFrame(next) : 0; if (!frame) d.pose(parts, at); };
    frame = requestAnimationFrame(next);
  };
  const label = svg.querySelector('[data-game]'), size = Number(label?.getAttribute('font-size'));
  const kit = { el, cover, w, h, ar: w / h, src: true, total: w, item, pieces: 1, seconds: d.d, swap: d.swap && d.swap / d.d, turn() {}, showBack() {}, forget() { cancelAnimationFrame(frame); }, paint: () => Promise.resolve(), painted: Promise.resolve() };
  kit.pose = (all, open) => {
    svg.style.transform = open === 1 ? '' : `translate(${from.x * (1 - open)}px, ${from.y * (1 - open)}px) scale(${from.k + (1 - from.k) * open})`;
    if (rest) rest.style.transform = svg.style.transform;
    cover.style.opacity = Math.max(0, Math.min(1, 1.15 - open * 1.4));
    const t = Math.max(0, Math.min(1, all)) * d.d;
    if (t === at) return;
    cancelAnimationFrame(frame);
    at = t;
    d.pose(parts, t);
    if (t === d.d) playOn();
  };
  /** The way back isn't the show in reverse: the console as it sits on its shelf comes through, so its lights go out, and its game lifts away. */
  kit.leave = (x) => {
    if (x === left) return;
    left = x;
    if (SLIDES.has(drawn.kind)) { d.pose(parts, at * (1 - x * x * (3 - 2 * x))); return; }
    if (!rest) svg.before(rest = draw(drawn, [0, 0, WIDE, HIGH]).svg);
    rest.style.transform = svg.style.transform;
    rest.style.opacity = Math.min(1, x / 0.3); // under it first: shadows and clear plastic would jump
    const gone = Math.max(0, Math.min(1, (x - 0.15) / 0.75)), soft = gone * gone * (3 - 2 * gone);
    svg.style.opacity = x ? 1 - soft : '';
    for (const name of GAMES) if (parts[name] && drawn.kind !== 'evercadeVs') parts[name].style.translate = x ? `0 ${-22 * x * (2 - x)}px` : '';
  };
  kit.insert = (game, src, look) => {
    if (!label) return;
    dye(label, look);
    if (d.show?.(parts, game?.title, src || '')) d.pose(parts, at);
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
