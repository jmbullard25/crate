// The color of a game's cartridge or card: the usual one for its console, the one a well-known game came in, or chosen by hand.
import { colorName, hexOf, packVinylColor, unpackVinylColor } from './vinyl.js';

// The plastic in each drawing in cartridges.js and media.js: the shell's own color first, then any other shades of it.
const SHELLS = {
  nes: ['#8e8f92'], snes: ['#a9a7ae'], n64: ['#8f9094'], gameBoy: ['#b1a9ae'], gameBoyColor: ['#7b7c85'], gameBoyAdvance: ['#55565b'], ds: ['#4b4c54'], ds3: ['#e6e6e8'],
  card: ['#33343a'], switch2: ['#d2342f'], vita: ['#2b2d33'], famicom: ['#c33b34'], superFamicom: ['#bcbec3'], virtualBoy: ['#b5b1b6'], masterSystem: ['#2a2a2e'], gameGear: ['#2b2b30'],
  neoGeo: ['#232327'], atari: ['#26262a'], lynx: ['#4c4f58'], jaguar: ['#2a2a2e'], cartridge: ['#2b2b30', '#1f1f23', '#3a3a40'], intellivision: ['#2b2622', '#463e37'],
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

const grey = (hex) => Math.max(...parts(hex)) - Math.min(...parts(hex)) < 26;
/** For a cartridge in a console, see hardware.js: what each of its shapes' colors becomes, if that's its plastic. The shell comes first. */
export function dyes([base, ...rest], { color, clear, by }) {
  if (!by && !clear) return {};
  const plastic = rest.filter((tone) => tone !== '#ffffff' && Math.abs(light(tone) - light(base)) < 0.34 && (grey(tone) || !grey(base)) && parts(tone).every((v, i) => Math.abs(v - parts(base)[i]) < 100));
  return Object.fromEntries([base, ...plastic].map((tone) => [tone, shade(hexOf(color), tone, base)]));
}

/** A drawing from media.js in the item's color. What's inside shows through see-through plastic. */
export function dyed(html, medium, { color, clear, by }) {
  const [base, ...rest] = SHELLS[medium];
  if (!by && !clear) return html;
  const tones = Object.fromEntries([base, ...rest].map((tone) => [tone, shade(hexOf(color), tone, base)]));
  const plastic = html.replace(/(fill|stroke)="(#[0-9a-f]{6})"/g, (all, kind, tone) => (tones[tone] ? `${kind}="${tones[tone]}"${clear ? ` ${kind}-opacity="${tone === base ? 0.58 : 0.45}"` : ''}` : all));
  if (!clear) return plastic;
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(html).map(Number), at = (x, y, ww, hh, fill) => `<rect x="${w * x}" y="${h * y}" width="${w * ww}" height="${h * hh}" fill="${fill}"/>`;
  const [x, y, ww, hh] = medium === 'gameBoyColor' ? [0.055, 0.075, 0.89, 0.895] : [0.11, 0.2, 0.78, 0.77], n = 20;
  const pins = Array.from({ length: n }, (_, i) => at(x + ww * (0.03 + (i * 0.945) / n), 0.925, (ww * 0.6) / n, 0.045, '#d9b765')).join('');
  const shell = html.match(new RegExp(`<(path|rect)[^>]*fill="${base}"/>`))[0].replace(base, '#d3d7dc'); // light behind it
  return plastic.replace(/<svg [^>]*>/, (open) => `${open}${shell}${at(x, y, ww, hh, '#24583f')}${at(0.17, 0.82, 0.24, 0.06, '#26272c')}${at(0.56, 0.82, 0.26, 0.06, '#26272c')}${pins}`);
}
