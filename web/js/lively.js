// A little more life for the consoles: what goes in sways on its way down, the console gives a bit when it lands,
// lights wake up, and what has a screen plays a few seconds of a made-up game. On top of the poses in consoles.js and traced.js.
import { DRAWINGS } from './traced.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, k) => a + (b - a) * k;
const io = (v) => v * v * (3 - 2 * v), out = (v) => 1 - (1 - v) ** 3, inn = (v) => v * v * v, lin = (v) => v;
const q = (t, a, b, e = io) => e(clamp((t - a) / (b - a)));
const bump = (t, a, b) => Math.sin(Math.PI * q(t, a, b, lin));
const n = (v) => +v.toFixed(3);
const many = (count, f) => Array.from({ length: count }, (_, i) => f(i)).join('');
const move = (el, x, y, more = '') => el?.setAttribute('transform', `translate(${n(x)} ${n(y)})${more}`);
const show = (el, v) => el?.setAttribute('opacity', n(v));
/** Swings out and settles, from second a. */
const settle = (t, a, long = 0.45, swings = 1.5) => (t <= a || t >= a + long ? 0 : Math.sin(2 * Math.PI * swings * (t - a) / long) * (1 - (t - a) / long) ** 2);

// ---------- The games, each 60 x 40 and with the middle 44 x 30 always in view. k is how far along it is, 0 to 1. ----------
const box = (x, y, w, h, c, r = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${o}/>`;
const shape = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`;
const piece = (name, s, o = '') => `<g data-p="g-${name}" ${o}>${s}</g>`;
const kart = (c) => `<ellipse cy=".6" rx="5.6" ry="1" opacity=".25"/>${box(-5.2, -3.6, 2.4, 4, '#1b1c20', 0.8)}${box(2.8, -3.6, 2.4, 4, '#1b1c20', 0.8)}${shape('M-3.6-4.4h7.2l.8 4h-8.800z', c)}${box(-4, -5.4, 8, 1.3, c, 0.5)}<circle cy="-6.900" r="2.300" fill="#f4f4f6"/>${box(-2.300, -7.300, 4.600, 1.100, c)}`;
const COLORS = { sky: '#8fd0f5', far: '#7cc08a', ground: '#4fae5c', block: '#c77b45', edge: '#8a4f28', hero: '#e8482f', coin: '#f7c531', pole: '#f4f4f6', flag: '#2f86d8', ink: '#2a2b30' };
const GREEN = { sky: '#9bbc0f', far: '#8bac0f', ground: '#306230', block: '#306230', edge: '#0f380f', hero: '#0f380f', coin: '#306230', pole: '#0f380f', flag: '#306230', ink: '#0f380f' };

const GAMES = {
  /** Round a bend behind a kart, past another one and over the line. */
  race: {
    draw: () => `${box(0, 0, 60, 40, '#8fd0f5')}${piece('hills', shape('M-20 18q10-9 20-3t20-3 20 1 20-2 20 3v5h-100z', '#6fb27c'))}${box(0, 17.500, 60, 23, '#4fae5c')}${shape('M28.500 17.500h3L62 41H-2z', '#e9eaee')}${shape('M28.700 17.500h2.600L56 41H4z', '#5b5e68')}${many(6, (i) => piece(`dash${i}`, box(-0.6, -1.2, 1.2, 2.4, '#f4f4f6')))}
      ${piece('line', `${box(-26, -26, 1.500, 26, '#d9dbe0')}${box(24.500, -26, 1.500, 26, '#d9dbe0')}${box(-26, -26, 52, 6, '#f4f4f6')}${many(26, (i) => box(-26 + (i >> 1) * 4 + (i % 2) * 2, i % 2 ? -23 : -26, 2, 3, '#1b1c20'))}`)}${piece('other', kart('#2f86d8'))}${piece('kart', kart('#e8482f'))}`,
    pose(p, k) {
      const gone = mix(0, 5, k * (1.35 - 0.35 * k)), far = (z) => 17.500 + 22 * z ** 2;
      for (let i = 0; i < 6; i++) { const z = (i / 6 + gone) % 1; move(p[`g-dash${i}`], 30, far(z), ` scale(${n(0.1 + z * z * 1.500)})`); }
      const turn = Math.sin(k * 9) * (1 - q(k, 0.7, 1));
      move(p['g-hills'], 10 - turn * 5, 0);
      move(p['g-kart'], 30 + turn * 6, 35 - bump(k, 0.3, 0.4) * 1.600, ` rotate(${n(Math.cos(k * 9) * 5 * (1 - q(k, 0.6, 0.9)))})`);
      const z = mix(0.42, 1.25, q(k, 0.15, 0.62, inn));
      move(p['g-other'], 30 - 11 * z * z, far(z), ` scale(${n(0.1 + z * z * 0.95)})`);
      const l = q(k, 0.58, 0.97, inn);
      move(p['g-line'], 30, far(l * 0.8), ` scale(${n(0.04 + l * 0.86)})`);
      show(p['g-line'], q(k, 0.56, 0.62));
    },
  },
  /** Runs, hops over what's in the way, takes the coins, and puts up the flag. */
  hop: {
    at: [36, 58, 80], end: 104,
    draw: (c) => `${box(0, 0, 60, 40, c.sky)}${piece('hills', many(5, (i) => shape(`M${i * 26 - 6} 33q9-${i % 2 ? 15 : 10} 18 0z`, c.far)))}
      ${piece('land', `${box(-10, 32, 190, 9, c.ground)}${many(32, (i) => box(-10 + i * 6, 33.200, 3, 1, c.edge, 0.4, 'opacity=".45"'))}${GAMES.hop.at.map((x, i) => many(i === 1 ? 2 : 1, (j) => `${box(x, 27.500 - j * 4.500, 4.500, 4.500, c.edge, 0.5)}${box(x + 0.4, 27.900 - j * 4.500, 3.700, 3.500, c.block, 0.4)}`)).join('')}
        ${GAMES.hop.at.map((x, i) => piece(`coin${i}`, `<circle cx="${x + 2.200}" cy="${i === 1 ? 12.500 : 16}" r="1.900" fill="${c.edge}"/><circle cx="${x + 2.200}" cy="${i === 1 ? 12.500 : 16}" r="1.400" fill="${c.coin}"/>`)).join('')}
        ${box(GAMES.hop.end, 11, 1, 21, c.pole)}<circle cx="${GAMES.hop.end + 0.5}" cy="10.500" r="1.200" fill="${c.coin}"/>${piece('flag', shape(`M${GAMES.hop.end + 1} 12h8l-2.500 2.500 2.500 2.500h-8z`, c.flag))}`)}
      ${piece('hero', `${piece('leg0', box(-2.200, -1.600, 1.700, 1.800, c.ink, 0.4))}${piece('leg1', box(0.5, -1.600, 1.700, 1.800, c.ink, 0.4))}${box(-2.600, -6.400, 5.200, 5.200, c.hero, 1.200)}${box(0.4, -5, 1, 1.500, '#fff', 0.4)}`)}`,
    pose(p, k) {
      const { at: walls, end } = GAMES.hop, x = mix(16, end - 4, k * (1.2 - 0.2 * k)), left = Math.max(0, x - 22);
      let up = 0;
      walls.forEach((w, i) => {
        const near = (x - w - 2.200) / (i === 1 ? 11 : 9.500);
        if (Math.abs(near) < 1) up = Math.max(up, (i === 1 ? 14 : 10) * (1 - near * near));
        const got = q(x, w - 1, w + 5);
        move(p[`g-coin${i}`], 0, -got * 4); show(p[`g-coin${i}`], 1 - got);
      });
      move(p['g-hills'], -left * 0.4, 0); move(p['g-land'], -left, 0);
      move(p['g-hero'], x - left, 32 - up);
      const step = up || k === 1 || k === 0 ? 0 : Math.sin(x * 0.9);
      move(p['g-leg0'], 0, Math.min(0, step)); move(p['g-leg1'], 0, Math.min(0, -step));
      move(p['g-flag'], 0, mix(14, 0, q(k, 0.86, 1, out)));
    },
  },
  /** Three pieces fall. The last one fills four rows, they flash and are gone, and what was on top comes down. */
  blocks: {
    draw: (c) => {
      const cell = (x, y, f) => `${box(20 + x * 2.500, 5 + y * 2.500, 2.500, 2.500, c.edge)}${box(20.300 + x * 2.500, 5.300 + y * 2.500, 1.900, 1.900, f, 0.3)}`, fills = c === GREEN ? ['#306230', '#8bac0f', '#306230', '#8bac0f'] : ['#e8482f', '#f7c531', '#2f86d8', '#37a35a'];
      const wall = `${box(17.500, 3, 2, 30, c.edge)}${box(40.500, 3, 2, 30, c.edge)}${box(17.500, 32.500, 25, 2, c.edge)}`;
      const open = new Set(['0,7', '1,7', '0,8', '1,8', '4,7', '5,7', '6,7', '5,8', '7,7', '7,8', '7,9', '7,10']); // where the pieces go
      return `${box(0, 0, 60, 40, c === GREEN ? c.sky : '#2c3f7a')}${box(19.500, 0, 21, 33, c === GREEN ? '#8bac0f' : '#17181c', 0, c === GREEN ? 'opacity=".5"' : '')}${wall}
        ${piece('rows', many(32, (i) => { const x = i % 8, y = 7 + (i >> 3); return open.has(`${x},${y}`) ? '' : cell(x, y, fills[(x * 3 + y * 5) % 4]); }))}${piece('rest', [[2, 6], [3, 6], [2, 5]].map(([x, y]) => cell(x, y, fills[3])).join(''))}
        ${piece('one', [[0, 7], [1, 7], [0, 8], [1, 8]].map(([x, y]) => cell(x, y, fills[1])).join(''))}${piece('two', [[4, 7], [5, 7], [6, 7], [5, 8]].map(([x, y]) => cell(x, y, fills[2])).join(''))}${piece('three', [7, 8, 9, 10].map((y) => cell(7, y, fills[0])).join(''))}
        ${piece('flash', box(20, 22.500, 20, 10, c === GREEN ? '#e0f0a0' : '#fff'))}`;
    },
    pose(p, k) {
      const fall = (a, b) => Math.round(mix(-11, 0, q(k, a, b, lin)));
      move(p['g-one'], 0, fall(0, 0.24) * 2.500); move(p['g-two'], 0, fall(0.24, 0.48) * 2.500); show(p['g-two'], k > 0.24 ? 1 : 0);
      move(p['g-three'], 0, fall(0.5, 0.72) * 2.500); show(p['g-three'], k > 0.5 && k < 0.88 ? 1 : 0);
      for (const name of ['rows', 'one']) show(p[`g-${name}`], k < 0.88 ? 1 : 0);
      if (k >= 0.88) show(p['g-two'], 0);
      move(p['g-rest'], 0, q(k, 0.92, 1, inn) * 10);
      show(p['g-flash'], Math.max(bump(k, 0.74, 0.82), bump(k, 0.83, 0.93)));
    },
  },
  /** Among the stars: three shots, three hits. */
  ship: {
    draw: (c) => `${box(0, 0, 60, 40, '#10122a')}${[0.35, 0.8].map((s, j) => piece(`stars${j}`, many(26, (i) => box((i * 37) % 120, 4 + (i * 23 + j * 9) % 32, s, s, '#cfd6f5', 0.2)))).join('')}
      ${[0, 1, 2].map((i) => piece(`foe${i}`, `${shape('M-3-1.500l1.500-1.800h3L3-1.500v2.300L1.300 2.600h-2.600L-3 .8z', ['#f26b45', '#7ad06a', '#f7c531'][i])}${box(-1.700, -0.8, 1.100, 1.200, '#10122a')}${box(0.6, -0.8, 1.100, 1.200, '#10122a')}`) + piece(`boom${i}`, many(6, (j) => `<circle cx="${n(Math.cos(j * 1.047) * 3)}" cy="${n(Math.sin(j * 1.047) * 3)}" r=".8" fill="#ffd87a"/>`)) + piece(`shot${i}`, box(-1.500, -0.35, 3, 0.7, '#8ff0ff', 0.3))).join('')}
      ${piece('ship', `${piece('fire', shape('M-4.500-1l-3.500 1 3.500 1z', '#ffb347'))}${shape('M-4.500-2.800l3 .8L6 0l-7.500 2-3 .8 1-2.800z', '#e9ebf2')}${shape('M-.5-1.300L2.500-.3H-.8z', c.flag)}`)}`,
    ys: [13, 27, 20],
    pose(p, k) {
      const { ys } = GAMES.ship, when = [0.24, 0.52, 0.8];
      move(p['g-stars0'], -k * 24, 0); move(p['g-stars1'], -k * 56, 0);
      const y = [0, 1, 2].reduce((v, i) => mix(v, ys[i], q(k, when[i] - 0.2, when[i] - 0.07)), 20);
      move(p['g-ship'], mix(6, 17, q(k, 0, 0.14, out)) + q(k, 0.88, 1) * 4, y);
      move(p['g-fire'], 0, 0, ` scale(${n(1 + 0.35 * Math.sin(k * 90) * (1 - q(k, 0.9, 1)))} 1)`);
      ys.forEach((at, i) => {
        const hit = when[i], x = mix(60, 44, q(k, hit - 0.24, hit, out));
        move(p[`g-foe${i}`], x, at + Math.sin(k * 14 + i) * 0.6); show(p[`g-foe${i}`], k < hit ? 1 : 0);
        move(p[`g-shot${i}`], mix(23, x - 3, q(k, hit - 0.07, hit, lin)), at); show(p[`g-shot${i}`], k > hit - 0.07 && k < hit ? 1 : 0);
        move(p[`g-boom${i}`], x, at, ` scale(${n(mix(0.3, 1.700, q(k, hit, hit + 0.1, out)))})`); show(p[`g-boom${i}`], k < hit ? 0 : 1 - q(k, hit, hit + 0.12));
      });
    },
  },
};

// ---------- Which console does what ----------
/**
 * play: [game, where its screen is, from second, to second, its colors]; a screen that isn't level with the drawing has `inside` instead of a place.
 * lands: when something lands in it, and how hard. sway: what goes in rocks a little until then. hums: from when a disc spins up.
 * wakes: [a light, from second]: it comes up, dips and stays. d: how long it all takes now.
 */
const cart = (lands, wakes, d, more) => ({ lands: [[lands, 1]], sway: lands - 0.2, wakes, d, ...more });
const disc = (lands, wakes, d, more) => ({ lands: lands ? [[lands, 0.7]] : [], hums: lands ? lands + 0.05 : 1.750, wakes, d, ...more });
const LIVELY = {
  switch2: { d: 5.8, lands: [[1.120, 0.9, 1], [1.320, 0.9, 1]], snap: [15, 0, 5], play: ['race', [61, 40, 118, 69], 2.950, 5.500], ring: [2.150, 2.750] },
  switch: { d: 5.2, lands: [[1.120, 0.8], [1.320, 0.8]], snap: [0, -24, 0], play: ['hop', [60, 44, 120, 65], 2.300, 5] },
  wiiu: { d: 4.4, play: ['ship', [52.500, 74.200, 91, 52.300], 1.700, 4.200] },
  gbc: { d: 5, lands: [[1.080, 0.8]], sway: 0.75, play: ['hop', [98.300, 22.300, 43.500, 38.600], 2.500, 4.800] },
  gameBoy: { d: 5.2, lands: [[1.080, 0.8]], sway: 0.75, play: ['blocks', [97, 31, 45, 38], 2.650, 5, GREEN] },
  gameBoyAdvance: { d: 4.9, lands: [[1.130, 0.8]], sway: 0.8, play: ['ship', [74, 47, 92, 61], 2.250, 4.700] },
  ds: { d: 4.9, lands: [[0.45, 0.6]], play: ['blocks', null, 2.250, 4.700] },
  ds3: { d: 5.3, lands: [[0.45, 0.6]], play: ['hop', null, 2.600, 5.100] },
  lynx: { d: 4.2, play: ['ship', [77, 43, 86, 52], 1.500, 4] },
  gameGear: { d: 5.2, lands: [[1.040, 0.8]], sway: 0.75, play: ['race', [80, 45, 80, 54], 2.600, 5] },
  psp: { d: 4.9, lands: [[1.180, 0.6]], play: ['race', [69.900, 39.200, 99.900, 56.700], 2.350, 4.700] },
  vita: { d: 2.6 },
  virtualBoy: { d: 4.6, lands: [[1.080, 0.7]], sway: 0.75 },
  nes: { d: 4.4, lands: [[2.060, 0.7], [2.800, 1]], blinks: ['led', 3.080] },
  n64: cart(1.480, [['led', 2.050]], 3.1, { sway: 0.85 }), famicom: cart(1.830, [], 2.6, { sway: 1.300 }),
  snes: cart(1.500, [['led', 2.100]], 3.2, { sway: 0.95 }), superFamicom: cart(1.500, [['led', 2.100]], 3.2, { sway: 0.95 }),
  genesis: cart(1.500, [['led', 2.000]], 3.1, { sway: 0.95 }), sega32x: cart(1.260, [['led', 2.000]], 3.1, { sway: 0.95 }), masterSystem: cart(1.500, [['led', 2.050]], 3.1, { sway: 0.95 }),
  atari2600: cart(1.500, [], 3, { sway: 0.95 }), atari5200: cart(1.500, [['led', 2]], 3.1, { sway: 0.95 }), atari7800: cart(1.500, [['led', 2]], 3.1, { sway: 0.95 }),
  jaguar: cart(1.500, [['led', 2]], 3, { sway: 0.95 }), neoGeo: cart(1.500, [['led', 2.150]], 3.2, { sway: 0.95 }), colecoVision: cart(1.500, [], 2.4, { sway: 0.95 }),
  gamecube: disc(2.050, [['led', 2.500]], 3.7), saturn: disc(2.050, [['led', 2.350]], 3.7), dreamcast: disc(2.050, [['led', 2.250]], 3.8), ps1: disc(2.200, [['led', 2.500]], 3.7),
  segaCd: disc(2.400, [], 4), threeDO: disc(2.400, [], 3.8), ps2: disc(2.400, [['led', 2.500]], 3.9), xbox: disc(2.350, [['ring', 2.500]], 3.5), xbox360: disc(2.350, [], 3.8),
  wii: disc(0, [['halo', 1.700]], 4, { hums: 1.900 }), ps3: disc(0, [['led', 1.800]], 3.2), ps5: disc(0, [['glow', 1.700]], 3.7), xboxOne: disc(0, [['orb', 1.900]], 3.4), xboxSeries: disc(0, [['orb', 1.850]], 3.2, { hums: 1.800 }), ps4: disc(0, [], 3.2),
};

for (const [kind, how] of Object.entries(LIVELY)) {
  const d = DRAWINGS[kind], { draw, pose } = d, [game, place, from, to, colors = COLORS] = how.play ?? [], G = GAMES[game];
  // What it stands on, in the drawing's own measures.
  const [, ty = 0, size = 1] = (d.tf ?? '').match(/-?\d*\.?\d+/g)?.map(Number) ?? [], base = n((d.crop[1] + d.crop[3] - 6 - ty) / size);
  const picture = ([x, y, w, h]) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" overflow="hidden"><g data-p="game" opacity="0">${G.draw(colors)}</g></svg>`;
  d.d = how.d;
  d.draw = (u) => {
    let s = draw(u);
    if (G) s = place ? s + picture(place) : s.replace('</svg>', `</svg>${picture(s.match(/<svg x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/).slice(1))}`);
    return `<g data-p="body">${s}</g>`;
  };
  d.pose = (p, t) => {
    // The lights and what goes in are placed by the drawing's own pose, with a bit added here.
    const parts = Object.create(p), change = (name, attribute, f) => { const el = p[name]; if (el) parts[name] = { setAttribute: (a, v) => el.setAttribute(a, a === attribute ? f(v) : v) }; };
    if (how.sway) change('cart', 'transform', (v) => `${v} rotate(${n(5 * Math.sin(t * 7.5) * (1 - q(t, how.sway - 0.35, how.sway)))})`);
    for (const [name, a] of how.wakes ?? []) change(name, 'opacity', (v) => n(v * (1 - 0.6 * bump(t, a + 0.3, a + 0.8))));
    if (how.blinks) { const [name, a] = how.blinks; change(name, 'opacity', (v) => (t > a + 0.18 && t < a + 0.32) || (t > a + 0.5 && t < a + 0.64) ? 0 : v); }
    pose(parts, t);
    let x = 0, wide = 0, low = 0;
    for (const [a, hard, side] of how.lands ?? []) { const v = settle(t, a) * hard; if (side) wide += v; else low += v; }
    if (how.hums) x = Math.sin(t * 75) * 0.35 * bump(t, how.hums, how.hums + 0.85);
    p.body?.setAttribute('transform', `translate(${n(120 + x)} ${base}) scale(${n(1 + low * 0.016 - wide * 0.016)} ${n(1 - low * 0.032 + wide * 0.01)}) translate(-120 ${-base})`);
    if (how.snap) {
      const [dx, dy, lean] = how.snap;
      for (const [name, side, late] of [['left', -1, 0], ['right', 1, 0.2]]) {
        const off = q(t, 0.1 + late, 0.55 + late, out) - q(t, 0.85 + late, 1.120 + late, inn), about = side < 0 ? '35 75' : '205 75';
        move(p[name], side * dx * off, dy * off, lean ? ` rotate(${n(side * lean * off)} ${about})` : '');
      }
    }
    if (G) { show(p.game, q(t, from - 0.25, from)); G.pose(p, q(t, from, to, lin)); }
    how.also?.(p, t);
  };
}

/** The home screen of the Switch 2: the frame goes past two games, back to the first, and that one opens. */
LIVELY.switch2.also = (p, t) => {
  const on = q(t, 2.150, 2.270, out) + q(t, 2.380, 2.500, out) - 2 * q(t, 2.560, 2.700, out);
  move(p.ring, on * 33, 0);
  for (let i = 0; i < 4; i++) { const k = mix(0.7, 1, q(t, 1.650 + i * 0.06, 1.950 + i * 0.06, out)), x = 81.500 + i * 33; move(p[`tile${i}`], x * (1 - k), 71.500 * (1 - k), ` scale(${n(k)})`); }
};
/** The bubbles of the Vita come up one after another. */
LIVELY.vita.also = (p, t) => { for (let i = 0; i < 10; i++) { show(p[`b${i}`], q(t, 0.7 + i * 0.09, 0.95 + i * 0.09)); } };
/** A ball to and fro, once in each eye and a little apart, for depth. */
LIVELY.virtualBoy.also = (p, t) => {
  const k = q(t, 2, 4.300, lin), x = Math.sin(k * Math.PI * 3) * 9 * (1 - q(k, 0.85, 1)), y = -6.500 + Math.abs(Math.sin(k * Math.PI * 6)) * 9 * (1 - q(k, 0.85, 1));
  for (const i of [0, 1]) move(p[`ball${i}`], x + (i ? -0.8 : 0.8), y);
};

export { DRAWINGS };
