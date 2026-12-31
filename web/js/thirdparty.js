// Consoles that play old games and aren't by the ones who made those: Analogue, ModRetro, Hyperkin and others. Same rules as in consoles.js.
import { DRAWINGS } from './traced.js';
import { many, out, inn, q, bump, mix, F, at, op, glow, txt, rect, dot, path, line, part, flatDisc, deck } from './consoles.js';

const N = DRAWINGS;
const shadow = (x, y, rx, ry = 5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity=".16"/>`;
const cross = (x, y, s, c, o = '') => path(`M${x - s * 0.34} ${y - s}h${s * 0.68}v${s * 0.66}h${s * 0.66}v${s * 0.68}h${-s * 0.66}v${s * 0.66}h${-s * 0.68}v${-s * 0.66}h${-s * 0.66}v${-s * 0.68}h${s * 0.66}z`, c, `stroke="${c}" stroke-width="1" stroke-linejoin="round" ${o}`);
const inside = (u, d, s) => `<clipPath id="${u}"><path d="${d}"/></clipPath><g clip-path="url(#${u})">${s}</g>`;
/** Rounded at each corner by as much as given: top left, top right, bottom right, bottom left. */
const slab = (x, y, w, h, [a, b, c, d]) => `M${x + a} ${y}h${w - a - b}q${b} 0 ${b} ${b}v${h - b - c}q0 ${c}-${c} ${c}h${-(w - c - d)}q-${d} 0-${d}-${d}v${-(h - d - a)}q0-${a} ${a}-${a}z`;
/** A colored shell that light can pass through, over what's inside. */
const shell = (d, guts = '#cfd3d8') => path(d, guts) + path(d, 'var(--c1)', 'style="opacity:var(--see)"');
/** The sign of Analogue: a ball and a leaning bar. */
const sign = (x, y, s, c, o = '') => `<g transform="translate(${x} ${y}) scale(${s})" ${o}>${dot(-4.600, 3.600, 2.900, c)}${line('M-1-3.500L4.300 3.600', c, 5.800, 'stroke-linecap="round"')}</g>`;
const badge = (x, y, r) => `<g data-p="badge" opacity=".35">${dot(x, y, r, '#5fb4ff', 'opacity=".25"')}${dot(x, y, r * 0.78, 'none', 'stroke="#d8ecff" stroke-width=".9"')}${line(`M${x - r * 0.3} ${y - r * 0.4}v${r * 0.8}M${x + r * 0.3} ${y - r * 0.4}v${r * 0.8}M${x - r * 0.3} ${y}h${r * 0.6}`, '#d8ecff', 0.900)}</g>`;
const pills = (l, y, c, turn = -25) => l.map((x) => rect(-4.500, -1.500, 9, 3, c, 1.500, `transform="translate(${x} ${y}) rotate(${turn})"`)).join('');
/** Four round buttons around a point: top, right, bottom, left. */
const four = (x, y, gap, r, colors, letters = '', ink = '#fff') => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b], i) => dot(x + a * gap, y + b * gap + 0.5, r + 0.500, '#000', 'opacity=".3"') + dot(x + a * gap, y + b * gap, r, colors[i % colors.length]) + (letters ? txt(x + a * gap, y + b * gap + r * 0.360, r, ink, letters[i], 'opacity=".75"') : '')).join('');
const stick = (x, y, r, c = '#26272b', ring = '#0c0d0f') => dot(x, y, r, ring) + dot(x, y, r * 0.780, c) + dot(x, y, r * 0.560, '#000', 'opacity=".22"');
/** A screen that lights up with a name on it, before the game starts. */
const display = (u, x, y, w, h, on, name) => `${rect(x - 0.500, y - 0.500, w + 1, h + 1, '#050506')}<clipPath id="${u}s"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${u}s)">${part('white', rect(x, y, w, h, on), 'opacity="0"')}${part('logo', name, 'opacity="0"')}</g>`;

// ---------- What goes in, its bottom in the middle at 0,0 ----------
const label = (y, size, c, more = '') => `<text data-game y="${y}" font-size="${size}" font-weight="800" text-anchor="middle" fill="${c}" ${F} ${more}></text>`;
const CARTS = {
  gb: `${rect(-25, 0, 50, 52, '#a5a4a6', 2)}${rect(-21, 3, 42, 5, '#929194', 2.500)}${rect(-19, 11, 38, 30, '#2f63c9', 2)}${label(24, 5, '#fff')}`,
  snes: `${path('M-31-50h62v5h15a3 3 0 0 1 3 3V0h-98v-42a3 3 0 0 1 3-3h15z', '#b4b2b9')}${path('M-49-36h13V-4h-13zM36-36h13V-4H36z', '#a09ea6')}${many(5, (i) => line(`M-47 ${-32 + i * 6}h9M38 ${-32 + i * 6}h9`, '#86848d', 2))}${rect(-31, -46, 62, 34, '#6a4fb8', 3)}${rect(-29, -44, 58, 30, '#2a63c9', 2)}${label(-27, 5.700, '#ffd84a')}`,
  nes: `${path('M-35-56h70q2 0 2 2V0h-74v-54q0-2 2-2z', '#a9a9a9')}${rect(-35, -56, 70, 1.500, '#c8c8c8', 0.700)}${many(8, (i) => rect(-33, -50 + i * 5, 7, 2, '#8d8d8d'))}${rect(-23, -51, 56, 40, '#1f2f6b', 1)}${label(-29, 6, '#fff', 'data-label="-23 -51 56 40" x="5"')}`,
  n64: `${path('M-38-54Q0-61 38-54q6 1.500 6 8V0h-88v-46q0-6.500 6-8z', '#8b8d91')}${path('M-38-54Q0-61 38-54q3 .8 4.500 3-42-7-85 0 1.500-2.200 4.500-3z', '#a9abaf')}${rect(-30, -50, 60, 37, '#6d6f74', 4)}${rect(-28, -48, 56, 33, '#b5392b', 2.500)}${label(-29, 6.200, '#fff')}`,
  genesis: `${path('M-34-44q34-9 68 0V-6h-3V0h-62v-6h-3z', '#17181b')}${path('M-34-44q34-9 68 0v1.500q-34-9-68 0z', '#fff', 'opacity=".25"')}${rect(-28, -38, 56, 27, '#2f63c9', 1)}${rect(-28, -38, 8, 27, '#c2242c')}${label(-22, 5.600, '#fff', 'data-label="-20 -38 48 27" x="4"')}`,
  atari: `${path('M-31-46h62V0h-62z', '#232221')}${path('M-31-46h62v2h-62z', '#57534f')}${rect(-28, -40, 56, 34, '#e8622a', 1)}${label(-21, 6.200, '#fff')}`,
  evercade: `${path('M-23-34h46q3 0 3 3V0h-52v-31q0-3 3-3z', '#e9eaec')}${rect(-23, -34, 46, 1.200, '#fff', 0.600)}${rect(-20, -29, 40, 22, '#c8242e', 1.500)}${label(-16, 5, '#fff')}`,
  hucard: `${path('M-20-24h40l3 26q0 2-2 2h-42q-2 0-2-2z', '#f0f1f3')}${path('M-18.500-14h37l1.700 13h-40.400z', '#e8762a')}${label(-6, 4.800, '#fff', 'data-label="-19 -14 38 13"')}`,
};

// ---------- The two ways most of them work ----------
/** A game comes into view over x, waits, and drops into a slot whose edge is at `slot`; then the light comes on. */
const plug = (p, t, x, slot, sink = 12) => {
  at(p.cart, `translate(${x} ${mix(mix(slot - 78, slot - 26, q(t, 0.05, 0.5, out)), slot + sink, q(t, 0.95, 1.250, inn))})`);
  op(p.cart, q(t, 0.05, 0.15)); op(p.led, q(t, 1.900, 2.050));
  at(p.power, `translate(0 ${bump(t, 1.600, 1.850) * 1.200})`);
  op(p.badge, 0.350 + 0.650 * q(t, 1.900, 2.200));
};
const slotted = (u, slot, kind) => inside(`${u}c`, `M0-120h240V${slot}H0z`, part('cart', CARTS[kind]));
const home = (kind, slot, x, body, more) => ({ d: 2.900, crop: [16, 34, 208, 100], tf: 'translate(14.4 20) scale(.88)', ...more, draw: (u) => `${shadow(120, more.foot ?? 121, more.wide ?? 100)}${body(u)}${slotted(u, slot, kind)}`, pose: (p, t) => plug(p, t, x, slot, more.sink) });
/** One you hold: a game goes in behind its top edge from `hi` to `rest`, and the screen comes on. */
const held = (p, t, x, hi, rest, a = 1.250) => {
  at(p.cart, `translate(${x} ${mix(mix(hi - 26, hi, q(t, 0.1, 0.65, out)), rest, q(t, 0.750, 1.100, inn))})`); op(p.cart, q(t, 0.05, 0.2));
  wake(p, t, a);
};
const wake = (p, t, a) => { op(p.led, q(t, a, a + 0.100)); op(p.white, q(t, a + 0.05, a + 0.200)); op(p.logo, q(t, a + 0.200, a + 0.500)); };
const UPRIGHT = { tf: 'translate(16.8 20) scale(.86)', d: 2.400 };

// ---------- Analogue ----------
{
  const b = slab(81, 8, 78, 132, [4, 4, 5, 5]);
  N.analoguePocket = { ...UPRIGHT, crop: [70, 16, 100, 132],
    colors: [['Black', '#26272a', '#141517', 1, '#1d1e21'], ['White', '#eceded', '#d4d5d7', 1, '#f8f8f8'], ['Glow', '#d5e6bd', '#b7cb9b', 1, '#e6f2d2'], ['Indigo', '#4b4694', '#35316f', 1, '#d8d8de'], ['Red', '#c1313a', '#8f2029', 1, '#26272a'], ['Green', '#1f8a5c', '#146342', 1, '#26272a'], ['Blue', '#2f62b8', '#204688', 1, '#26272a'], ['Yellow', '#e9b92e', '#b98d17', 1, '#26272a'], ['Pink', '#eda0b8', '#cb7893', 1, '#f8f8f8'], ['Orange', '#e67a35', '#b4571c', 1, '#26272a'], ['Silver', '#b7b9bd', '#8f9196', 1, '#26272a'],
      ['Transparent Clear', '#e6ebf0', '#b9c2ca', 0.500, '#f8f8f8'], ['Transparent Smoke', '#3c3f45', '#26282c', 0.780, '#1d1e21'], ['Transparent Purple', '#6a4fb0', '#48347e', 0.720, '#5b429c']],
    draw: (u) => `${shadow(120, 144, 42, 4)}${part('cart', CARTS.gb)}${rect(79.700, 30, 2, 11, '#3fae6a', 1)}${rect(79.900, 45, 1.600, 8, 'var(--c2)', 0.800)}
      ${inside(`${u}b`, b, `${rect(81, 8, 78, 132, '#cfd3d8')}${rect(88, 88, 62, 34, '#3c7a62', 2)}${many(10, (i) => rect(92 + (i % 5) * 11, 92 + (i / 5 | 0) * 14, 7, 6, '#22433a', 0.600))}`)}${path(b, 'var(--c1)', 'style="opacity:var(--see)"')}
      ${path(slab(81, 8, 78, 70, [4, 4, 0, 0]), '#17181a')}${path(slab(81, 8, 78, 132, [4, 4, 5, 5]), 'none', 'stroke="var(--c2)" stroke-width="1"')}${path('M85 8.600h70q3 0 3.500 3-1-1.800-3.500-1.800H85q-2.500 0-3.500 1.800.5-3 3.500-3z', '#fff', 'opacity=".22"')}${path('M81.500 78h77v1h-77z', '#000', 'opacity=".3"')}
      ${display(u, 90, 16, 60, 54, '#0c0c0e', sign(120, 43, 1.250, '#f4f4f6'))}<text x="85" y="75.500" font-size="3.600" font-weight="700" fill="#8d9097" ${F}>Analogue <tspan font-size="2.500">Pocket</tspan></text>
      ${cross(98.500, 98.800, 9.200, '#000', 'opacity=".3"')}${cross(98.500, 98, 9, 'var(--k1)')}${dot(98.500, 98, 2.200, '#000', 'opacity=".12"')}${four(141, 98, 7.700, 4.300, ['var(--k1)'])}${[111, 120, 129].map((x) => dot(x, 127.400, 2.600, '#000', 'opacity=".3"') + dot(x, 127, 2.300, 'var(--k1)')).join('')}${many(8, (i) => rect(86 + i * 2, 131 + (i % 3), 0.900, 5 - (i % 3), '#000', 0.400, 'opacity=".35"'))}`,
    pose: (p, t) => held(p, t, 120, -34, -2) };
}
{
  const D = deck(84, 98, 46, 98);
  N.superNt = home('snes', 57, 120, (u) => `${path('M34 44h172q6 0 8 6l5 46v16q0 9-9 9H30q-9 0-9-9V96l5-46q2-6 8-6z', '#cfd3d8')}${path('M34 44h172q6 0 8 6l5 46v16q0 9-9 9H30q-9 0-9-9V96l5-46q2-6 8-6z', 'var(--c1)', 'style="opacity:var(--see)"')}${path('M21 97q99 5 198 0v15q0 9-9 9H30q-9 0-9-9z', '#000', 'opacity=".13"')}${path('M34 44h172q5 0 7.500 4-2.500-2.200-7.500-2.200H34q-5 0-7.500 2.200 2.500-4 7.500-4z', '#fff', 'opacity=".5"')}
    ${D.q(-0.850, 0.090, 0.850, 0.850, 'var(--k1)', 5)}${D.q(-0.700, 0.150, 0.700, 0.310, '#17181b', 2)}${D.q(-0.700, 0.220, 0.700, 0.240, '#3a3c42')}
    ${part('power', D.q(-0.640, 0.480, -0.340, 0.760, 'var(--k2)', 2))}${D.q(0.340, 0.480, 0.640, 0.760, 'var(--k2)', 2)}${sign(120, D.Y(0.620), 0.900, '#000', 'opacity=".4"')}
    ${[62, 178].map((x) => rect(x - 17, 104, 34, 9, '#1b1c1f', 4) + many(7, (i) => dot(x - 10.500 + i * 3.500, 108.500, 1, '#8d9097'))).join('')}${rect(117, 107, 6, 2, '#000', 1, 'opacity=".4"')}${glow('led', 120, 108, 1.200, '#fff')}`,
  { colors: [['Classic', '#cfced4', '#b7b5bd', 1, '#b3b1ba', '#6a4fb8'], ['SF', '#cdced0', '#b5b6b9', 1, '#8b8d92', '#33353a'], ['Black', '#26272b', '#17181b', 1, '#1d1e21', '#33353a'], ['Transparent', '#dfe5ea', '#c2cad1', 0.450, '#b9c4cc', '#e6ebef']] });
}
{
  const D = deck(80, 94, 46, 100);
  N.megaSg = home('genesis', 64, 120, () => `${D.q(-1, 0, 1, 1, 'var(--c1)', 5)}${path('M24 100h192l-2 17q-.5 4-4.500 4h-179q-4 0-4.500-4z', 'var(--c2)')}${path('M24 99.500h192v1.200H24z', '#fff', 'opacity=".14"')}
    ${D.e(0, 0.500, 0.760, 0.470, '#000', 'opacity=".28"')}${D.e(0, 0.480, 0.750, 0.460, 'var(--c1)')}${D.e(0, 0.480, 0.750, 0.460, 'none', 'stroke="#fff" stroke-opacity=".16" stroke-width=".9"')}${D.e(0, 0.470, 0.670, 0.400, '#000', 'opacity=".12"')}
    ${D.q(-0.560, 0.260, 0.560, 0.450, '#0a0b0c', 2)}${D.q(-0.560, 0.340, 0.560, 0.360, '#33353a')}
    <g transform="translate(120 ${D.Y(0.840)})">${path('M-27-1.500q12 3.200 26 3.500v4.500q-15-.4-27-3.700z', 'var(--k1)')}${path('M27-1.500Q15 1.700 1 2v4.500q15-.4 27-3.700z', 'var(--k2)')}</g>
    ${[60, 180].map((x) => path(`M${x - 14} 105h28l-3 10h-22z`, '#0a0b0c') + many(5, (i) => dot(x - 8 + i * 4, 108.300, 0.900, '#8d9097')) + many(4, (i) => dot(x - 6 + i * 4, 111.700, 0.900, '#8d9097'))).join('')}${sign(D.X(0.880, 0.850), D.Y(0.880), 0.500, '#fff', 'opacity=".3"')}${glow('led', 120, 110, 1.300, '#ff3a30')}`,
  { colors: [['Black', '#26272b', '#17181b', 1, '#e0457a', '#5f8be0'], ['White', '#e9eaec', '#cdced2', 1, '#5f8be0', '#5f8be0'], ['Blue', '#22348f', '#17256b', 1, '#fff', '#9fb4f0']] });
}
{
  const D = deck(84, 98, 44, 96);
  N.ntMini = home('nes', 73, 120, () => `${path('M37 44q83 10 166 0l15 52v20q0 4-4 4H26q-4 0-4-4V96z', 'var(--c1)')}${path('M22 96q98 12 196 0v20q0 4-4 4H26q-4 0-4-4z', 'var(--c2)')}${path('M22 96q98 12 196 0v1.300q-98 12-196 0z', '#fff', 'opacity=".25"')}
    ${path('M37 44q10 1.200 24 2.300l-9 53Q36 98 22 96zM203 44q-10 1.200-24 2.300l9 53Q204 98 218 96z', '#000', 'opacity=".16"')}${line('M61 46.300l-9 53M179 46.300l9 53', '#fff', 0.700, 'opacity=".3"')}
    ${path('M76 56q44 4 88 0l1.500 7q-45 4-91 0z', '#0c0d0f')}${path('M73.500 69q46.500 4 93 0l2 9q-48.500 4-97 0z', '#0c0d0f')}${line('M77 60q43 3.500 86 0M73 74q47 4 94 0', '#45484e', 1)}${many(3, (i) => rect(150 + i * 4, 44.800, 2.200, 4, '#000', 0.500, 'opacity=".5"'))}
    ${[34, 53, 175, 194].map((x) => path(`M${x} 103h12v10l-3 3h-9z`, '#0a0b0c') + many(3, (i) => dot(x + 4, 106 + i * 3, 0.800, '#a5a7ad')) + many(3, (i) => dot(x + 8, 106 + i * 3, 0.800, '#a5a7ad'))).join('')}${sign(120, 112, 0.700, '#000', 'opacity=".4"')}${glow('led', 120, 105.500, 1.100, '#fff')}`,
  { colors: [['Noir', '#2f3034', '#1d1e21', 1], ['Silver', '#c3c5c9', '#9fa1a6', 1]] });
}
/** The one from Analogue and the one from ModRetro take the same games, and their tops curve in much the same way. */
{
  const top = 'M50 42q70-7 140 0 6 1 8 7l16 44q3 9-7 9.500-23 0-38-5-49-13-98 0-15 5-38 5-10-.5-7-9.500l16-44q2-6 8-7z', front = 'M26 98q22 5 45-1 49-13 98 0 23 6 45 1l-4 17q-1 5-6 5.500-84 6-168 0-5-.5-6-5.500z';
  N.analogue3D = home('n64', 62, 120, () => `${shell(front)}${path(front, '#000', 'opacity=".22"')}${shell(top)}${path('M50 42q70-7 140 0 6 1 8 7-3-4.500-8-5.200-70-7-140 0-5 .7-8 5.200 2-6 8-7z', '#fff', 'opacity=".4"')}
    ${path('M63 42q57-4 114 0-3 16-9 27-4 6-12 6-36 2-72 0-8 0-12-6-6-11-9-27z', '#000', 'opacity=".12"')}${rect(76, 55, 88, 11, '#000', 2, 'opacity=".28"')}${rect(78, 57, 84, 7, '#0c0d0f', 1.500)}${line('M79 60.500h82', '#55585f', 0.700)}
    ${dot(51, 88, 8, '#000', 'opacity=".22"')}${part('power', `${dot(51, 86.500, 6.500, 'var(--k1)')}${rect(49.800, 80.500, 2.400, 11, '#000', 1.200, 'opacity=".25"')}`)}<ellipse cx="189" cy="88" rx="6" ry="7" fill="none" stroke="#000" stroke-opacity=".35"/>${sign(120, 82, 0.700, '#000', 'opacity=".3"')}
    ${[70, 98, 142, 170].map((x, i) => dot(x, 108 - (i % 3 ? 1.500 : 0), 6.600, '#0c0d0f') + dot(x, 108 - (i % 3 ? 1.500 : 0), 4.800, '#33353a') + many(3, (k) => dot(x - 2 + k * 2, 108.300 - (i % 3 ? 1.500 : 0), 0.700, '#a5a7ad'))).join('')}${rect(116.500, 105, 7, 2.600, '#000', 1.300, 'opacity=".4"')}${glow('led', 120, 106.300, 1.300, '#fff')}`,
  { colors: [['Black', '#26272b', '#17181b', 1, '#33353a'], ['White', '#e9eaec', '#cdced2', 1, '#f6f6f7'], ['Fire Orange', '#ee7424', '#b5500f', 0.820, '#f28a44'], ['Grape Purple', '#6a3fb0', '#472a7c', 0.800, '#7d54c0'], ['Ice Blue', '#45b0dc', '#2a7fa6', 0.760, '#63c0e6'], ['Jungle Green', '#0c7336', '#084a24', 0.880, '#1c8a4a'], ['Smoke', '#45484d', '#2e3034', 0.840, '#595d64'], ['Watermelon Red', '#d83048', '#98202f', 0.800, '#e5506a'], ['Clear', '#e6ebf0', '#b9c2ca', 0.450, '#f8f8f8'], ['Gold', '#c9a24a', '#96752b', 1, '#dab865']] });
  const wide = 'M50 40h140q7 0 9 7l12 46q2 8-6 9-42 6-85 6t-85-6q-8-1-6-9l12-46q2-7 9-7z', low = 'M29 95q91 16 182 0l1 13q0 7-6 8-86 10-172 0-6-1-6-8z';
  N.m64 = home('n64', 60, 120, () => `${[40, 200].map((x) => `<ellipse cx="${x}" cy="112" rx="19" ry="10" fill="var(--c2)"/>`).join('')}${shell(low)}${path(low, '#000', 'opacity=".16"')}${shell(wide)}
    ${path('M60 44h120l7 30q-67 5-134 0z', '#17181b', 'opacity=".72"')}${many(18, (i) => rect(66 + i * 6.200, 68, 3, 4.500, '#000', 0.500, 'opacity=".5"'))}${rect(74, 53, 92, 11, '#c9ccd1', 2)}${rect(77, 55.500, 86, 6, '#0c0d0f', 1.500)}${path('M50 40h140q6 0 8.500 5.500Q195 42 190 42H50q-5 0-8.500 3.500Q44 40 50 40z', '#fff', 'opacity=".45"')}
    ${txt(120, 88, 10, '#fff', 'M64', 'font-style="italic" opacity=".75"')}<ellipse cx="49" cy="87" rx="11" ry="7.500" fill="#000" opacity=".2"/>${part('power', '<ellipse cx="49" cy="85.500" rx="9.500" ry="6.500" fill="var(--k1)"/>')}<ellipse cx="191" cy="87.500" rx="11" ry="7.500" fill="#000" opacity=".3"/><ellipse cx="191" cy="83.500" rx="9.500" ry="6.500" fill="var(--k2)"/>
    ${[62, 88, 152, 178].map((x) => `<ellipse cx="${x}" cy="107" rx="10" ry="6.500" fill="#d9dbdf"/><ellipse cx="${x}" cy="107" rx="7" ry="4.500" fill="#33353a"/>${many(3, (k) => dot(x - 3 + k * 3, 107.500, 0.900, '#d9dbdf'))}`).join('')}${rect(118.500, 102, 3, 9, '#000', 1.500, 'opacity=".3"')}${part('led', rect(118.500, 102, 3, 9, '#fff', 1.500), 'opacity="0"')}`,
  { foot: 122, wide: 104, colors: [['Purple', '#6b5a8f', '#453a63', 0.780, '#5b2aa0', '#b04fd8'], ['Red', '#d42a30', '#a31b20', 0.820, '#f0444a', '#26272b'], ['Green', '#a3c81f', '#7f9f10', 0.780, '#c4e640', '#8fd03a'], ['Clear', '#dfe4e9', '#c3cad1', 0.500, '#f4f5f6', '#33353a']] });
}
{
  const D = deck(92, 102, 42, 98);
  N.analogueDuo = { crop: [12, 28, 216, 106], d: 3, tf: 'translate(14.4 8) scale(.88)', colors: [['Black', '#4b4f57', '#33363c', 1, '#5b6069'], ['White', '#eeeeec', '#d2d2cf', 1, '#f8f8f6'], ['Cream', '#e6dec9', '#c9c0a8', 1, '#efe8d6']],
    draw: (u) => `${shadow(120, 123, 104)}${D.q(-1, 0, 1, 1, 'var(--c1)', 3)}${path('M17 98h206v17q0 5-5 5H22q-5 0-5-5z', 'var(--c2)')}${rect(17, 98, 206, 1.200, '#fff', 0, 'opacity=".25"')}
      ${D.q(-0.900, 0.05, 0.900, 0.840, '#000', 2, 'opacity=".25"')}${D.q(-0.900, 0, 0.900, 0.780, 'var(--k1)', 2)}${many(15, (i) => `<ellipse cx="${D.X(-0.840 + i * 0.120, 0)}" cy="${D.Y(0.010)}" rx="4.200" ry="2" fill="#fff" opacity=".16"/>`)}${line(`M${D.X(-0.12, 0)} ${D.Y(0)}L${D.X(-0.12, 0.780)} ${D.Y(0.780)}`, '#000', 0.800, 'opacity=".3"')}
      ${D.q(0, 0.560, 0.780, 0.640, '#000', 3, 'opacity=".22"')}${D.t(-0.720, 0.600, 5, '#000', 'Analogue Duo', 'opacity=".4"')}${sign(D.X(-0.880, 0.920), D.Y(0.920), 0.550, '#000', 'opacity=".3"')}
      ${rect(44, 106, 50, 3.600, '#0a0b0c', 1.500)}${rect(118, 106, 86, 3, '#0a0b0c', 1.500)}${part('power', `${dot(29, 108, 4.500, '#000', 'opacity=".3"')}${dot(29, 108, 3.700, 'var(--k1)')}`)}${glow('led', 212, 107.500, 1.300, '#fff')}
      ${inside(`${u}c`, 'M0 107.500h240V260H0z', part('cart', CARTS.hucard))}`,
    pose(p, t) { at(p.cart, `translate(69 ${mix(mix(196, 146, q(t, 0.05, 0.5, out)), 116, q(t, 0.850, 1.350))})`); op(p.cart, q(t, 0.03, 0.150)); at(p.power, `translate(0 ${bump(t, 1.600, 1.850) * 1})`); op(p.led, q(t, 1.900, 2.050)); } };
}

// ---------- ModRetro's handheld ----------
{
  const b = slab(82, 8, 76, 132, [4, 4, 13, 4]);
  N.chromatic = { ...UPRIGHT, crop: [70, 16, 100, 132],
    colors: [['Cloud', '#f0f0f3', '#cfd0d6', 1, '#a27ddb', '#26272b'], ['Midnight', '#2a2b31', '#17181b', 1, '#55585f', '#17181b'], ['Inferno', '#d8322c', '#a01e1a', 1, '#26272b', '#26272b'], ['Leaf', '#4faa4a', '#357a31', 1, '#26272b', '#26272b'], ['Bubblegum', '#ef9cc0', '#cc7299', 1, '#fff', '#fff'], ['Wave', '#2f7fd0', '#1f5a99', 1, '#26272b', '#26272b'], ['Volt', '#f0d02c', '#c0a213', 1, '#26272b', '#26272b'], ['Gray', '#a8a9ab', '#85868a', 1, '#d9dadc', '#26272b'], ['Clear', '#5b5f68', '#3c3f46', 0.550, '#26272b', '#26272b']],
    draw: (u) => `${shadow(120, 144, 40, 4)}${part('cart', CARTS.gb)}${many(5, (i) => rect(157.500, 40 + i * 2.200, 2.500, 1.500, '#26272b', 0.500))}${inside(`${u}b`, b, `${rect(82, 8, 76, 132, '#cfd3d8')}${rect(86, 82, 66, 52, '#2b3d3a', 2)}${many(12, (i) => rect(90 + (i % 6) * 10, 86 + (i / 6 | 0) * 34, 6, 6, '#6f8f86', 0.500))}`)}${path(b, 'var(--c1)', 'style="opacity:var(--see)"')}${path(b, 'none', 'stroke="var(--c2)"')}
      ${path(slab(88, 14, 64, 61, [3, 3, 11, 3]), '#111214')}${txt(120, 19.300, 3.300, '#c9ccd3', 'MODRETRO', 'letter-spacing=".3"')}${display(u, 94.500, 22, 51, 46, '#f4f5f8', `${rect(103, 40, 34, 9, '#1c2350', 2)}${txt(120, 46.300, 5, '#fff', 'MODRETRO', 'font-style="italic"')}`)}
      <text x="88" y="81.300" font-size="4.600" font-weight="900" style="fill:var(--k1)" ${F}>CHROMATIC</text>${many(8, (i) => rect(120 + i * 4, 77.800, 3, 3.400, 'var(--k1)', 0.400, 'opacity=".85"'))}
      ${cross(100.500, 98.800, 10, '#000', 'opacity=".25"')}${cross(100.500, 98, 9.800, 'var(--k2)')}${dot(133.500, 101.600, 5.400, '#000', 'opacity=".25"')}${dot(133.500, 101, 5, 'var(--k1)')}${dot(147, 95.100, 5.400, '#000', 'opacity=".25"')}${dot(147, 94.500, 5, 'var(--k1)')}${pills([113, 127], 119, 'var(--k2)')}
      ${inside(`${u}l`, 'M82.500 112h30v27.500h-30z', line('M80 118l24 24M80 126l16 16', 'var(--k1)', 3.200))}${glow('led', 91, 18.300, 0.900, '#5df07a')}`,
    pose: (p, t) => held(p, t, 120, -34, -2) };
}

// ---------- Hyperkin ----------
{
  const b = 'M58 36h124q44 0 44 46 0 42-34 50-14 3-24-4-6-3-14-3H86q-8 0-14 3-10 7-24 4-34-8-34-50 0-46 44-46z';
  N.supaboy = { crop: [10, 34, 220, 106], d: 2.500, tf: 'translate(24 26) scale(.8)', colors: [['Gray', '#c6c5ca', '#a5a3ab', 1], ['Black', '#2b2c31', '#17181b', 1]],
    draw: (u) => `${shadow(120, 137, 92)}${part('cart', CARTS.snes)}${path(b, 'var(--c1)')}${path(b, 'none', 'stroke="var(--c2)" stroke-width="1.400"')}${path('M58 37.200h124q36 0 42 34-7-31-42-31H58q-35 0-42 31 6-34 42-34z', '#fff', 'opacity=".4"')}
      ${dot(44, 78, 21, '#000', 'opacity=".5"')}${cross(44, 78, 12, '#1b1c1f')}${dot(196, 78, 21, '#000', 'opacity=".5"')}${four(196, 78, 11, 5.600, ['#3f57c0', '#d83a3a', '#e8c02f', '#2f9e55'])}${pills([58, 68], 49, '#2a2b30', -60)}
      ${[0, 1].map((s) => many(21, (i) => dot((s ? 164 : 70) + (i % 3) * 2.800, 62 + (i / 3 | 0) * 4, 0.700, '#000', 'opacity=".45"'))).join('')}
      ${rect(80, 40, 80, 66, '#141518', 3)}${txt(120, 47, 4.600, '#c9ccd3', 'HYPERKIN')}${display(u, 84, 51, 72, 50, '#0f1c4a', txt(120, 78, 9, '#fff', 'SupaBoy', 'font-style="italic"'))}${txt(120, 116, 8, '#4a4b52', 'SupaBoy', 'font-style="italic"')}
      ${[62, 178].map((x) => rect(x - 15, 111, 30, 8.500, '#1b1c1f', 4) + many(7, (i) => dot(x - 9.600 + i * 3.200, 115.200, 0.900, '#8d9097'))).join('')}${glow('led', 152, 45.500, 1, '#5df07a')}`,
    pose: (p, t) => held(p, t, 120, 24, 46) };
}
{
  const D = deck(80, 94, 40, 94);
  const grooves = (n, v0, v1, c, wide = 0.740) => many(n, (i) => { const v = v0 + (v1 - v0) * i / (n - 1); return D.q(-wide, v, wide, v + 0.060, '#0a0b0c', 1.500) + D.q(-wide + 0.030, v + 0.035, wide - 0.030, v + 0.060, c); });
  N.retron5 = home('nes', 56, 120, () => `${path('M38 40h164q3 0 4 3l11 51v17q0 9-9 9H32q-9 0-9-9V94l11-51q1-3 4-3z', 'var(--c1)')}${path('M23 95h194v16q0 9-9 9H32q-9 0-9-9z', 'var(--c2)')}${path('M27 117h186q-2 3-5 3H32q-3 0-5-3z', '#000', 'opacity=".45"')}
    ${D.q(-0.900, 0.06, 0.900, 0.960, '#141518', 4)}${D.q(-0.900, 0.03, 0.900, 0.05, '#fff', 0, 'opacity=".2"')}${grooves(5, 0.140, 0.680, 'var(--k1)')}<g transform="translate(120 ${D.Y(0.900)}) scale(1 .72)"><text x="-14" font-size="10" font-weight="900" text-anchor="middle" fill="var(--k1)" letter-spacing=".5" ${F}>RETRON</text><text x="19" font-size="14" font-weight="900" font-style="italic" text-anchor="middle" fill="var(--k1)" ${F}>5</text></g>
    ${part('power', rect(38, 102, 24, 8, 'var(--k1)', 1.500) + txt(50, 107.600, 4.500, '#141518', 'POWER'))}${rect(134, 101, 62, 7, '#0a0b0c', 1.500)}${rect(137, 105, 56, 1.200, '#3f7a5a')}${glow('led', 70, 106, 1.300, '#7fc4ff')}`,
  { colors: [['Black', '#2a2b30', '#1b1c1f', 1, '#8f7fe0'], ['Gray', '#b9babe', '#94969b', 1, '#c9ccd3'], ['Hyper Beach', '#45c9c4', '#2ea39f', 1, '#e23d9b']] });
  const front = 'M25 94h190v16l-10 10H35q-10 0-10-10z', ports = (l) => l.map((x) => rect(x - 13, 101, 26, 8, '#0c0d0f', 3.500) + many(6, (i) => dot(x - 8 + i * 3.200, 105, 0.900, '#8d9097'))).join('');
  N.retron3 = home('snes', 67, 120, () => `${many(12, (i) => rect(44 + i * 13, 37, 8, 4, 'var(--c2)', 1.500))}${D.q(-1, 0, 1, 1, '#cfd3d8', 3)}${D.q(-1, 0, 1, 1, 'var(--c1)', 3, 'style="opacity:var(--see)"')}${path(front, 'var(--c2)')}${rect(25, 94, 190, 1.200, '#fff', 0, 'opacity=".3"')}
    ${D.q(-0.560, 0.140, 0.840, 0.210, 'var(--k1)', 2)}${D.q(-0.560, 0.320, 0.840, 0.390, 'var(--k1)', 2)}${D.q(-0.560, 0.500, 0.840, 0.570, 'var(--k1)', 2)}${[0.180, 0.360, 0.540].map((v) => D.q(-0.500, v, 0.780, v + 0.015, '#0a0b0c')).join('')}
    ${part('power', D.q(-0.900, 0.560, -0.700, 0.700, 'var(--c2)', 2))}${D.q(-0.920, 0.780, -0.720, 0.920, 'var(--c2)', 2)}${D.t(0.2, 0.840, 11, '#fff', 'RETRON 3', 'letter-spacing=".5" stroke="#0a0b0c" stroke-opacity=".35" stroke-width=".4"')}${ports([72, 122])}${badge(196, 105, 6.500)}`,
  { colors: [['Red', '#cf2f2c', '#a3211f', 0.880, '#e9e4dd'], ['Black', '#33353b', '#1f2024', 0.900, '#d8322c'], ['Hyper Beach', '#45c9c4', '#2ea39f', 1, '#e23d9b']] });
  N.retron1 = home('nes', 62, 126, () => `${many(12, (i) => rect(44 + i * 13, 37, 8, 4, 'var(--c2)', 1.500))}${D.q(-1, 0, 1, 1, 'var(--c1)', 3)}${path(front, 'var(--c2)')}${rect(25, 94, 190, 1.200, '#fff', 0, 'opacity=".22"')}
    ${D.ribs(-0.920, -0.500, 0.080, 0.900, 12, '#000', 1.200)}${D.q(-0.460, 0.03, -0.440, 1, '#000', 0, 'opacity=".5"')}${D.q(-0.420, 0.320, 0.940, 0.480, 'var(--k1)', 2)}${D.q(-0.320, 0.370, 0.840, 0.430, '#0a0b0c', 1)}${D.t(0.260, 0.800, 10, 'var(--k1)', 'RETRON 1 HD', 'letter-spacing=".4"')}
    ${[46, 66].map((x) => path(`M${x - 7} 99h14v9l-3 4h-11z`, '#000') + many(6, (i) => dot(x - 3 + (i % 2) * 5, 102 + (i / 2 | 0) * 3, 0.800, '#8d9097'))).join('')}${part('power', rect(98, 101, 26, 8, '#85878d', 1.500) + txt(111, 106.500, 4, 'var(--k1)', 'POWER'))}${rect(130, 101, 26, 8, '#85878d', 1.500)}${txt(143, 106.500, 4, 'var(--k1)', 'RESET')}${badge(194, 104.500, 7)}`,
  { sink: 14, colors: [['Black', '#26272b', '#1a1b1e', 1, '#d8322c'], ['Gray', '#c3c2be', '#9d9b98', 1, '#c2322c']] });
  const E = deck(76, 96, 38, 92);
  N.retron77 = home('atari', 50, 120, () => `${E.q(-1, 0, 1, 1, '#242424', 3)}${path('M23 92h194v18l-10 10H33q-10 0-10-10z', '#191919')}${E.q(-0.980, 0, 0.980, 0.460, '#c98544', 2)}${E.ribs(-0.960, 0.960, 0.040, 0.440, 6, '#a9692f', 0.700)}${E.q(-0.560, 0.070, 0.560, 0.260, '#141312', 4)}${E.q(-0.460, 0.170, 0.460, 0.240, '#000', 1)}${E.t(0, 0.415, 6.500, '#2a1a0c', 'RETRON 77')}
    ${E.ribs(-0.960, 0.960, 0.540, 0.960, 6, '#0c0c0c', 1.800)}${[40, 58].map((x, i) => (i ? rect(x - 7, 97, 14, 8, '#e9eaec', 1) : part('power', rect(x - 7, 97, 14, 8, '#e9eaec', 1))) + rect(x - 7, 107, 14, 8, '#e9eaec', 1)).join('')}${rect(80, 98, 3.500, 13, '#c9ccd1', 1.500)}${[106, 136].map((x) => path(`M${x - 11} 102h22l-3 9h-16z`, '#000') + many(5, (i) => dot(x - 6 + i * 3, 105, 0.800, '#c9ccd1')) + many(4, (i) => dot(x - 4.500 + i * 3, 108, 0.800, '#c9ccd1'))).join('')}${badge(192, 103.500, 8)}`,
  { crop: [16, 28, 208, 106] });
}

// ---------- Evercade ----------
{
  const b = slab(14, 38, 212, 94, [22, 22, 26, 26]);
  N.evercade = { crop: [10, 32, 220, 108], d: 2.500, tf: 'translate(24 26) scale(.8)', colors: [['White', '#f1f1f2', '#cfd0d4', 1, '#fbfbfc', '#8d9097'], ['Black', '#2b2c31', '#17181b', 1, '#3c3e45', '#e23a2c']],
    draw: (u) => `${shadow(120, 136, 92)}${part('cart', CARTS.evercade)}${path(b, 'var(--c1)')}${path(b, 'none', 'stroke="var(--c2)" stroke-width="1.400"')}${path('M36 39.200h168q18 0 21 18-4-15.500-21-15.500H36q-17 0-21 15.500 3-18 21-18z', '#fff', 'opacity=".55"')}
      ${dot(43, 65.800, 17, '#000', 'opacity=".16"')}${dot(43, 65, 16.500, 'var(--k1)')}${line('M37 49.700v9.300h-9.300M49 49.700v9.300h9.300M37 80.300V71h-9.300M49 80.300V71h9.300', 'var(--c2)', 1)}${[[52, 97], [44, 112]].map(([x, y]) => dot(x, y + 0.600, 6, '#000', 'opacity=".16"') + dot(x, y, 5.700, 'var(--k1)')).join('')}
      ${four(199, 66, 11.500, 6, ['var(--k1)'], 'XABY', '#8d9097')}${dot(193, 95, 4.500, 'var(--k1)', 'stroke="var(--c2)"')}${[105, 115].map((y) => rect(188.500, y, 3, 7, 'var(--k1)', 1.500, 'stroke="var(--c2)" stroke-width=".6"')).join('')}
      ${rect(70, 45, 106, 67, '#0c0d0f', 2)}${display(u, 73, 48, 100, 61, '#14151a', `${txt(123, 80, 11, '#fff', 'EVERCADE', 'letter-spacing="1"')}${rect(87, 85, 72, 1.300, '#e23a2c')}`)}${txt(123, 121.500, 6.500, 'var(--k2)', 'EVERCADE', 'letter-spacing=".5"')}${glow('led', 181, 50, 1, '#5df07a')}`,
    pose: (p, t) => held(p, t, 123, 24, 43) };
  const D = deck(84, 98, 44, 88);
  N.evercadeVs = { crop: [16, 30, 208, 102], d: 3.300, tf: 'translate(14.4 20) scale(.88)', colors: [['White', '#f1f1f2', '#dcdde0', 1, '#d8322c', '#33353a'], ['Black', '#2b2c31', '#1d1e21', 1, '#2fb3b0', '#e9eaec']],
    draw: (u) => `${shadow(120, 121, 100)}${path('M38 44h164q3 0 4 4l12 40v22q0 10-10 10H32q-10 0-10-10V88l12-40q1-4 4-4z', 'var(--c1)')}${path('M22 89h196v21q0 10-10 10H32q-10 0-10-10z', 'var(--c2)')}${many(3, (r) => many(22, (i) => dot(74 + i * 4.400 - (r % 2) * 2, 48 + r * 3.300, 0.900, '#000', 'opacity=".22"')))}
      ${D.q(-0.780, 0.360, 0.560, 0.960, 'var(--k1)', 2)}${D.q(-0.700, 0.480, 0.480, 0.620, '#0c0d0f', 1.500)}${part('lid', `${path('M-65-28h118l5 28h-128z', 'var(--c2)')}${path('M-58-24h104l3.500 20h-111z', 'var(--k1)')}`)}${inside(`${u}c`, `M0-120h240V${D.Y(0.560)}H0z`, part('cart', CARTS.evercade))}
      ${part('flap', `${path('M-65 0h118l6 26h-130z', 'var(--c1)')}${path('M-70.600 24.500h129.200l.4 1.500h-130z', '#000', 'opacity=".12"')}<text x="-54" y="17" font-size="9" font-weight="900" font-style="italic" style="fill:var(--k2)" ${F}>VS</text>`)}${rect(178, 66, 20, 9, '#8d9097', 1.500)}
      ${rect(22, 96, 196, 2.200, 'var(--k1)')}${rect(22, 91.500, 196, 1, 'var(--k1)', 0, 'opacity=".6"')}${[66, 98, 130, 162].map((x) => rect(x, 103, 17, 8, '#c9ccd1', 1) + rect(x + 1.500, 104.500, 14, 5, '#0c0d0f') + rect(x + 3, 107, 11, 1.500, '#e9eaec')).join('')}${rect(194, 105, 10, 4, 'var(--c1)', 2)}${glow('led', 210, 107, 1.200, '#ff3a30')}`,
    pose(p, t) {
      const o = q(t, 0.05, 0.450, out) - q(t, 1.750, 2.100, inn);
const k = mix(1, -1, o), y = D.Y(0.360);
      at(p.flap, `translate(116 ${y}) scale(1 ${Math.max(0, k).toFixed(3)})`); op(p.flap, k > 0 ? 1 : 0); at(p.lid, `translate(116 ${y}) scale(1 ${Math.max(0, -k).toFixed(3)})`); op(p.lid, k > 0 ? 0 : 1);
      at(p.cart, `translate(110 ${mix(mix(-10, 36, q(t, 0.400, 0.800, out)), D.Y(0.560) + 27, q(t, 1.150, 1.500, inn))})`); op(p.cart, q(t, 0.400, 0.500)); op(p.led, q(t, 2.200, 2.350));
    } };
}

// ---------- One for discs, and one that's a chip in a box ----------
{
  const D = deck(92, 104, 46, 82);
  N.polymega = { crop: [10, 38, 220, 94], d: 3.100, tf: 'translate(14.4 8) scale(.88)',
    draw: (u) => `${shadow(120, 121, 106)}${D.q(-1, 0, 1, 1, '#3a3b3f', 2)}${path('M15 82h210v33q0 4-4 4H19q-4 0-4-4z', '#26272a')}${rect(15, 82, 210, 1.200, '#5b5d63')}${D.q(-0.700, 0.300, 0.450, 0.420, '#1b1c1f', 1)}${D.t(0, 0.820, 6, '#8d9097', 'POLYMEGA', 'letter-spacing="1.500"')}${rect(15, 107, 210, 1, '#0c0d0f')}
      ${rect(66, 92, 104, 3.200, '#050506', 1.500)}${[182, 200].map((x) => dot(x, 95, 4.200, '#0c0d0f') + dot(x, 95, 2.600, '#33353a')).join('')}${rect(74, 111, 12, 3.500, '#0c0d0f', 0.700)}${rect(92, 111, 12, 3.500, '#0c0d0f', 0.700)}${part('sign', `${path('M206 110h3.500v5H206z', '#2f8fe0')}${path('M210 110h3.500v5H210z', '#e23a2c')}${path('M214 110h3.500v5H214z', '#5fc04a')}`, 'opacity=".25"')}
      ${inside(`${u}c`, 'M0 93.600h240V260H0z', part('disc', flatDisc([0.780, 0, 0, 0.330], ['#8fb0ff', '#c9a6f2'])))}${glow('led', 26, 112.700, 1.200, '#fff')}`,
    pose(p, t) { at(p.disc, `translate(118 ${mix(mix(190, 128, q(t, 0.05, 0.550, out)), 70, q(t, 0.900, 1.550))})`); op(p.disc, q(t, 0.03, 0.150)); op(p.led, q(t, 1.700, 1.850)); op(p.sign, 0.250 + 0.750 * q(t, 1.900, 2.300)); } };
  const E = deck(56, 68, 38, 88), LIGHTS = [['#e23a2c', -0.560], ['#3fae4f', 0], ['#e8b52f', 0.560]];
  N.mister = { crop: [40, 26, 160, 108], d: 2.900,
    draw: () => `${shadow(120, 125, 72)}${E.q(-1, 0, 1, 1, '#2b2c30', 2)}${path('M51 88h138v32q0 4-4 4H55q-4 0-4-4z', '#1b1c1f')}${rect(51, 88, 138, 1.200, '#4a4c53')}${[[-0.920, 0.080], [0.920, 0.080], [-0.930, 0.920], [0.930, 0.920]].map(([a, b]) => E.e(a, b, 0.045, 0.060, '#b9bcc2')).join('')}
      ${E.t(0, 0.220, 14, '#f4f4f6', 'MiSTer', 'font-style="italic"')}${many(4, (r) => many(9, (i) => E.q(-0.600 + i * 0.135, 0.310 + r * 0.100, -0.530 + i * 0.135, 0.360 + r * 0.100, '#0a0b0c', 1)))}
      ${LIGHTS.map(([c, x], i) => E.e(x, 0.880, 0.090, 0.090, '#0c0d0f') + part(`key${i}`, E.e(x, 0.860, 0.075, 0.075, c)) + glow(`light${i}`, E.X(x, 0.740), E.Y(0.740), 0.900, c)).join('')}
      ${[60, 154].map((x) => rect(x, 97, 26, 11, '#c9ccd1', 1) + rect(x + 2, 99, 22, 7, '#0c0d0f') + rect(x + 4, 102.500, 18, 2, '#e9eaec')).join('')}${rect(105, 95, 30, 20, '#c9ccd1', 1)}${path('M108 112V101h6v-3h12v3h6v11z', '#0c0d0f')}${part('card', `${path('M-9 0h18v22h-14l-4-4z', '#2f63c9')}${rect(-6, 4, 12, 9, '#fff', 0.500)}`)}${rect(108, 118, 24, 1.800, '#050506', 0.900)}`,
    pose(p, t) { at(p.card, `translate(120 ${mix(mix(150, 126, q(t, 0.05, 0.450, out)), 118.500, q(t, 0.700, 1.050))})`); op(p.card, q(t, 0.03, 0.150) * (1 - q(t, 0.980, 1.060))); [0, 1, 2].forEach((i) => op(p[`light${i}`], q(t, 1.300 + i * 0.250, 1.450 + i * 0.250))); at(p.key1, `translate(0 ${bump(t, 2.200, 2.450)})`); } };
}

// ---------- Handhelds that have their games on a card ----------
const awake = (p, t) => wake(p, t, 0.450);
{
  const mini = (h, corner, name, dy, colors) => ({ d: 2, tf: 'translate(12 8) scale(.9)', crop: [66, 10, 108, 132], colors,
    draw: (u) => { const b = slab(73, 8, 94, h, [4, 4, corner, 4]); return `${shadow(120, h + 11, 46, 4)}${inside(`${u}b`, b, `${rect(73, 8, 94, h, '#cfd3d8')}${rect(79, 86, 80, 44, '#5a4f86', 2)}${many(12, (i) => rect(84 + (i % 6) * 12, 90 + (i / 6 | 0) * 28, 7, 6, '#33304f', 0.600))}`)}${path(b, 'var(--c1)', 'style="opacity:var(--see)"')}${path(b, 'none', 'stroke="var(--c2)"')}${path('M77 8.700h86q3 0 3.500 3-1-1.700-3.500-1.700H77q-2.500 0-3.500 1.700.5-3 3.500-3z', '#fff', 'opacity=".4"')}
      ${path(slab(76, 11, 88, 69, [2, 2, 2, 2]), '#0c0d0f')}${display(u, 79, 14, 82, 62, '#17181c', name)}
      ${cross(94.500, 101.800 + dy, 11, '#000', 'opacity=".25"')}${cross(94.500, 101 + dy, 10.800, '#26272b')}${dot(118, 91 + dy, 3, '#26272b')}${four(147, 101 + dy, 9.500, 5.400, ['var(--k2)', 'var(--k1)', 'var(--k1)', 'var(--k2)'], 'XABY')}${pills([110, 124], 122 + dy, '#26272b')}${many(5, (i) => line(`M${143 + i * 3.600} ${132 + dy - i * 0.500}l3.500-7`, '#000', 1.300, 'opacity=".4" stroke-linecap="round"'))}${glow('led', 156, 86 + dy * 0.600, 0.900, '#5df07a')}`; },
    pose: awake });
  N.miyooMini = mini(130, 14, `${rect(79, 14, 82, 9, '#a8322a')}${txt(98, 20.800, 6, '#fff', 'miyoo', 'font-style="italic"')}${['#2f7fe0', '#f0a52a', '#3fae5a', '#e23a5a'].map((c, i) => rect(82 + i * 19.500, 32, 17, 27, i ? '#2a2b31' : '#a8322a', 1.500) + dot(90.500 + i * 19.500, 43, 5, c)).join('')}`, 0, [['Retro Gray', '#aea595', '#8b8374', 1, '#7a2a7d', '#26272b'], ['White', '#eeeeec', '#cfcfcc', 1, '#7a2a7d', '#26272b'], ['Transparent Purple', '#9a86cf', '#7563a8', 0.600, '#7a2a7d', '#7a2a7d'], ['Transparent Black', '#3c3f45', '#26282c', 0.750, '#26272b', '#26272b']]);
  N.rg35xx = mini(134, 9, `${txt(120, 32, 8, '#fff', 'ANBERNIC', 'letter-spacing=".6"')}${many(5, (i) => dot(92 + i * 14, 52, 5.500, i === 2 ? '#3fd0b0' : '#33353d'))}`, 2, [['Gray', '#c9c4b8', '#a39e92', 1, '#7a2a5d', '#26272b'], ['Transparent White', '#eef1f4', '#c6ccd2', 0.500, '#e9eaec', '#e9eaec'], ['Transparent Purple', '#9a86cf', '#7563a8', 0.600, '#5d4b9c', '#5d4b9c'], ['Black', '#2b2c31', '#17181b', 1, '#3c3e45', '#3c3e45']]);
}
{
  const b = slab(13, 40, 214, 86, [34, 34, 38, 38]);
  N.retroidPocket = { crop: [8, 34, 224, 100], d: 2, colors: [['Black', '#26272b', '#141518', 1, '#3c3e45', '#3fc4d0'], ['White', '#ecebe6', '#c9c8c2', 1, '#f0944a', '#f0944a'], ['GC', '#4a4496', '#332f6e', 1, '#3fa86a', '#e8c02f'], ['16Bit', '#c9c7cd', '#a5a3ab', 1, '#6a4fb8', '#6a6c75']],
    draw: (u) => `${shadow(120, 130, 94)}${path(b, 'var(--c1)')}${path(b, 'none', 'stroke="var(--c2)" stroke-width="1.200"')}${path('M47 41h146q26 0 32 28-7-25.500-32-25.500H47q-25 0-32 25.500 6-28 32-28z', '#fff', 'opacity=".28"')}
      ${rect(54, 44, 132, 78, '#0a0b0c', 3)}${display(u, 56, 46, 128, 74, '#101218', `${txt(120, 82, 12, '#fff', 'RETROID', 'letter-spacing="1.500"')}${txt(120, 92, 5.500, '#8d9097', 'POCKET', 'letter-spacing="2"')}`)}
      ${dot(33, 65, 11.500, '#000', 'opacity=".16"')}${cross(33, 65, 8.500, 'var(--k1)')}${dot(36, 97, 11.500, 'var(--k2)')}${stick(36, 97, 10)}${four(207, 65, 8, 4.300, ['var(--k1)'], 'XABY')}${dot(204, 97, 11.500, 'var(--k2)')}${stick(204, 97, 10)}${rect(28, 113, 12, 3, '#000', 1.500, 'opacity=".3"')}${rect(200, 113, 12, 3, '#000', 1.500, 'opacity=".3"')}${glow('led', 48, 52, 0.900, '#5df07a')}`,
    pose: awake };
}
{
  const b = slab(9, 36, 222, 88, [18, 18, 26, 26]);
  N.steamDeck = { crop: [4, 30, 232, 104], d: 2.200,
    draw: (u) => `${shadow(120, 130, 98)}${path(b, '#2a2c2f')}${path(b, 'none', 'stroke="#17181b" stroke-width="1.200"')}${path('M27 37h186q14 0 17 14-4-11.500-17-11.500H27q-13 0-17 11.500 3-14 17-14z', '#fff', 'opacity=".18"')}
      ${rect(64, 42, 112, 74, '#08090b', 2)}${display(u, 67, 45, 106, 68, '#101318', `${dot(104, 76, 7, '#fff')}${dot(106, 74, 3, '#101318')}${path('M96 60a17 17 0 0 1 0 34v-7a10 10 0 0 0 0-20z', '#e2603a', 'transform="translate(12 -1)"')}${txt(140, 79, 7.500, '#fff', 'STEAM')}${txt(140, 87, 7.500, '#fff', 'DECK')}`)}
      ${cross(22, 51.500, 7, '#17181b')}${stick(46, 58, 9, '#3a3c42', '#141518')}${stick(194, 58, 9, '#3a3c42', '#141518')}${four(218, 51.500, 6, 3.200, ['#17181b'], 'YBAX')}
      ${[23, 192].map((x) => rect(x, 73, 25, 25, '#1b1c1f', 4) + rect(x, 73, 25, 25, 'none', 4, 'stroke="#45484e" stroke-width=".6"')).join('')}${rect(37, 104, 16, 5, '#17181b', 2.500)}${txt(45, 107.700, 3, '#c9ccd1', 'STEAM')}${rect(188, 104, 14, 5, '#17181b', 2.500)}${many(3, (i) => dot(192 + i * 3, 106.500, 0.700, '#c9ccd1'))}${rect(56, 45, 4, 2, '#17181b', 1)}${rect(180, 45, 4, 2, '#17181b', 1)}${glow('led', 184, 34.800, 0.700, '#fff')}`,
    pose: awake };
}

export { DRAWINGS };
