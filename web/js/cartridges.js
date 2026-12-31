// Game cartridges and cards, traced from photos of real ones: each drawing is in the photo's own pixels.
// The first shape is the whole shell in its usual color, which cart.js can change. Light and shade are see-through, so they suit any color.
import { short, sticker, svg, times } from './svg.js';

const dark = (d, a = 0.2) => `<path d="${d}" fill="#000" fill-opacity="${a}"/>`;
const light = (d, a = 0.16) => `<path d="${d}" fill="#fff" fill-opacity="${a}"/>`;
const line = (d, width, a = 0.35) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${a}" stroke-width="${width}"/>`;
const glint = (d, width, a = 0.3) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${a}" stroke-width="${width}"/>`;
/** A groove in the plastic: its shadow, and the light on the edge next to it. */
const groove = (d, width) => `${line(d, width, 0.42)}<g transform="translate(${width} ${width * 0.4})">${glint(d, width * 0.7, 0.28)}</g>`;
/** A label in its recess. `d` is its outline, and x, y, w, h the box around that. */
const label = (id, d, [x, y, w, h], of, rim = 5) => `<path d="${d}" fill="#000" fill-opacity=".3" stroke="#000" stroke-opacity=".3" stroke-width="${rim * 1.6}"/><g transform="translate(0 ${rim * 0.5})">${glint(d, rim * 0.8, 0.3)}</g>
  <clipPath id="label-${id}"><path d="${d}"/></clipPath><g clip-path="url(#label-${id})">${sticker(x, y, w, h, of)}</g>`;
const round = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
const arrow = (x, y, w, h, width) => `${dark(`M${x - w / 2} ${y}h${w}l${-w / 2} ${h}z`, 0.12)}${line(`M${x - w / 2} ${y}h${w}l${-w / 2} ${h}z`, width, 0.4)}${glint(`M${x + w / 2} ${y + width}l${-w / 2} ${h}`, width * 0.7, 0.3)}`;
const screw = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" fill-opacity=".55"/><circle cx="${x}" cy="${y + r * 0.1}" r="${r * 0.62}" fill="#b9b3a4"/><circle cx="${x}" cy="${y + r * 0.1}" r="${r * 0.24}" fill="#55524a"/>`;
const raised = (x, y, size, text, more = '') => `<g font-size="${size}" text-anchor="middle" ${more}><text x="${x}" y="${y + size * 0.05}" fill="#fff" fill-opacity=".28">${text}</text><text x="${x}" y="${y}" fill="#000" fill-opacity=".32">${text}</text></g>`;

export const CARTRIDGES = {
  nes: (of) => ({ w: 0.67, h: 0.75, out: 0.95, html: svg(567, 635, `<path d="M4 0h18v6h30V0h32v5h131V0h297v5h26V0h25a4 4 0 0 1 4 4v516h-33v111a4 4 0 0 1-4 4H37a4 4 0 0 1-4-4V520H0V4a4 4 0 0 1 4-4z" fill="#8e8f92"/>
    ${light('M0 0h567v4H0z', 0.25)}${dark('M0 514h33v6H0zM534 514h33v6h-33zM33 629h501v6H33z', 0.22)}${dark('M88 5h123v630H88z', 0.1)}${dark('M96 5h114v78H104a8 8 0 0 1-8-8z', 0.3)}
    ${times(4, (i) => glint(`M97 ${19 + i * 18.5}h113`, 3, 0.2))}${times(20, (i) => `${light(`M90 ${95 + i * 23.8}h120v12H90z`, 0.13)}${dark(`M90 ${107 + i * 23.8}h120v5H90z`, 0.36)}`)}
    ${line(round(90, 573, 121, 60, 8), 2.500, 0.35)}${light(round(91, 574, 119, 58, 8), 0.08)}${groove('M88 5V633', 2.500)}${groove('M211 0V633', 3)}
    ${line('M497 0V424a10 10 0 0 1-10 10H237a10 10 0 0 1-10-10V0', 3, 0.3)}${glint('M499 0V426a10 10 0 0 1-10 10H237', 2, 0.25)}${line('M497 434V5', 2, 0.2)}
    ${label('nes', 'M233 3h258v416a8 8 0 0 1-8 8H241a8 8 0 0 1-8-8z', [233, 3, 258, 424], of, 2)}${arrow(284, 472, 48, 44, 2.500)}`) }),

  snes: (of) => ({ w: 1, h: 0.65, out: 0.86, html: svg(890, 575, `<path d="M148 6a6 6 0 0 1 6-6h582a6 6 0 0 1 6 6v16h136a10 10 0 0 1 10 10l2 526a10 10 0 0 1-10 10H742v7H148v-7H10a10 10 0 0 1-10-10l2-526a10 10 0 0 1 10-10h136z" fill="#a9a7ae"/>
    ${dark('M0 22h148v546H0zM742 22h148v546H742z', 0.07)}${times(5, (i) => groove(`M2 ${108 + i * 93}h146M742 ${108 + i * 93}h146`, 4))}${light('M12 22h136v5H8zM742 22h136l6 5H742z', 0.3)}
    ${dark('M132 22h16v546h-16z', 0.2)}${light('M148 6h9v569h-9z', 0.3)}${dark('M733 6h9v569h-9z', 0.22)}${dark('M742 22h8v546h-8z', 0.15)}
    ${dark('M172 575V362a22 22 0 0 1 22-22h502a22 22 0 0 1 22 22v213z', 0.12)}${line('M172 575V362a22 22 0 0 1 22-22h502a22 22 0 0 1 22 22v213', 5, 0.28)}${glint('M184 575V366a14 14 0 0 1 14-14', 3, 0.16)}
    <linearGradient id="snes-dent" x2="0" y2="1"><stop stop-color="#000" stop-opacity=".4"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient><path d="M366 344h14l-6 160zM524 344h12l-2 160z" fill="url(#snes-dent)"/>${dark('M380 344h144v231H380z', 0.05)}
    ${label('snes', 'M178 3h534v223a14 14 0 0 1-14 14H192a14 14 0 0 1-14-14z', [178, 3, 534, 237], of, 4)}${screw(76, 520, 17)}${screw(814, 520, 17)}`) }),

  n64: (of) => ({ w: 0.92, h: 0.635, out: 0.9, html: svg(1327, 930, `<path d="M0 168q2-24 28-34Q140 88 245 62 450 0 663.500 0T1082 62q105 26 217 72 26 10 28 34v732a30 30 0 0 1-30 30h-212v-14H242v14H30a30 30 0 0 1-30-30z" fill="#8f9094"/>
    ${dark('M0 168q2-24 28-34Q140 88 245 62V930H30a30 30 0 0 1-30-30zM1082 62q105 26 217 72 26 10 28 34v732a30 30 0 0 1-30 30h-215z', 0.05)}${glint('M5 172q2-22 26-32Q140 95 245 69 450 7 663.500 7T1082 69q105 26 214 71 24 10 26 32', 10, 0.32)}
    ${dark('M0 846h245v84H30a30 30 0 0 1-30-30zM1082 846h245v54a30 30 0 0 1-30 30h-215zM245 880h837v36H245z', 0.07)}${groove('M245 62V930', 9)}${groove('M1082 62V930', 9)}
    ${groove('M0 640l46 18q38 14 38 46v226', 7)}${groove('M1327 640l-46 18q-38 14-38 46v226', 7)}
    ${label('n64', 'M364 100Q510 66 663.500 66T963 100q40 9 40 46v680a30 30 0 0 1-30 30H354a30 30 0 0 1-30-30V146q0-37 40-46z', [324, 66, 679, 790], of, 10)}`) }),

  // Handheld games are drawn larger than life next to their box, to be seen at all.
  gameBoy: (of) => ({ w: 0.47, h: 0.53, out: 1.04, html: svg(350, 395, `<path d="M8 0h298a6 6 0 0 1 6 6v12h28a6 6 0 0 1 6 6v141h4v224a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V165H0V8a8 8 0 0 1 8-8z" fill="#b1a9ae"/>
    ${light('M8 0h298l5 4H3z', 0.35)}${light('M313 18h28l4 4h-32z', 0.3)}${dark('M2 388h346v7H2z', 0.16)}${dark('M340 165h10v224h-10z', 0.16)}${dark('M0 163h5v3H0zM342 163h8v3h-8z', 0.35)}
    ${times(5, (i) => { // up to the round ends of the name's plate
      const y = 34 + i * 11.5, end = 72 - Math.sqrt(37 ** 2 - (y + 3 - 61) ** 2);
      return `${dark(`M0 ${y}h${end}v4.500H0zM${348 - end} ${y}H346v4.500H${348 - end}z`, 0.34)}${light(`M0 ${y + 4.5}h${end}v2.500H0zM${348 - end} ${y + 4.5}H346v2.500H${348 - end}z`, 0.25)}`;
    })}
    ${dark(round(38, 24, 272, 74, 37), 0.07)}${line(round(38, 24, 272, 74, 37), 2.500, 0.3)}${glint('M60 97q-16-6-20-26M290 97q16-6 18-26M75 98h198', 2, 0.35)}
    ${raised(174, 70, 24, '<tspan font-weight="800" font-size="19">Nintendo</tspan><tspan dx="3" letter-spacing="-.4">GAME BOY</tspan>')}
    ${label('gb', round(43, 115, 262, 230, 9), [43, 115, 262, 230], { ...of, src: null, tint: '#c3c5ca' }, 3)}${sticker(68, 115, 212, 230, of)}${arrow(175, 356, 56, 27, 2.500)}`) }),

  gameBoyColor: (of) => ({ w: 0.47, h: 0.53, out: 1.04, html: svg(343, 392, `<path d="M16 7Q170-6 327 7a16 16 0 0 1 16 16v361a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V23A16 16 0 0 1 16 7z" fill="#7b7c85"/>
    ${glint('M4 24A14 14 0 0 1 17 10Q170-3 326 10a14 14 0 0 1 13 14', 5, 0.55)}${line('M14 392V34a10 10 0 0 1 10-10h295a10 10 0 0 1 10 10v358', 3, 0.22)}${glint('M9 392V30M334 392V30', 3, 0.3)}
    ${times(6, (i) => `${dark(`M0 ${44 + i * 9.5}h7v5H0zM336 ${44 + i * 9.5}h7v5h-7z`, 0.35)}`)}${light('M44 34h256q-12 42 0 84H44q12-42 0-84z', 0.16)}${line('M44 34q12 42 0 84h256q-12-42 0-84', 3, 0.32)}${glint('M52 119h240', 2.500, 0.45)}
    ${raised(172, 76, 25, 'GAME BOY COLOR', 'letter-spacing="-.3"')}${line('M84 98h176', 2.500, 0.25)}${glint('M84 101h176', 2, 0.4)}
    ${label('gbc', round(44, 134, 256, 226, 9), [44, 134, 256, 226], { ...of, src: null, tint: '#c3c5ca' }, 2)}${sticker(69, 134, 204, 226, of)}${arrow(172, 368, 44, 16, 2)}`) }),

  gameBoyAdvance: (of) => ({ w: 0.6, h: 0.365, out: 1.02, html: svg(373, 227, `<path d="M16 2Q186-3 357 2a16 16 0 0 1 16 16v23a4 4 0 0 1-4 4h-5v176a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6V45H4a4 4 0 0 1-4-4V18A16 16 0 0 1 16 2z" fill="#55565b"/>
    ${glint('M3 20A14 14 0 0 1 17 5Q186 0 356 5a14 14 0 0 1 14 15', 4, 0.3)}${dark('M0 38h14v7H4a4 4 0 0 1-4-4zM359 38h14v3a4 4 0 0 1-4 4h-10z', 0.35)}${line('M14 45V227M359 45V227', 2.500, 0.3)}${dark('M9 219h355v2a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6z', 0.25)}
    ${dark('M52 41Q100 13 186.500 13T321 41Q260 25 186.500 25T52 41z', 0.5)}${glint('M52 42Q110 26 186.500 26T321 42', 2, 0.32)}${raised(186, 41, 13, 'GAME BOY ADVANCE', 'font-weight="700" letter-spacing=".6"')}
    ${label('gba', round(50, 50, 273, 140, 8), [50, 50, 273, 140], of, 3)}${arrow(186, 199, 66, 14, 2)}`) }),

  ds: (of) => ({ w: 0.36, h: 0.38, out: 1.06, html: svg(308, 327, `<path d="M8 0h292a8 8 0 0 1 8 8v311a8 8 0 0 1-8 8H24a24 24 0 0 1-24-24V8a8 8 0 0 1 8-8z" fill="#4b4c54"/>
    ${glint('M3 290V10a7 7 0 0 1 7-7h288', 4, 0.25)}${line('M4 285V302a20 20 0 0 0 20 20H304V300', 3, 0.5)}${label('ds', 'M33 22h241a8 8 0 0 1 8 8v259a8 8 0 0 1-8 8H50L25 273V30a8 8 0 0 1 8-8z', [25, 22, 257, 275], { ...of, src: null, tint: '#f7f7f6' }, 5)}
    <text x="153" y="58" font-size="25" fill="#26272b" text-anchor="middle"><tspan font-size="17" letter-spacing="1">NINTENDO</tspan><tspan dx="4" font-weight="800">DS</tspan></text>${sticker(37, 74, 233, 192, of)}${arrow(157, 304, 34, 14, 2.500)}`) }),

  ds3: (of) => ({ w: 0.376, h: 0.377, out: 1.04, html: svg(322, 323, `<path d="M8 0h306a8 8 0 0 1 8 8v44a10 10 0 0 1-10 10h-8v253a8 8 0 0 1-8 8H24a24 24 0 0 1-24-24V8a8 8 0 0 1 8-8z" fill="#e6e6e8"/>${line('M8 1h306a7 7 0 0 1 7 7v44a9 9 0 0 1-9 9h-9v253a8 8 0 0 1-8 8H24A23 23 0 0 1 1 298V8a7 7 0 0 1 7-7z', 2, 0.2)}
    ${dark('M304 62h8a10 10 0 0 0 10-10v-5a8 8 0 0 1-8 8h-10z', 0.2)}${line('M4 277V297a22 22 0 0 0 22 22H300V277', 3, 0.35)}${line(round(1.5, 1.5, 319, 60, 7), 1.5, 0.1)}${label('ds3', 'M34 27h234a8 8 0 0 1 8 8v255a8 8 0 0 1-8 8H50L26 274V35a8 8 0 0 1 8-8z', [26, 27, 250, 271], { ...of, src: null, tint: '#fbfbfa' }, 2.500)}
    <text x="151" y="62" font-size="25" fill="#26272b" text-anchor="middle"><tspan font-size="17" letter-spacing="1">NINTENDO</tspan><tspan dx="4" font-weight="800" fill="#cf3b2c">3</tspan><tspan font-weight="800">DS</tspan></text>${sticker(38, 78, 226, 190, of)}`) }),

  card: (of) => switchCard(of, '#33343a', 'switch'),
  switch2: (of) => switchCard(of, '#d2342f', 'switch2'),

  vita: (of) => ({ w: 0.27, h: 0.37, out: 1.1, html: svg(220, 300, `<path d="M12 6Q110-6 208 6a12 12 0 0 1 12 12v270a12 12 0 0 1-12 12H36L0 272V18A12 12 0 0 1 12 6z" fill="#2b2d33"/>${glint('M3 262V19A12 12 0 0 1 13 9Q110-3 207 9a12 12 0 0 1 10 10', 3, 0.3)}
    ${label('vita', round(20, 26, 180, 216, 5), [20, 26, 180, 216], { ...of, src: null, tint: '#1f56b5' }, 3)}<text x="110" y="52" font-size="23" font-weight="600" fill="#fff" text-anchor="middle" letter-spacing="1">PSVITA</text>${sticker(20, 62, 180, 180, of)}${arrow(110, 262, 44, 18, 2.500)}`) }),

  famicom: (of) => ({ w: 0.8, h: 0.52, out: 0.95, html: svg(545, 352, `<path d="M18 0h509a8 8 0 0 1 8 7l10 290a8 8 0 0 1-8 8h-23v41a6 6 0 0 1-6 6H37a6 6 0 0 1-6-6v-41H8a8 8 0 0 1-8-8L10 7a8 8 0 0 1 8-7z" fill="#c33b34"/>
    ${light('M18 0h509a8 8 0 0 1 8 7l-18 12H28L10 7a8 8 0 0 1 8-7z', 0.2)}${dark('M535 7l10 290-20-14-8-264z', 0.2)}${light('M10 7L0 297l20-14 8-264z', 0.12)}${dark('M0 297l20-14h505l20 14a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z', 0.1)}${dark('M31 305h483v7H31z', 0.2)}${dark('M31 344h483v2a6 6 0 0 1-6 6H37a6 6 0 0 1-6-6z', 0.18)}
    ${label('fc', round(38, 32, 469, 232, 6), [38, 32, 469, 232], of, 3)}`) }),

  superFamicom: (of) => ({ w: 0.86, h: 0.585, out: 0.92, html: svg(597, 412, `<path d="M22 0h553a22 22 0 0 1 22 22v372a18 18 0 0 1-18 18H18a18 18 0 0 1-18-18V22A22 22 0 0 1 22 0z" fill="#bcbec3"/>${glint('M3 24A20 20 0 0 1 23 3H574a20 20 0 0 1 20 21', 5, 0.5)}
    ${times(4, (i) => dark(`M0 ${35 + i * 24}h18a4 4 0 0 1 0 8H0zM597 ${35 + i * 24}h-18a4 4 0 0 0 0 8h18z`, 0.4))}${groove('M101 3V412', 3)}${groove('M503 3V412', 3)}${dark('M0 398h597a18 18 0 0 1-18 14H18a18 18 0 0 1-18-14z', 0.14)}
    ${label('sfc', round(57, 28, 495, 175, 14), [57, 28, 495, 175], of, 3)}${dark(round(131, 254, 344, 40, 20), 0.14)}${line(round(131, 254, 344, 40, 20), 3, 0.28)}${light(round(143, 263, 320, 24, 12), 0.35)}${line('M150 270h305M148 276h309M150 282h305', 1.5, 0.22)}${dark('M243 260h118v30H243z', 0.1)}${screw(38, 386, 11)}${screw(559, 386, 11)}`) }),

  virtualBoy: (of) => ({ w: 0.55, h: 0.5, out: 1, html: svg(190, 174, `<path d="M10 0h170a10 10 0 0 1 10 10v154a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10V10A10 10 0 0 1 10 0z" fill="#b5b1b6"/>${dark('M0 146h190v18a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10z', 0.62)}${glint('M2 12A9 9 0 0 1 11 2h168a9 9 0 0 1 9 10', 2.500, 0.5)}
    ${groove('M15 12V146', 1.5)}${groove('M174 12V146', 1.5)}${label('vb', round(28, 13, 134, 106, 4), [28, 13, 134, 106], of, 1.8)}${arrow(95, 128, 16, 8, 1.200)}`) }),

  masterSystem: (of) => ({ w: 0.62, h: 0.4, out: 0.98, html: svg(540, 345, `<path d="M8 0h524a8 8 0 0 1 8 8v319a6 6 0 0 1-6 6h-26v12H32v-12H6a6 6 0 0 1-6-6V8a8 8 0 0 1 8-8z" fill="#2a2a2e"/>${glint('M3 330V9a6 6 0 0 1 6-6h522', 3, 0.2)}
    ${label('sms', round(16, 9, 508, 62, 3), [16, 9, 508, 62], { ...of, src: null, tint: '#cf3f3c' }, 3)}<path d="${times(27, (i) => `M${16 + i * 19.500} 9v62`)}${times(3, (i) => `M16 ${25 + i * 16}h508`)}" stroke="#000" stroke-opacity=".5" stroke-width="1.5"/>
    <text x="32" y="51" font-family="Georgia, serif" font-size="34" fill="#fff">${short(of.item.title, 22)}</text>${times(3, (i) => groove(`M0 ${84 + i * 12}h540`, 4))}${light('M0 118h540v12H0z', 0.05)}${glint('M0 326h540', 5, 0.3)}`) }),

  gameGear: (of) => ({ w: 0.52, h: 0.5, out: 1.02, html: svg(452, 432, `<path d="M20 0h412a10 10 0 0 1 10 9l6 154h-6l10 260a8 8 0 0 1-8 9H8a8 8 0 0 1-8-9l10-260H4L10 9A10 10 0 0 1 20 0z" fill="#2b2b30"/>${glint('M14 12a8 8 0 0 1 8-8h408a8 8 0 0 1 8 8', 5, 0.3)}
    ${light('M5 163L10 36h432l5 127h-22q-6 0-6-8V98q0-56-52-56H85q-52 0-52 56v57q0 8-6 8z', 0.09)}${line('M4 165h24q8 0 8-10V98q0-52 50-52h280q50 0 50 52v57q0 10 8 10h24', 5, 0.55)}${times(2, (i) => groove(`M118 ${51 + i * 10}h214`, 4))}
    ${label('gg', 'M92 77h276q48 0 48 48v204q0 6-6 6H50q-6 0-6-6V125q0-48 48-48z', [44, 77, 372, 258], of, 3)}${line(round(140, 356, 172, 50, 25), 3, 0.55)}${light(round(140, 356, 172, 50, 25), 0.05)}${raised(226, 393, 34, 'SEGA', 'font-weight="800" letter-spacing="1"')}`) }),

  neoGeo: (of) => ({ w: 0.86, h: 0.66, out: 0.88, html: svg(760, 584, `<path d="M20 8h70q20 0 34 14 10 8 24 4l30-20q8-6 20-6h364q12 0 20 6l30 20q14 4 24-4 14-14 34-14h70a20 20 0 0 1 20 20v526a30 30 0 0 1-30 30H30a30 30 0 0 1-30-30V28A20 20 0 0 1 20 8z" fill="#232327"/>
    ${glint('M4 30A18 18 0 0 1 22 12h66q20 0 34 14 12 8 26 4l32-20q8-6 18-6h364q10 0 18 6l32 20q14 4 26-4 14-14 34-14h66a18 18 0 0 1 18 18', 6, 0.3)}${times(8, (i) => line(`M0 ${452 + i * 15}h760`, 5, 0.6))}${times(8, (i) => glint(`M0 ${457 + i * 15}h760`, 2, 0.12))}${line('M380 446V570M96 446V570M664 446V570', 5, 0.6)}
    ${label('aes', 'M176 6h408v300a6 6 0 0 1-6 6H182a6 6 0 0 1-6-6z', [176, 6, 408, 306], of, 3)}`) }),

  atari: (of) => ({ w: 0.51, h: 0.62, out: 0.97, html: svg(355, 432, `<path d="M8 0h339a8 8 0 0 1 8 8v416a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill="#26262a"/>${glint('M3 424V10a7 7 0 0 1 7-7h335', 4, 0.22)}${dark('M347 8h8v416a8 8 0 0 1-8 8z', 0.4)}
    ${label('2600', round(24, 20, 307, 386, 6), [24, 20, 307, 386], of, 6)}`) }),

  lynx: (of) => ({ w: 0.5, h: 0.5, out: 1.02, html: svg(440, 432, `<path d="M16 6Q220-6 424 6a12 12 0 0 1 12 12l4 402a12 12 0 0 1-12 12H12A12 12 0 0 1 0 420L4 18A12 12 0 0 1 16 6z" fill="#4c4f58"/>${light('M6 20Q220 2 434 20v44Q220 48 6 64z', 0.1)}${line('M4 84Q220 74 436 84', 4, 0.4)}
    ${label('lynx', 'M4 90h432v276H4z', [4, 90, 432, 276], of, 2)}<g fill="#c9a45c">${times(34, (i) => `<rect x="${14 + i * 12.2}" y="374" width="8" height="40"/>`)}</g>${dark('M0 416h440v4a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12z', 0.25)}`) }),

  jaguar: (of) => ({ w: 0.66, h: 0.56, out: 0.96, html: svg(560, 476, `<path d="M36 0h488a36 36 0 0 1 36 36v20a36 36 0 0 1-24 34v372a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14V90A36 36 0 0 1 0 56V36A36 36 0 0 1 36 0z" fill="#2a2a2e"/>${light(round(10, 8, 540, 26, 13), 0.16)}${dark('M0 60q4 32 36 32h488q32 0 36-32v-4q-6 22-36 22H36Q6 78 0 56z', 0.4)}${line('M24 96h512', 6, 0.6)}
    ${label('jaguar', round(34, 112, 492, 238, 4), [34, 112, 492, 238], of, 4)}${times(9, (i) => `${line(`M24 ${368 + i * 11.500}h512`, 4, 0.5)}${glint(`M24 ${371.500 + i * 11.500}h512`, 1.500, 0.12)}`)}`) }),
};

function switchCard(of, color, id) {
  return { w: 0.27, h: 0.39, out: 1.12, html: svg(127, 184, `<path d="M12 0h103a12 12 0 0 1 12 12v160a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12V12A12 12 0 0 1 12 0z" fill="${color}"/>${glint('M1.500 170V13A11.500 11.500 0 0 1 13 1.500h101a11.500 11.500 0 0 1 11.500 11.500', 1.800, 0.3)}${dark(round(35, 6, 57, 5, 2.500), 0.55)}
    ${label(id, round(10, 16, 107, 154, 4), [10, 16, 107, 154], { ...of, src: null, tint: '#e60012' }, 1.800)}<g fill="none" stroke="#fff" stroke-width="1.700"><path d="M31 27h-3.500a4.500 4.500 0 0 0-4.500 4.500v8a4.500 4.500 0 0 0 4.500 4.500H31z"/></g><path d="M33.500 26h3.500a5.500 5.500 0 0 1 5.500 5.500v8a5.500 5.500 0 0 1-5.500 5.500h-3.500z" fill="#fff"/>
    <text x="47" y="34" font-size="8" fill="#fff" letter-spacing=".9">NINTENDO</text><text x="47" y="45" font-size="12.500" font-weight="800" fill="#fff">SWITCH${id === 'switch2' ? ' 2' : ''}</text>${sticker(10, 53, 107, 117, of)}${arrow(63.5, 173.500, 20, 7, 1.200)}`) };
}
