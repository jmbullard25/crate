// The other side of what slides out, and how thick it is: what makes it a solid thing while it turns over, see solid() in media.js.
// Drawn plainly, from what the real ones have there: screws, contacts, the holes for the tape machine's spindles.
import { times } from './svg.js';

/** Thickness as a part of the width, as in real life. */
const THICK = {
  nes: 0.14, snes: 0.15, n64: 0.16, gameBoy: 0.135, gameBoyColor: 0.135, gameBoyAdvance: 0.12, ds: 0.115, ds3: 0.115, card: 0.15, switch2: 0.15, vita: 0.09,
  famicom: 0.15, superFamicom: 0.15, virtualBoy: 0.14, masterSystem: 0.15, gameGear: 0.14, neoGeo: 0.17, atari: 0.2, lynx: 0.06, jaguar: 0.17, cartridge: 0.16, intellivision: 0.22,
  huCard: 0.04, cassette: 0.12, dcc: 0.1, eightTrack: 0.2, miniDisc: 0.07, vhs: 0.24, betamax: 0.26, umd: 0.065, floppy: 0.04, floppy5: 0.015, reelToReel: 0.07,
};
export const thicknessOf = (medium) => THICK[medium] ?? 0.012; // a disc

const dark = (x, y, w, h, a, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#000" fill-opacity="${a}"/>`;
const screw = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" fill-opacity=".5"/><circle cx="${x}" cy="${y + r * 0.1}" r="${r * 0.6}" fill="#aaa598"/>`;
const hub = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" fill-opacity=".55"/><circle cx="${x}" cy="${y}" r="${r * 0.82}" fill="#e9e9e5"/><g stroke="#2a2a2e" stroke-width="${r * 0.2}">${times(3, (i) => `<path d="M${x - r * 0.62} ${y}h${r * 1.24}" transform="rotate(${i * 60} ${x} ${y})"/>`)}</g><circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="#17171a"/>`;
/** A part that lies deeper: its shadow at the top, light on its lower edge. */
const recess = (x, y, w, h, r, line) => `${dark(x, y, w, h, 0.1, r)}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="${line}"/><path d="M${x + r} ${y + h + line}h${w - 2 * r}" stroke="#fff" stroke-opacity=".28" stroke-width="${line}"/>`;
const contacts = (w, h, n, top, tall) => times(n, (i) => `<rect x="${w * (0.12 + (i * 0.76) / n)}" y="${h * top}" width="${(w * 0.5) / n}" height="${h * tall}" rx="${w * 0.006}" fill="#d9b765"/>`);

const cartridge = (w, h) => `${recess(w * 0.14, h * 0.13, w * 0.72, h * 0.58, w * 0.03, w * 0.008)}${dark(w * 0.12, h * 0.86, w * 0.76, h * 0.012, 0.3)}${screw(w * 0.07, h * 0.8, w * 0.026)}${screw(w * 0.93, h * 0.8, w * 0.026)}`;
const handheld = (w, h) => `${recess(w * 0.12, h * 0.22, w * 0.76, h * 0.56, w * 0.03, w * 0.01)}${screw(w * 0.5, h * 0.12, w * 0.034)}${dark(w * 0.1, h * 0.88, w * 0.8, h * 0.02, 0.28)}`;
const card = (n) => (w, h) => `${recess(w * 0.08, h * 0.74, w * 0.84, h * 0.2, w * 0.02, w * 0.008)}${contacts(w, h, n, 0.77, 0.14)}`;
const video = (w, h) => `${recess(w * 0.05, h * 0.035, w * 0.68, h * 0.93, w * 0.03, w * 0.012)}${hub(w * 0.36, h * 0.24, w * 0.12)}${hub(w * 0.36, h * 0.76, w * 0.12)}${dark(w * 0.77, 0, w * 0.015, h, 0.4)}
  ${[[0.11, 0.07], [0.67, 0.07], [0.11, 0.93], [0.67, 0.93], [0.39, 0.5]].map(([x, y]) => screw(w * x, h * y, w * 0.026)).join('')}`;
const metalHub = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#c3c7ce"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="${r * 0.08}"/><rect x="${x - r * 0.18}" y="${y - r * 0.18}" width="${r * 0.36}" height="${r * 0.36}" fill="#2a2a2e"/>`;

const BACKS = {
  gameBoy: handheld, gameBoyColor: handheld, gameBoyAdvance: handheld, virtualBoy: handheld, gameGear: handheld,
  ds: card(17), ds3: card(17), card: card(9), switch2: card(9), vita: card(9),
  lynx: (w, h) => recess(w * 0.08, h * 0.12, w * 0.84, h * 0.66, w * 0.02, w * 0.008),
  huCard: (w, h) => recess(w * 0.08, h * 0.06, w * 0.84, h * 0.6, w * 0.03, w * 0.008),
  vhs: video, betamax: video,
  eightTrack: (w, h) => `${recess(w * 0.08, h * 0.08, w * 0.84, h * 0.7, w * 0.03, w * 0.01)}${times(5, (i) => dark(w * 0.14, h * (0.16 + i * 0.13), w * 0.72, h * 0.012, 0.16))}`,
  dcc: (w, h) => `${recess(w * 0.05, h * 0.08, w * 0.9, h * 0.7, w * 0.02, w * 0.006)}${hub(w * 0.31, h * 0.5, w * 0.05)}${hub(w * 0.69, h * 0.5, w * 0.05)}`,
  miniDisc: (w, h) => `${recess(w * 0.05, h * 0.05, w * 0.9, h * 0.9, w * 0.03, w * 0.008)}<rect x="0" y="${h * 0.18}" width="${w * 0.25}" height="${h * 0.64}" rx="${w * 0.02}" fill="#c4cad0"/>${metalHub(w * 0.54, h * 0.5, w * 0.11)}`,
  floppy: (w, h) => `<rect x="${w * 0.21}" width="${w * 0.56}" height="${h * 0.33}" rx="${w * 0.016}" fill="#c6cad1"/><rect x="${w * 0.3}" y="${h * 0.04}" width="${w * 0.13}" height="${h * 0.25}" fill="#000" fill-opacity=".55"/>${metalHub(w * 0.5, h * 0.56, w * 0.14)}`,
  floppy5: (w, h) => `<circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.13}" fill="#3d342d"/><circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.1}" fill="#0d0d0f"/><rect x="${w * 0.45}" y="${h * 0.7}" width="${w * 0.1}" height="${h * 0.25}" rx="${w * 0.05}" fill="#4a3c31"/>${dark(0, h * 0.985, w, h * 0.015, 0.4)}`,
  umd: (w, h) => `<circle cx="${w / 2}" cy="${h / 2}" r="${w * 0.45}" fill="#000" fill-opacity=".12"/>${metalHub(w / 2, h / 2, w * 0.12)}<rect x="${w * 0.42}" y="${h * 0.66}" width="${w * 0.16}" height="${h * 0.26}" rx="${w * 0.03}" fill="#8f86ad"/>`,
};
/** How much of the left and right edge is missing at the top and the bottom, where the shell is narrower or round. */
const SIDES = { n64: [0.17, 0], nes: [0, 0.19], snes: [0.04, 0.02], famicom: [0, 0.13], masterSystem: [0, 0.04], intellivision: [0, 0.3], cartridge: [0.05, 0.11], umd: [0.48, 0.03], reelToReel: null };
const SAME = ['cassette', 'reelToReel', 'digitalGame']; // these look alike from both sides

/**
 * The parts that make a drawing solid: `back`, seen from behind; `shape`, all of it in black; `shell`, the color of its plastic; and `sides`, see SIDES.
 * null for a disc, which is round.
 */
export function solidParts(medium, html, color) {
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(html)?.map(Number) ?? [];
  if (!w) return null;
  // The first shape in each drawing is the whole of it.
  const outline = html.slice(html.indexOf('>') + 1).match(/<(?:path|rect|circle)[^>]*\/>/)[0];
  const shell = color ?? /fill="(#[0-9a-f]{6})"/.exec(outline)?.[1] ?? '#55565b';
  const of = (fill) => outline.replace(/ (fill|fill-opacity)="[^"]*"/g, '').replace('/>', ` fill="${fill}"/>`);
  const wrap = (inner) => `<svg viewBox="0 0 ${w} ${h}">${inner}</svg>`;
  return {
    shell,
    sides: medium in SIDES ? SIDES[medium] : [0.01, 0.01],
    shape: wrap(of('#000')),
    // Its outline is the other way around from there.
    back: SAME.includes(medium) ? html : wrap(`<g transform="matrix(-1 0 0 1 ${w} 0)">${of(shell)}</g>${(BACKS[medium] ?? cartridge)(w, h)}`),
  };
}

/** The playing side of a disc that has just one. The first PlayStation's were black. */
export const dataSide = (item, kind) => (kind === 'bluRay' || kind === 'uhd' ? 'blue' : item.format === 'videoGame' && /playstation( 1)?$|\bps ?(1|one)\b/i.test(item.artist) ? 'black' : 'silver');
