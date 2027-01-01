// What you look into where a box or a case is open: bare board, or the plastic of that kind of case with its tray. Drawn as if it had depth:
// the walls run away from you towards the inside of the spine, from wherever you look at them. See solid() in media.js, which turns it.

// Colors of the real ones: `wall` is the plastic or the board, `rim` the edge that faces you. `tray` is how far the part that holds the disc
// or the card stands out from the back, `paper` is the back of a booklet behind a clear front.
const board = (wall, rim) => ({ wall, rim, thin: 0.045 });
const plastic = (wall, rim, more) => ({ wall, rim, thin: 0.09, tray: 0.4, ...more });
const INTERIORS = {
  gray: board('#b5ab9b', '#d8d0c2'), // gray board, printed on one side: most boxes of games
  white: board('#dcd8cf', '#f1eee7'), // sleeves of tapes
  black: plastic('#2f3034', '#55575d'),
  whitePlastic: plastic('#dfe1e4', '#f7f8f9'),
  blue: plastic('#2f6fbe', '#6aa2e2'),
  green: plastic('#5c9c35', '#93cb68'),
  red: plastic('#a8323c', '#d8666e'),
  clear: plastic('#bcc4c9', '#e9eef0'),
  jewel: plastic('#3a3c42', '#dde3e6', { paper: '#efede8', thin: 0.07 }), // clear outside, with a dark tray
};

// The first that fits. Those for newer consoles come first where one name is part of another.
const CASES = [
  [/switch|ps ?3\b|playstation ?3|\bpsp\b|playstation portable/, 'clear'], [/3ds\b|\bwii(?! ?u)\b/, 'whitePlastic'],
  [/\bwii ?u\b|\bps ?[45]\b|playstation ?[45]|\bvita\b/, 'blue'], [/xbox/, 'green'],
  [/ps ?2\b|playstation ?2|game ?cube|\b(2ds|ds|dsi)\b|genesis|mega ?drive|master system|neo geo/, 'black'],
  [/\bps ?(1|one|x)\b|playstation|dreamcast|saturn|(sega|mega)[ -]?cd|cd-?i\b|3do|turbografx|pc engine|hucard|amiga cd|jaguar cd/, 'jewel'],
];
const FORMAT = { cd: 'jewel', cassette: 'jewel', miniDisc: 'clear', dcc: 'clear', bluRay: 'blue', hdDVD: 'red', vhs: 'white', betamax: 'white', eightTrack: 'white', reelToReel: 'gray' };

/** What an item's case is like inside. `onDisc`: a game that comes on one, which is in a plastic case unless we know better. */
export function interiorName(item, onDisc) {
  if (item.format !== 'videoGame') return FORMAT[item.format] ?? 'black';
  return CASES.find(([names]) => names.test(item.artist.toLowerCase()))?.[1] ?? (onDisc ? 'black' : 'gray');
}

const mix = (color, amount) => `color-mix(in srgb, ${color} ${Math.round(100 - amount * 100)}%, #000)`;
let drawn = 0;

/**
 * The open side of a box: `t` wide, `h` high and `deep` from there to its spine. look(x, y, z) draws it for an eye that is x to the right of
 * its middle, y below it and z in front of it.
 */
export function makeInterior(name, t, h, deep) {
  const { wall, rim, thin, tray, paper } = INTERIORS[name], id = `in${++drawn}`;
  const edge = Math.max(1, t * thin), right = t / 2 - edge, top = h / 2 - edge;
  const fade = (key, color, way, near, far) => `<linearGradient id="${id}${key}" ${way}><stop stop-color="${mix(color, near)}"/><stop offset=".5" stop-color="${mix(color, (near + far) / 2 + 0.08)}"/><stop offset="1" stop-color="${mix(color, far)}"/></linearGradient>`;
  const ltr = 'x2="1"', rtl = 'x1="1" x2="0"', down = 'x2="0" y2="1"', up = 'x2="0" y1="1" y2="0"';
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `${-t / 2} ${-h / 2} ${t} ${h}`);
  // The light comes from the upper left, so it falls on the back and the bottom.
  el.innerHTML = `<defs>${fade('f', paper ?? wall, ltr, 0.2, 0.62)}${fade('b', wall, rtl, 0.02, 0.5)}${fade('t', wall, down, 0.34, 0.68)}${fade('g', wall, up, 0.06, 0.5)}</defs>
    <rect x="${-t / 2}" y="${-h / 2}" width="${t}" height="${h}" fill="${rim}"/>
    <rect x="${-right}" y="${-top}" width="${2 * right}" height="${2 * top}" fill="${mix(wall, 0.6)}"/>
    <svg x="${-right}" y="${-top}" width="${2 * right}" height="${2 * top}" viewBox="${-right} ${-top} ${2 * right} ${2 * top}" preserveAspectRatio="none" overflow="hidden">${['f', 'b', 't', 'g'].map((key) => `<path fill="url(#${id}${key})"/>`).join('')}
    ${tray ? `<path fill="${wall}"/><path fill="url(#${id}b)"/>` : ''}</svg>
    <path d="M${-t / 2 + 0.5} ${-h / 2}v${h}" stroke="#fff" stroke-opacity=".35"/><path d="M${t / 2 - 0.5} ${-h / 2}v${h}" stroke="#000" stroke-opacity=".25"/>`;
  const [front, back, ceiling, floor, face, plate] = el.querySelectorAll('svg > svg > path');

  function look(x, y, z) {
    /** Where a point that lies `d` behind the opening shows in it. */
    const at = (u, v, d) => { const s = z / (z + d); return [x + (u - x) * s, y + (v - y) * s]; };
    const quad = (path, ...points) => path.setAttribute('d', `M${points.map((p) => p.map((n) => n.toFixed(2)).join(' ')).join('L')}z`);
    const [l, a] = at(-right, -top, deep), [r, b] = at(right, top, deep);
    const shown = (path, on, ...points) => (on ? quad(path, ...points) : path.setAttribute('d', ''));
    shown(front, l > -right, [-right, -top], [l, a], [l, b], [-right, top]);
    shown(back, r < right, [right, -top], [r, a], [r, b], [right, top]);
    shown(ceiling, a > -top, [-right, -top], [right, -top], [r, a], [l, a]);
    shown(floor, b < top, [-right, top], [right, top], [r, b], [l, b]);
    if (!tray) return;
    const u = right - 2 * right * tray, lip = deep * 0.03, [p, q] = at(u, -top, lip), [p2, q2] = at(right, top, lip), [e] = at(u, 0, deep);
    quad(face, [p, q], [Math.max(p, p2), q], [Math.max(p, p2), q2], [p, q2]);
    shown(plate, e < p, [p, q], [e, a], [e, b], [p, q2]);
  }
  look(0, 0, deep * 3);
  return { el, look };
}
