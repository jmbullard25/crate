// A little more life for the consoles: what goes in sways on its way down, the console gives a hair when it lands,
// lights wake up, and what has a screen plays a few seconds of the game that's in it. On top of the poses in consoles.js and traced.js.
import { DRAWINGS } from './thirdparty.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, k) => a + (b - a) * k;
const io = (v) => v * v * (3 - 2 * v), out = (v) => 1 - (1 - v) ** 3, inn = (v) => v * v * v, lin = (v) => v;
const q = (t, a, b, e = io) => e(clamp((t - a) / (b - a)));
const bump = (t, a, b) => Math.sin(Math.PI * q(t, a, b, lin));
const n = (v) => +v.toFixed(3);
const many = (count, f) => Array.from({ length: count }, (_, i) => f(i)).join('');
const move = (el, x, y, more = '') => el?.setAttribute('transform', `translate(${n(x)} ${n(y)})${more}`);
const show = (el, v) => el?.setAttribute('opacity', n(v));
/** Gives a little under what lands on it, and comes back, from second a. */
const give = (t, a) => bump(t, a, a + 0.22);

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
  /** Two creatures take turns until one is out. What yours looks like depends on the version. */
  battle: {
    draw: (c, title = '') => {
      const g = c === GREEN, paper = g ? '#9bbc0f' : '#eef6e2', ink = c.ink, dim = g ? '#8bac0f' : '#b9d79a';
      const [body, what] = /blue|crystal|sapphire|pearl|water/i.test(title) ? ['#4d9fd8', 'shell'] : /red|ruby|fire/i.test(title) ? ['#ef7a35', 'flame'] : /green|emerald|leaf/i.test(title) ? ['#4fb06a', 'leaf'] : ['#f6cf2f', 'ears'], mine = g ? '#306230' : body;
      const eyes = `<circle cx="1.500" cy="-5.300" r=".7" fill="${g ? '#9bbc0f' : '#1b1c20'}"/><circle cx="4" cy="-5.300" r=".7" fill="${g ? '#9bbc0f' : '#1b1c20'}"/>`;
      const extra = { ears: `${shape('M-2-7.500l-2.500-6 4.500 4.500zM2.500-8.500l2-6 1 6.500z', mine)}${shape('M-3.700-11.500l-.8-2 1.500 1.500zM3.900-12.700l.6-1.800.3 2z', ink)}${shape('M-4.500-1.500l-3-2 1.800-.6-3-3 4.200 1.600-1.200.8 2.400 1.600z', g ? ink : '#d9a81c')}`, shell: `<ellipse cx="-2.200" cy="-2.800" rx="4" ry="3.600" fill="${g ? ink : '#a8703a'}"/>`, flame: `${shape('M-4-1.500q-4 0-4-3.500', 'none', `stroke="${mine}" stroke-width="1.600"`)}${shape('M-8-4.500q-2-2 0-4.500 2 2.500 0 4.500z', g ? ink : '#f7c531')}`, leaf: shape('M-3-6q-5-1-5-5.500 5 0 6.500 4.500z', g ? ink : '#2f8a4a') }[what];
      const bar = (x, y, name) => `${box(x, y, 19, 5.200, paper, 0.8, `stroke="${ink}" stroke-width=".5"`)}${box(x + 1.500, y + 1.100, 9, 0.9, ink)}${box(x + 1.500, y + 3, 16, 1.200, dim)}<g transform="translate(${x + 1.500} ${y + 3})">${piece(name, box(0, 0, 16, 1.200, g ? '#0f380f' : '#3fae5a'))}</g>`;
      return `${box(0, 0, 60, 40, paper)}<ellipse cx="43" cy="17" rx="9" ry="2" fill="${dim}"/><ellipse cx="18" cy="29.500" rx="10" ry="2.200" fill="${dim}"/>
        ${piece('foe', `${shape('M-4-6.500l-1-3 3 1.500zM4-6.500l1-3-3 1.500z', g ? '#306230' : '#8a6bc0')}<ellipse cy="-4" rx="4.800" ry="4.300" fill="${g ? '#306230' : '#8a6bc0'}"/><circle cx="-1.800" cy="-4.800" r=".8" fill="#fff"/><circle cx="1.200" cy="-4.800" r=".8" fill="#fff"/>${shape('M-2-2.500h3.500l-1.700 1.200z', ink)}`)}
        ${piece('mine', `${extra}<ellipse cy="-3.500" rx="5" ry="4" fill="${mine}"/><circle cx="2" cy="-5.800" r="3.600" fill="${mine}"/>${eyes}${what === 'ears' && !g ? '<circle cx=".3" cy="-3.900" r=".8" fill="#e8482f"/>' : ''}`)}
        ${piece('spark', shape('M-1-6l4.500 0-2.500 4.500h3.500l-6 7.500 1.500-5.500h-3z', g ? '#0f380f' : { ears: '#f7b500', shell: '#4d9fd8', flame: '#ef5a25', leaf: '#4fb06a' }[what]))}
        ${bar(9, 7.500, 'foehp')}${bar(33, 23, 'minehp')}${box(7.500, 31.500, 45, 6.500, paper, 0.8, `stroke="${ink}" stroke-width=".6"`)}${box(9.500, 33.200, 22, 0.900, ink)}${box(9.500, 35.400, 15, 0.900, ink)}`;
    },
    pose(p, k) {
      const come = q(k, 0, 0.16, out), hit = [0.3, 0.76], out2 = q(k, 0.86, 0.98);
      const shake = (a) => Math.sin(k * 190) * 0.9 * bump(k, a, a + 0.1);
      move(p['g-foe'], mix(66, 43, come) + shake(hit[0] + 0.08) + shake(hit[1] + 0.06) - bump(k, 0.52, 0.62) * 4, 17 + bump(k, 0.52, 0.62) * 2 + out2 * 3); show(p['g-foe'], 1 - out2);
      move(p['g-mine'], mix(-8, 18, come) + (bump(k, hit[0] - 0.06, hit[0] + 0.06) + bump(k, hit[1] - 0.06, hit[1] + 0.06)) * 3 + shake(0.57), 29.500);
      move(p['g-spark'], 43, 12); show(p['g-spark'], bump(k, hit[0] + 0.02, hit[0] + 0.14) + bump(k, hit[1] + 0.02, hit[1] + 0.12));
      move(p['g-foehp'], 0, 0, ` scale(${n(1 - 0.55 * q(k, 0.4, 0.5) - 0.45 * q(k, 0.82, 0.9))} 1)`); move(p['g-minehp'], 0, 0, ` scale(${n(1 - 0.3 * q(k, 0.6, 0.7))} 1)`);
    },
  },
  /** A pill lands on its own color, that line is gone, and then another one. */
  pills: {
    draw: (c) => {
      const g = c === GREEN, f = g ? ['#0f380f', '#306230', '#8bac0f'] : ['#e8482f', '#2f86d8', '#f7c531'], X = (x) => 20 + x * 2.500, Y = (y) => 7 + y * 2.500;
      const germ = (x, y, i) => `<circle cx="${X(x) + 1.250}" cy="${Y(y) + 1.250}" r="1.200" fill="${f[i]}" stroke="${c.ink}" stroke-width=".25"/><circle cx="${X(x) + 0.850}" cy="${Y(y) + 1}" r=".3" fill="#fff"/><circle cx="${X(x) + 1.650}" cy="${Y(y) + 1}" r=".3" fill="#fff"/>`;
      const pill = (x, y, i, tall = 2) => `${box(X(x) + 0.150, Y(y) + 0.100, 2.200, 2.500 * tall - 0.200, f[i], 1.100, `stroke="${c.ink}" stroke-width=".25"`)}${box(X(x) + 0.600, Y(y) + 0.600, 0.500, 1.400, '#fff', 0.250, 'opacity=".55"')}`;
      return `${box(0, 0, 60, 40, g ? c.sky : '#2c3f7a')}${many(30, (i) => box((i % 6) * 10 + ((i / 6 | 0) % 2) * 5, (i / 6 | 0) * 8, 5, 8, g ? '#8bac0f' : '#354b8e'))}${shape('M26.500 2h7v3.500h5q3 0 3 3v23.500q0 2-2 2h-19q-2 0-2-2V8.500q0-3 3-3h5z', g ? '#9bbc0f' : '#10122a', `stroke="${g ? c.ink : '#a9d4f5'}" stroke-width="1"`)}
        ${germ(3, 9, 2)}${germ(6, 8, 0)}${germ(0, 7, 1)}${germ(7, 9, 2)}
        ${piece('a', `${germ(1, 9, 0)}${pill(1, 7, 0)}`)}${piece('b', `${germ(5, 9, 1)}${pill(5, 7, 1)}`)}${piece('one', pill(1, 5, 0))}${piece('two', pill(5, 5, 1))}`;
    },
    pose(p, k) {
      const fall = (a, b) => Math.round(mix(-5, 0, q(k, a, b, lin))) * 2.500, side = (a, x) => Math.round(mix(x, 0, q(k, a, a + 0.12, lin))) * 2.500;
      const gone = (a) => (k < a ? 1 : k < a + 0.12 ? ((k - a) / 0.03 | 0) % 2 : 0);
      move(p['g-one'], side(0.02, 2), fall(0.05, 0.32)); move(p['g-two'], side(0.5, -2), fall(0.53, 0.8)); show(p['g-two'], k < 0.48 ? 0 : gone(0.84));
      for (const name of ['one', 'a']) show(p[`g-${name}`], gone(0.36));
      show(p['g-b'], gone(0.84));
    },
  },
  /** The pitch, the swing, and it's over the wall. */
  baseball: {
    draw: (c) => {
      const g = c === GREEN, dirt = g ? '#8bac0f' : '#c98f55', grass = g ? '#306230' : '#4fae5c', white = g ? '#e0f0a0' : '#fff';
      const man = (color, k) => `<g transform="scale(${k})">${box(-1.700, -3.500, 1.300, 3.500, white)}${box(0.4, -3.500, 1.300, 3.500, white)}${box(-2, -7.500, 4, 4.300, color, 0.8)}<circle cy="-9" r="1.700" fill="${g ? '#0f380f' : '#e8b98a'}"/>${shape('M-1.800-9.300a1.800 1.800 0 0 1 3.600 0z', c.ink)}</g>`;
      return `${box(0, 0, 60, 40, c.sky)}${box(0, 9, 60, 5, g ? '#0f380f' : '#2f6a4a')}${many(20, (i) => box(i * 3 + 0.500, 10 + (i % 2), 1.400, 1.400, g ? '#8bac0f' : ['#e8482f', '#f7c531', '#8fd0f5'][i % 3], 0.700))}${box(0, 13.500, 60, 27, grass)}${shape('M30 16L62 40H-2z', dirt)}${shape('M30 21L46 34H14z', grass)}<ellipse cx="30" cy="23" rx="4.500" ry="1.300" fill="${dirt}"/>${shape('M28 36h4v1.500l-2 1.200-2-1.200z', white)}
        <g transform="translate(30 23)">${man(g ? '#0f380f' : '#2f86d8', 0.7)}</g><g transform="translate(20.500 37)">${man(g ? '#0f380f' : '#e8482f', 1.400)}<g transform="translate(2.500 -8)">${piece('bat', `${box(-0.600, -9, 1.200, 9, g ? '#0f380f' : '#8a4f28', 0.6)}`)}</g></g>
        ${piece('ball', `<circle r="1.300" fill="${white}" stroke="${c.ink}" stroke-width=".3"/>`)}${piece('sign', `${box(12, 4.500, 36, 8, c.ink, 1)}<text x="30" y="10.300" font-size="5" font-weight="800" text-anchor="middle" fill="${g ? '#9bbc0f' : '#f7c531'}" font-family="-apple-system,Helvetica,Arial,sans-serif">HOME RUN!</text>`)}`;
    },
    pose(p, k) {
      const throwing = q(k, 0.14, 0.34, inn), off = q(k, 0.34, 0.72, out);
      move(p['g-ball'], mix(30, 45, off), k < 0.34 ? mix(18, 30, throwing) : mix(30, 5, off) - bump(k, 0.34, 0.72) * 3, ` scale(${n(k < 0.34 ? mix(0.4, 1, throwing) : mix(1, 0.35, off))})`);
      show(p['g-ball'], q(k, 0.1, 0.14) * (1 - q(k, 0.68, 0.72)));
      move(p['g-bat'], 0, 0, ` rotate(${n(mix(-35, 115, q(k, 0.28, 0.4, out)))})`);
      show(p['g-sign'], k < 0.72 ? 0 : k > 0.92 ? 1 : ((k - 0.72) / 0.05 | 0) % 2 ? 0 : 1);
    },
  },
  /** Over the road and the river, one hop at a time. */
  frog: {
    draw: (c) => {
      const g = c === GREEN, bank = g ? '#8bac0f' : '#4fae5c', car = (color, way) => `${box(-4, -2, 8, 4, color, 1)}${box(way > 0 ? 0 : -2.500, -1.400, 2.500, 2.800, g ? '#9bbc0f' : '#cfe8f5', 0.4)}`, log = `${box(-9, -1.900, 18, 3.800, g ? '#9bbc0f' : '#9a6436', 1.900)}${box(-6.500, -0.700, 9, 0.700, g ? '#8bac0f' : '#7a4c26', 0.300)}`;
      return `${box(0, 0, 60, 40, g ? '#306230' : '#2f6fb8')}${box(0, 0, 60, 8.500, bank)}${box(0, 18.500, 60, 4, bank)}${box(0, 22.500, 60, 12, g ? '#9bbc0f' : '#3a3c44')}${many(8, (i) => box(i * 8 + 1, 28.200, 4, 0.600, g ? '#306230' : '#f4f4f6'))}${box(0, 34.500, 60, 6, bank)}
        ${[0, 1, 2].map((i) => piece(`log${i}`, log) + piece(`tree${i}`, log) + piece(`car${i}`, car(g ? '#0f380f' : ['#e8482f', '#f7c531', '#b07ae0'][i], -1)) + piece(`van${i}`, car(g ? '#306230' : ['#8fd0f5', '#f4f4f6', '#f26b45'][i], 1))).join('')}
        ${piece('frog', `<g fill="${g ? '#0f380f' : '#7ddb4a'}">${box(-2.600, -1.800, 1.300, 3.600, g ? '#0f380f' : '#4fa82c', 0.600)}${box(1.300, -1.800, 1.300, 3.600, g ? '#0f380f' : '#4fa82c', 0.600)}<ellipse rx="1.900" ry="2.200"/><circle cx="-1" cy="-1.800" r=".85"/><circle cx="1" cy="-1.800" r=".85"/></g><circle cx="-1" cy="-2" r=".35" fill="${g ? '#9bbc0f' : '#1b1c20'}"/><circle cx="1" cy="-2" r=".35" fill="${g ? '#9bbc0f' : '#1b1c20'}"/>`)}`;
    },
    pose(p, k) {
      const rows = [36.800, 31.500, 25.500, 20.500, 16, 11, 6.500], y = rows.reduce((v, r, i) => (i ? mix(v, r, q(k, 0.1 + (i - 1) * 0.15, 0.14 + (i - 1) * 0.15)) : r), 0);
      for (const i of [0, 1, 2]) {
        const far = (i - 1) * 34;
        move(p[`g-car${i}`], 30 - (k - 0.33) * 120 + far * 1.500, 31.500); move(p[`g-van${i}`], 30 + (k - 0.48) * 130 + far * 1.500, 25.500);
        move(p[`g-log${i}`], 34 + (k - 0.62) * 60 + far, 16); move(p[`g-tree${i}`], 34 - (k - 0.77) * 60 + far, 11);
      }
      const x = 30 + 60 * (Math.min(0.7, Math.max(0.55, k)) - 0.55) - 60 * (Math.min(0.85, Math.max(0.7, k)) - 0.7);
      move(p['g-frog'], x, y);
    },
  },
  /** Any other game: its cover as a title screen, or its name if it has none. */
  title: {
    draw: (c, title = '', src = '') => {
      const g = c === GREEN, font = 'font-weight="800" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif"', safe = (s) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
      const lines = [[]];
      for (const word of title.split(/\s+/)) { if (lines.at(-1).join(' ').length + word.length > 13 && lines.at(-1).length) lines.push([]); lines.at(-1).push(word); }
      const shown = lines.slice(0, 3).map((l) => l.join(' ')), size = Math.min(7, 62 / Math.max(...shown.map((l) => l.length), 1));
      return `${box(0, 0, 60, 40, g ? '#9bbc0f' : '#10122a')}${piece('name', src ? `<image x="14" y="3.500" width="32" height="27" preserveAspectRatio="xMidYMid meet" href="${safe(src)}"${g ? ' style="filter:grayscale(1) contrast(1.2)"' : ''}/>${g ? box(14, 3.500, 32, 27, '#9bbc0f', 0, 'style="mix-blend-mode:multiply"') : ''}` : shown.map((l, i) => `<text x="30" y="${n(18 + (i - (shown.length - 1) / 2) * size * 1.150 + size * 0.350)}" font-size="${n(size)}" fill="${g ? '#0f380f' : '#f7c531'}" ${font}>${safe(l)}</text>`).join(''))}
        ${piece('start', `<text x="30" y="35.500" font-size="3.200" letter-spacing=".3" fill="${g ? '#0f380f' : '#f4f4f6'}" ${font}>PRESS START</text>`)}`;
    },
    pose(p, k) {
      move(p['g-name'], 0, mix(-6, 0, q(k, 0, 0.22, out))); show(p['g-name'], q(k, 0, 0.15));
      show(p['g-start'], k < 0.3 ? 0 : k > 0.95 ? 1 : ((k - 0.3) / 0.11 | 0) % 2 ? 0 : 1);
    },
  },
};

/** What the screen shows for the game that's in it. */
const SHOWS = [
  [/pok[eé]mon(?!.*(card|pinball|puzzle|snap|stadium|dungeon))/i, 'battle'], [/dr\.? ?mario/i, 'pills'], [/tetris|columns|puyo/i, 'blocks'], [/baseball/i, 'baseball'], [/frogger/i, 'frog'],
  [/\bkart|racing|racer|f-?zero|hot wheels|gran turismo|need for speed|ridge racer|pole position|out ?run/i, 'race'],
  [/super mario|mario (bros|land)|sonic|kirby(?!.*(pinball|star stacker))|wario land|donkey kong (land|country)/i, 'hop'],
  [/galaga|galaxian|gradius|nemesis|r-?type|space invaders|solar striker|asteroids/i, 'ship'],
];
const heroOf = (title) => (/sonic/i.test(title) ? '#2f6fe0' : /kirby/i.test(title) ? '#f29ac0' : /wario/i.test(title) ? '#e8c02f' : COLORS.hero);

// ---------- Which console does what ----------
/**
 * play: [game, where its screen is, from second, to second, its colors]; a screen that isn't level with the drawing has `inside` instead of a place.
 * lands: when something lands in it, and how hard. sway: what goes in rocks a touch until then. hums: from when a disc spins up.
 * swap: a click takes the cartridge out and puts the next one in. It's how late the cartridge is in and the power still off.
 * wakes: [a light, from second]: it comes up, dips and stays. d: how long it all takes now.
 */
const cart = (lands, wakes, d, more) => ({ lands: [[lands, 1]], sway: lands - 0.2, wakes, d, ...more });
const disc = (lands, wakes, d, more) => ({ lands: lands ? [[lands, 0.7]] : [], hums: lands ? lands + 0.05 : 1.750, wakes, d, ...more });
const LIVELY = {
  switch2: { d: 5.8, lands: [[1.120, 0.6], [1.320, 0.6]], snap: [11, 0, 0], play: ['race', [61, 40, 118, 69], 2.950, 5.500], ring: [2.150, 2.750] },
  switch: { d: 5.2, lands: [[1.120, 0.8], [1.320, 0.8]], snap: [0, -22], play: ['hop', [60, 44, 120, 65], 2.300, 5] },
  wiiu: { d: 4.4, play: ['ship', [52.500, 74.200, 91, 52.300], 1.700, 4.200] },
  gbc: { d: 5, swap: 1.400, lands: [[1.080, 0.8]], sway: 0.75, play: ['hop', [98.300, 22.300, 43.500, 38.600], 2.500, 4.800] },
  gameBoy: { d: 5.2, swap: 1.200, lands: [[1.080, 0.8]], sway: 0.75, play: ['blocks', [97, 31, 45, 38], 2.650, 5, GREEN] },
  gameBoyAdvance: { d: 4.9, swap: 1.350, lands: [[1.130, 0.8]], sway: 0.8, play: ['ship', [74, 47, 92, 61], 2.250, 4.700] },
  ds: { d: 4.9, lands: [[0.45, 0.6]], play: ['blocks', null, 2.250, 4.700] },
  ds3: { d: 5.3, lands: [[0.45, 0.6]], play: ['hop', null, 2.600, 5.100] },
  lynx: { d: 4.2, play: ['ship', [77, 43, 86, 52], 1.500, 4] },
  gameGear: { d: 5.2, swap: 1.250, lands: [[1.040, 0.8]], sway: 0.75, play: ['race', [80, 45, 80, 54], 2.600, 5] },
  psp: { d: 4.9, lands: [[1.180, 0.6]], play: ['race', [69.900, 39.200, 99.900, 56.700], 2.350, 4.700] },
  vita: { d: 2.6 },
  analoguePocket: { d: 5, swap: 1.250, lands: [[1.080, 0.8]], sway: 0.75, play: ['hop', [90, 16, 60, 54], 2.500, 4.800] },
  chromatic: { d: 5, swap: 1.250, lands: [[1.080, 0.8]], sway: 0.75, play: ['blocks', [94.500, 22, 51, 46], 2.500, 4.900] },
  supaboy: { d: 5, swap: 1.250, lands: [[1.080, 0.8]], sway: 0.75, play: ['hop', [84, 51, 72, 50], 2.500, 4.800] },
  evercade: { d: 5, swap: 1.250, lands: [[1.080, 0.7]], sway: 0.75, play: ['ship', [73, 48, 100, 61], 2.500, 4.900] },
  miyooMini: { d: 4.2, play: ['blocks', [79, 14, 82, 62], 1.700, 4] },
  rg35xx: { d: 4.2, play: ['hop', [79, 14, 82, 62], 1.700, 4] },
  retroidPocket: { d: 4.2, play: ['race', [56, 46, 128, 74], 1.700, 4] },
  steamDeck: { d: 4.4, play: ['ship', [67, 45, 106, 68], 1.800, 4.200] },
  virtualBoy: { d: 4.6, lands: [[1.080, 0.7]], sway: 0.75 },
  nes: { d: 4.4, lands: [[2.060, 0.7], [2.800, 1]], blinks: ['led', 3.080] },
  n64: cart(1.480, [['led', 2.050]], 3.1, { sway: 0.85 }), famicom: cart(1.830, [], 2.6, { sway: 1.300 }),
  snes: cart(1.500, [['led', 2.100]], 3.2, { sway: 0.95 }), superFamicom: cart(1.500, [['led', 2.100]], 3.2, { sway: 0.95 }),
  genesis: cart(1.500, [['led', 2.000]], 3.1, { sway: 0.95 }), sega32x: cart(1.260, [['led', 2.000]], 3.1, { sway: 0.95 }), masterSystem: cart(1.500, [['led', 2.050]], 3.1, { sway: 0.95 }),
  atari2600: cart(1.500, [], 3, { sway: 0.95 }), atari5200: cart(1.500, [['led', 2]], 3.1, { sway: 0.95 }), atari7800: cart(1.500, [['led', 2]], 3.1, { sway: 0.95 }),
  jaguar: cart(1.500, [['led', 2]], 3, { sway: 0.95 }), neoGeo: cart(1.500, [['led', 2.150]], 3.2, { sway: 0.95 }), colecoVision: cart(1.500, [], 2.4, { sway: 0.95 }),
  ...Object.fromEntries(['superNt', 'megaSg', 'ntMini', 'analogue3D', 'm64', 'retron5', 'retron3', 'retron1', 'retron77'].map((kind) => [kind, cart(1.250, [['led', 1.900]], 3.1, { sway: 0.95 })])),
  evercadeVs: cart(1.500, [['led', 2.200]], 3.4, { sway: 1.150 }), analogueDuo: { d: 3, lands: [], wakes: [['led', 1.900]] }, polymega: disc(0, [['led', 1.700]], 3.4, { hums: 1.600 }),
  gamecube: disc(2.050, [['led', 2.500]], 3.7), saturn: disc(2.050, [['led', 2.350]], 3.7), dreamcast: disc(2.050, [['led', 2.250]], 3.8), ps1: disc(2.200, [['led', 2.500]], 3.7),
  segaCd: disc(2.400, [], 4), threeDO: disc(2.400, [], 3.8), ps2: disc(2.400, [['led', 2.500]], 3.9), xbox: disc(2.350, [['ring', 2.500]], 3.5), xbox360: disc(2.350, [], 3.8),
  wii: disc(0, [['halo', 1.700]], 4, { hums: 1.900 }), ps3: disc(0, [['led', 1.800]], 3.2), ps5: disc(0, [['glow', 1.700]], 3.7), xboxOne: disc(0, [['orb', 1.900]], 3.4), xboxSeries: disc(0, [['orb', 1.850]], 3.2, { hums: 1.800 }), ps4: disc(0, [], 3.2),
};

const NOW = Symbol('what is on the screen');
for (const [kind, how] of Object.entries(LIVELY)) {
  const d = DRAWINGS[kind], { draw, pose } = d, [game, place, from, to, colors = COLORS] = how.play ?? [], G = GAMES[game];
  const picture = ([x, y, w, h]) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" overflow="hidden"><g data-p="game" opacity="0">${G.draw(colors)}</g></svg>`;
  d.d = how.d;
  if (how.swap) {
    d.swap = how.swap;
    /** After its show it plays on, round after round, each with a moment at the end. False once it's done. */
    d.playOn = (p, seconds) => {
      const round = to - from + 0.8;
      if (seconds >= round * 6) return false;
      (p[NOW]?.G ?? G).pose(p, clamp((seconds % round) / (to - from)));
      return true;
    };
  }
  d.draw = (u) => {
    let s = draw(u);
    if (G) s = place ? s + picture(place) : s.replace('</svg>', `</svg>${picture(s.match(/<svg x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/).slice(1))}`);
    return `<g data-p="body">${s}</g>`;
  };
  /** Puts a game on the screen of a drawing with these parts: the one whose cartridge goes in. `src` is its cover. True if that changed something. */
  if (G) d.show = (p, title, src = '') => {
    const name = title ? SHOWS.find(([words]) => words.test(title))?.[1] ?? 'title' : game, key = `${name} ${title} ${name === 'title' ? src : ''}`;
    if (p[NOW]?.key === key) return false;
    for (const part of Object.keys(p)) if (part.startsWith('g-')) delete p[part];
    p[NOW] = { key, G: GAMES[name] };
    p.game.innerHTML = GAMES[name].draw(name === 'hop' && colors !== GREEN ? { ...colors, hero: heroOf(title ?? '') } : colors, title, src);
    for (const part of p.game.querySelectorAll('[data-p]')) p[part.dataset.p] = part;
    return true;
  };
  d.pose = (p, t) => {
    // The lights and what goes in are placed by the drawing's own pose, with a bit added here.
    const parts = Object.create(p), change = (name, attribute, f) => { const el = p[name]; if (el) parts[name] = { setAttribute: (a, v) => el.setAttribute(a, a === attribute ? f(v) : v) }; };
    if (how.sway) change('cart', 'transform', (v) => `${v} rotate(${n(1.500 * Math.sin(t * 7.5) * (1 - q(t, how.sway - 0.35, how.sway)))})`);
    for (const [name, a] of how.wakes ?? []) change(name, 'opacity', (v) => n(v * (1 - 0.6 * bump(t, a + 0.3, a + 0.8))));
    if (how.blinks) { const [name, a] = how.blinks; change(name, 'opacity', (v) => (t > a + 0.18 && t < a + 0.32) || (t > a + 0.5 && t < a + 0.64) ? 0 : v); }
    pose(parts, t);
    const down = (how.lands ?? []).reduce((v, [a, hard]) => v + give(t, a) * hard * 0.5, 0), hum = how.hums ? Math.sin(t * 75) * 0.2 * bump(t, how.hums, how.hums + 0.7) : 0;
    move(p.body, hum, down);
    if (how.snap) {
      const [dx, dy] = how.snap;
      for (const [name, side, late] of [['left', -1, 0], ['right', 1, 0.2]]) {
        const off = q(t, 0.1 + late, 0.55 + late, out) - q(t, 0.85 + late, 1.120 + late, inn);
        move(p[name], side * dx * off, dy * off);
      }
    }
    if (G) { show(p.game, q(t, from - 0.25, from)); (p[NOW]?.G ?? G).pose(p, q(t, from, to, lin)); }
    how.also?.(p, t);
  };
}

/** The home screen of the Switch 2: the frame goes past two games, back to the first, and that one opens. */
LIVELY.switch2.also = (p, t) => {
  const on = q(t, 2.150, 2.270, out) + q(t, 2.380, 2.500, out) - 2 * q(t, 2.560, 2.700, out);
  move(p.ring, on * 33, 0);
  for (let i = 0; i < 4; i++) { const k = mix(0.9, 1, q(t, 1.650 + i * 0.06, 1.950 + i * 0.06, out)), x = 81.500 + i * 33; move(p[`tile${i}`], x * (1 - k), 71.500 * (1 - k), ` scale(${n(k)})`); }
};
/** The bubbles of the Vita come up one after another. */
LIVELY.vita.also = (p, t) => { for (let i = 0; i < 10; i++) { show(p[`b${i}`], q(t, 0.7 + i * 0.09, 0.95 + i * 0.09)); } };
/** A ball to and fro, once in each eye and a little apart, for depth. */
LIVELY.virtualBoy.also = (p, t) => {
  const k = q(t, 2, 4.300, lin), x = Math.sin(k * Math.PI * 3) * 9 * (1 - q(k, 0.85, 1)), y = -6.500 + Math.abs(Math.sin(k * Math.PI * 6)) * 9 * (1 - q(k, 0.85, 1));
  for (const i of [0, 1]) move(p[`ball${i}`], x + (i ? -0.8 : 0.8), y);
};

export { DRAWINGS };
