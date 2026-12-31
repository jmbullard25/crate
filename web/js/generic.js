// One controller and one peripheral that stand for all the ones by other makers: no name on them, any color. Same rules as in consoles.js.
import { DRAWINGS } from './thirdparty.js';
import { out, q, bump, mix, at, op, glow, rect, dot, path, line, part } from './consoles.js';

const shadow = (y, rx) => `<ellipse cx="120" cy="${y}" rx="${rx}" ry="4" opacity=".16"/>`;
const DARK = ['#2e3036', '#3b3d44'], PALE = ['#6f737b', '#83878f'];
const COLORS = [['Gray', '#8d929b', '#6f747d', ...DARK], ['Black', '#303238', '#1f2025', '#17181b', '#4b4e56'], ['White', '#f1f2f4', '#cdd0d6', ...PALE], ['Red', '#cc3038', '#9c2028', ...DARK], ['Orange', '#ee8130', '#c0601a', ...DARK], ['Yellow', '#f2c53a', '#c99c1c', ...DARK],
  ['Green', '#3f9e5a', '#2b7741', ...DARK], ['Teal', '#2fa3a6', '#1f7a7d', ...DARK], ['Blue', '#3672c8', '#24539a', ...DARK], ['Purple', '#7457b8', '#553c92', ...DARK], ['Pink', '#ea8fb3', '#c5698f', ...DARK]];
const colors = COLORS.map(([name, body, side, k1, k2]) => [name, body, side, 1, k1, k2]);

const BODY = 'M72 27Q95 21 103 27H137Q145 21 168 27C190 31 200 52 207 84C213 110 212 133 196 134C182 135 176 116 166 107Q161 102 153 102H87Q79 102 74 107C64 116 58 135 44 134C28 133 27 110 33 84C40 52 50 31 72 27z';
const stick = (name, x, y) => `${dot(x, y, 16.5, '#000', 'opacity=".13"')}${dot(x, y, 14.5, 'var(--k1)')}${part(name, `${dot(x, y + 1, 11, '#000', 'opacity=".3"')}${dot(x, y, 11, 'var(--k2)')}${dot(x, y, 7.5, '#000', 'opacity=".14"')}`)}`;
const button = (name, x, y) => `${dot(x, y + 1.2, 6.2, '#000', 'opacity=".28"')}${part(name, dot(x, y, 6.2, 'var(--k2)') + dot(x - 0.6, y - 0.8, 4.3, '#fff', 'opacity=".09"'))}`;
const CROSS = 'M88.500 65h9q1.500 0 1.500 1.500v7h7q1.500 0 1.500 1.500v8q0 1.500-1.500 1.500h-7v7q0 1.500-1.500 1.500h-9q-1.500 0-1.500-1.500v-7h-7q-1.500 0-1.500-1.500v-8q0-1.500 1.500-1.500h7v-7q0-1.500 1.500-1.500z';

DRAWINGS.anyPad = { crop: [28, 16, 184, 124], d: 2.6, colors,
  draw: (u) => `${shadow(135, 84)}${part('l', path('M58 32Q62 18 80 17.500Q94 17.500 98 27z', 'var(--c2)'))}${part('r', path('M182 32Q178 18 160 17.500Q146 17.500 142 27z', 'var(--c2)'))}
    <clipPath id="${u}b"><path d="${BODY}"/></clipPath>${path(BODY, 'var(--c2)')}
    <g clip-path="url(#${u}b)">${path(BODY, 'var(--c1)', 'transform="translate(0 -3.500)"')}${line(BODY, '#fff', 2.4, `opacity=".22" clip-path="url(#${u}t)"`)}</g><clipPath id="${u}t"><path d="M28 10h184v62H28z"/></clipPath>
    ${stick('ls', 70, 54)}${stick('rs', 146, 78)}${path(CROSS, '#000', 'opacity=".25" transform="translate(0 1.500)"')}${part('dpad', path(CROSS, 'var(--k2)') + dot(93, 78.500, 3, '#000', 'opacity=".16"'))}
    ${button('x', 158, 53)}${button('y', 171, 40)}${button('b', 184, 53)}${button('a', 171, 66)}
    ${rect(101, 45, 10, 4.5, 'var(--k2)', 2.2)}${rect(129, 45, 10, 4.5, 'var(--k2)', 2.2)}${dot(120, 58, 4.5, 'var(--k1)')}${[111, 117, 123, 129].map((x, i) => dot(x, 36, 1.2, '#000', 'opacity=".28"') + glow(`g${i}`, x, 36, 1.2, '#7fe3a0')).join('')}`,
  pose(p, t) {
    for (let i = 0; i < 4; i++) op(p[`g${i}`], q(t, 0.3 + i * 0.13, 0.4 + i * 0.13));
    const a = q(t, 0.95, 1.65) * Math.PI * 2, far = bump(t, 0.9, 1.7) * 3.4;
    at(p.ls, `translate(${Math.sin(a) * far} ${-Math.cos(a) * far})`);
    at(p.rs, `translate(${bump(t, 1.6, 2) * 3} 0)`);
    ['y', 'b', 'a', 'x'].forEach((n, i) => at(p[n], `translate(0 ${bump(t, 1.65 + i * 0.13, 1.87 + i * 0.13) * 1.1})`));
    at(p.l, `translate(0 ${bump(t, 2.1, 2.35) * 1.5})`);
    at(p.r, `translate(0 ${bump(t, 2.2, 2.45) * 1.5})`);
  } };

DRAWINGS.anyGear = { crop: [60, 36, 118, 84], d: 1.8, colors: [colors[2], ...colors.filter(([name]) => name !== 'White')],
  draw: () => `${shadow(113, 50)}${part('cord', `${path('M-6-3.500H-60V3.500H-6z', 'var(--k1)')}${rect(-10, -7, 18, 14, 'var(--k1)', 3)}${line('M-5-4v8M-1-4v8M3-4v8', '#fff', 1, 'opacity=".22"')}${rect(8, -5, 13, 10, '#c3c7ce', 1)}${rect(11, -2.500, 3, 2, '#7d828b')}${rect(11, 0.800, 3, 2, '#7d828b')}`)}
    ${rect(78, 46, 84, 66, 'var(--c2)', 9)}${rect(78, 44, 84, 63, 'var(--c1)', 9)}${path('M87 44h66q9 0 9 9v1.500q0-8-9-8H87q-9 0-9 8V53q0-9 9-9z', '#fff', 'opacity=".3"')}
    ${rect(162, 66, 5, 20, 'var(--k1)', 1.5)}${rect(71, 64, 8, 24, '#aeb2b9')}${[68, 72, 76, 80, 84].map((y) => rect(71, y, 8, 1, '#80848c')).join('')}
    ${path('M113.500 57.500v7M126.500 57.500v7', 'none', 'stroke="var(--k2)" stroke-width="4" stroke-linecap="round"')}${path('M107 65h26v6q0 10-10 11v6h-6v-6q-10-1-10-11z', 'var(--k2)', 'stroke="var(--k2)" stroke-width="2" stroke-linejoin="round"')}
    ${[0, 1, 2, 3, 4].map((i) => rect(100 + i * 9, 94, 4, 5, '#000', 1.5, 'opacity=".16"')).join('')}${dot(90, 56, 2, '#000', 'opacity=".28"')}${glow('led', 90, 56, 2, '#4fb4ff')}`,
  pose(p, t) {
    at(p.cord, `translate(${mix(mix(8, 40, q(t, 0.05, 0.55, out)), 58, q(t, 0.75, 1))} 75)`);
    op(p.cord, q(t, 0, 0.2));
    op(p.led, q(t, 1.15, 1.3) - bump(t, 1.4, 1.6));
  } };

export { DRAWINGS };
