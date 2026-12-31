// The color of a game's cartridge or card: the usual one for its console, the one a well-known game came in, or chosen by hand.
import { colorName, hexOf, packVinylColor, unpackVinylColor } from './vinyl.js';

// The plastic in each drawing in media.js: the shell's own color first, then its lighter and darker parts.
const SHELLS = {
  nes: ['#a5a6a8', '#959699', '#7b7c80', '#6e6f73'], snes: ['#b9b8bd', '#a5a4aa', '#8b8a91', '#8d8c93'], n64: ['#8e9095', '#a6a8ad', '#7f8186', '#74767b', '#66686d'],
  gameBoy: ['#a9abb0', '#94969c', '#8b8d93', '#7c7e84'], gameBoyColor: ['#a59cc9'], gameBoyAdvance: ['#56575f', '#6b6c75', '#3f4047', '#8a8b94'],
  ds: ['#3b3c42', '#2a2b30', '#77787f'], ds3: ['#d3d5da', '#b4b7be', '#8c9098'], card: ['#3a3b40', '#6a6b72'], switch2: ['#d2342f', '#f0a29d'], vita: ['#26282f', '#4d505a'],
  famicom: ['#c33b34', '#a52f2a', '#8f2823'], superFamicom: ['#b6b7bb', '#a4a5aa', '#8b8c92', '#93949a'], virtualBoy: ['#2a2a2f', '#17171a'],
  masterSystem: ['#26262a', '#3c3c42', '#6a6a72'], gameGear: ['#2c2c31', '#48484f', '#1b1b1f', '#6a6a72'], cartridge: ['#2b2b30', '#1f1f23', '#3a3a40'],
  neoGeo: ['#202024', '#17171a', '#303036', '#37373d'], atari: ['#222226', '#303036', '#36363c', '#111113'], lynx: ['#3b3c42', '#53545b'], jaguar: ['#26262a', '#111113'], intellivision: ['#2b2622', '#463e37'],
};
export const hasShell = (medium) => !!SHELLS[medium];
export const isCard = (medium) => ['card', 'switch2', 'ds', 'ds3', 'vita'].includes(medium);

// Games that came in a color of their own in North America: [title, color, see-through].
const KNOWN = {
  nes: [[/zelda/, 'Gold']],
  snes: [[/killer instinct/, 'Black'], [/maximum carnage|\bdoom\b/, 'Red']],
  cartridge: [[/maximum carnage/, 'Red']],
  n64: [[/majora|stadium 2/, 'Gold'], [/donkey kong 64|pro skater 2/, 'Yellow'], [/spider-?man/, 'Red'], [/sarge'?s heroes 2/, 'Green'], [/pro skater 3|turok 2|rage wars/, 'Black'], [/world is not enough|pro skater/, 'Blue']],
  gameBoy: [[/pokemon.*\bred\b/, 'Red'], [/pokemon.*\bblue\b/, 'Blue'], [/pokemon.*yellow|donkey kong land/, 'Yellow'], [/pokemon.*gold/, 'Gold'], [/pokemon.*silver/, 'Silver']],
  gameBoyColor: [[/pokemon.*gold/, 'Gold'], [/pokemon.*silver/, 'Silver'], [/pokemon.*yellow/, 'Yellow'], [/pokemon.*crystal/, 'Sky Blue', true], [/tilt.*tumble/, 'Pink', true]],
  gameBoyAdvance: [[/pokemon.*ruby/, 'Red', true], [/pokemon.*sapphire/, 'Blue', true], [/pokemon.*emerald/, 'Green', true], [/pokemon.*fire ?red/, 'Red'], [/pokemon.*leaf ?green/, 'Green'], [/topsy/, 'Green'], [/boktai/, 'Clear', true]],
};

/** {color, clear, by}: `by` is 'you', 'game' for one that came in its own color, or '' for the console's usual one. */
export function cartColor(item, medium) {
  const own = item.vinylColor && unpackVinylColor(item.vinylColor);
  if (own?.look === 'Solid') return { color: own.colors[0], clear: own.clear || own.colors[0] === 'Clear', by: 'you' };
  const title = item.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'");
  const known = KNOWN[medium]?.find(([names]) => names.test(title));
  if (known) return { color: known[1], clear: !!known[2], by: 'game' };
  return { color: SHELLS[medium][0], clear: medium === 'gameBoyColor', by: '' };
}
/** To keep in the item's `vinylColor`, written like a record's. */
export const packCartColor = ({ color, clear }) => packVinylColor({ look: 'Solid', colors: [color], clear: clear && color !== 'Clear' });

export function cartColorName({ color, clear, by }) {
  if (!by) return 'Usual Color';
  return `${clear && color !== 'Clear' ? 'See-through ' : ''}${colorName(color)}`;
}

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex) => parts(hex).reduce((sum, v) => sum + v, 0) / 765;
/** `color` made lighter or darker by as much as `tone` is than `base`. */
function shade(color, tone, base) {
  const t = light(tone), b = light(base);
  // Shadows on black plastic wouldn't show.
  const from = parts(color).map((v) => Math.max(v, 38));
  const to = from.map((v) => (t <= b ? v * (t / b) : v + (255 - v) * Math.min(0.6, ((t - b) / (1 - b)) * 1.2)));
  return `#${to.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/** A drawing from media.js in the item's color. What's inside shows through see-through plastic. */
export function dyed(html, medium, { color, clear, by }) {
  const [base, ...rest] = SHELLS[medium];
  if (!by && !clear) return html;
  const tones = Object.fromEntries([base, ...rest].map((tone) => [tone, shade(hexOf(color), tone, base)]));
  const plastic = html.replace(/(fill|stroke)="(#[0-9a-f]{6})"/g, (all, kind, tone) => (tones[tone] ? `${kind}="${tones[tone]}"${clear ? ` ${kind}-opacity="${tone === base ? 0.68 : 0.5}"` : ''}` : all));
  if (!clear) return plastic;
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(html).map(Number), at = (x, y, ww, hh, fill) => `<rect x="${w * x}" y="${h * y}" width="${w * ww}" height="${h * hh}" fill="${fill}"/>`;
  const pins = Array.from({ length: 16 }, (_, i) => at(0.155 + i * 0.0435, 0.905, 0.026, 0.055, '#d9b765')).join('');
  const shell = html.match(new RegExp(`<(path|rect)[^>]*fill="${base}"/>`))[0].replace(base, '#e9edf0'); // light behind it
  return plastic.replace(/<svg [^>]*>/, (open) => `${open}${shell}${at(0.11, 0.2, 0.78, 0.77, '#3f7a5f')}${at(0.17, 0.82, 0.24, 0.06, '#26272c')}${at(0.56, 0.82, 0.26, 0.06, '#26272c')}${pins}`);
}
