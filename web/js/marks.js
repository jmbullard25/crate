// The small line drawing beside an open item's title: the outline of what it's on, such as an NES cartridge, a record or a disc.
import { isAccessory } from './hardware.js';
import { mediumOf } from './media.js';

// 24×24, drawn with the color of the text. What looks the same as an outline shares one.
const ROUND = (r, hole, arcs) => `<circle cx="12" cy="12" r="${r}"/><circle cx="12" cy="12" r="${hole}"/>${arcs}`;
const DISC = ROUND(9.2, 2.4, '<path d="M12 5.400a6.600 6.600 0 0 1 6.600 6.600"/>');
const GAME_BOY = '<path d="M5 3h12.500v1.800H19V21H5z"/><path d="M7.800 9h8.400v8.500H7.800zM8 6h6"/>';
const CARD = '<path d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M8.500 6.500h7v9h-7zM9.500 18.300h5"/>';
const SMALL = '<path d="M5 4h14v12.500l-1 1V20H6v-2.500l-1-1z"/><path d="M7.500 7h9v7h-9z"/>';
const WIDE = '<path d="M2.800 6h18.400l.5 12H2.300z"/><path d="M6 8.500h12V14H6zM7 16.300h10"/>';
const TALL = '<path d="M5.500 3h13v18h-13z"/><path d="M8 5.500h8V14H8zM8 17h8"/>';

const MARKS = {
  nes: '<path d="M3.500 3h17v15H18v3H3.500z"/><path d="M10.500 3v11.500h7V3M6 6h2M6 9h2M6 12h2M6 15h2"/>',
  snes: '<path d="M2.500 6h19v12.500h-4V17h-11v1.500h-4z"/><path d="M7.500 6v6.500h9V6"/>',
  superFamicom: '<path d="M4.500 6h15a2 2 0 0 1 2 2v10.500h-4V17h-11v1.500h-4V8a2 2 0 0 1 2-2z"/><path d="M7 8.500h10v5H7z"/>',
  n64: '<path d="M3 19.500V10c0-3 4-5 9-5s9 2 9 5v9.500h-3.500v-1.200h-11v1.200z"/><path d="M8.300 9h7.400v6.500H8.300z"/>',
  gameBoy: GAME_BOY, gameBoyColor: GAME_BOY,
  gameBoyAdvance: '<path d="M3 6.500q9-2 18 0v4h-1V18H4v-7.500H3z"/><path d="M7 10h10v5.500H7z"/>',
  ds: SMALL, ds3: SMALL, gameGear: SMALL, virtualBoy: SMALL, lynx: SMALL,
  card: CARD, switch2: CARD, vita: CARD, huCard: CARD,
  famicom: WIDE, masterSystem: WIDE, neoGeo: WIDE, intellivision: WIDE,
  atari: TALL, eightTrack: TALL,
  jaguar: '<path d="M5 5h14a2 2 0 0 1 2 2v11.500H3V7a2 2 0 0 1 2-2z"/><path d="M6.500 8h11v6h-11zM6.500 16.300h11"/>',
  cartridge: '<path d="M3.500 7q0-2 2-2h13q2 0 2 2v9l-2 3h-13l-2-3z"/><path d="M7 5v7.500h10V5M7.500 16h9"/>',
  disc: DISC, cd: DISC, dvd: DISC, hdDVD: DISC, bluRay: DISC, uhd: DISC, laserDisc: DISC,
  miniDVD: ROUND(7.2, 2.2, '<path d="M12 7.200a4.800 4.800 0 0 1 4.800 4.800"/>'),
  umd: '<path d="M12 3.500a8.500 8.500 0 0 1 8.500 8.500v7a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 19v-7A8.500 8.500 0 0 1 12 3.500z"/><circle cx="12" cy="12" r="5.800"/><circle cx="12" cy="12" r="1.500"/>',
  vinyl: ROUND(9.2, 3.4, '<circle cx="12" cy="12" r=".7" fill="currentColor"/><path d="M12 5.600a6.400 6.400 0 0 1 6.400 6.400M12 18.400A6.400 6.400 0 0 1 5.600 12"/>'),
  reelToReel: ROUND(9.2, 1.6, '<circle cx="12" cy="6.700" r="2"/><circle cx="16.600" cy="14.700" r="2"/><circle cx="7.400" cy="14.700" r="2"/>'),
  miniDisc: '<path d="M4.500 4h15a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><circle cx="10.800" cy="12" r="5"/><circle cx="10.800" cy="12" r="1.300"/><path d="M17.500 8v8"/>',
  cassette: '<rect x="2.500" y="5.500" width="19" height="13" rx="1.800"/><circle cx="8.300" cy="11" r="1.900"/><circle cx="15.700" cy="11" r="1.900"/><path d="M6.500 18.500l1.300-3h8.400l1.300 3"/>',
  dcc: '<rect x="2.500" y="5.500" width="19" height="13" rx="1.800"/><path d="M5.500 8.300h13v5h-13zM7.500 16h9"/>',
  vhs: '<rect x="2" y="6" width="20" height="12" rx="1.200"/><circle cx="6.800" cy="11.500" r="2"/><circle cx="17.200" cy="11.500" r="2"/><path d="M10.500 9h3v5h-3zM2 16h20"/>',
  betamax: '<rect x="3.500" y="6" width="17" height="12" rx="1.200"/><path d="M6.500 8.500h6.500v5H6.500zM3.500 16h17"/>',
  floppy: '<path d="M4 3.500h14.500L20.500 5.500v15h-17v-17z"/><path d="M7.500 3.500V9h8V3.500M6.500 20.500v-7.500h11v7.500M13 5v2.500"/>',
  floppy5: '<path d="M3.500 3.500h17v17h-17z"/><circle cx="12" cy="11" r="2.600"/><path d="M12 15.500v3"/>',
  digitalGame: '<rect x="4" y="3.500" width="16" height="17" rx="2.500"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
  console: '<path d="M4 9.500h16l1.500 8h-19z"/><path d="M8.500 9.500v-4h7v4M6.500 14h3M14.500 14h3"/>',
  accessory: '<path d="M7.500 7h9a4.500 4.500 0 0 1 4.400 5.400l-.9 4.300a2.400 2.400 0 0 1-4.300 1L14 15.500h-4l-1.700 2.200a2.400 2.400 0 0 1-4.300-1l-.9-4.300A4.500 4.500 0 0 1 7.500 7z"/><path d="M8 9.800v3.400M6.300 11.500h3.400"/><circle cx="15.800" cy="11.500" r="1.100"/>',
  other: '<path d="M3.500 7.500 12 3l8.500 4.500v9L12 21l-8.500-4.500z"/><path d="M3.500 7.500 12 12l8.500-4.500M12 12v9"/>',
};

/** Which drawing an item gets. */
export const markName = (item) => (item.format === 'gameHardware' ? (isAccessory(item) ? 'accessory' : 'console') : item.format === 'other' ? 'other' : mediumOf(item));
export const hasMark = (name) => Object.hasOwn(MARKS, name);
export const markOf = (item) => `<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MARKS[markName(item)] ?? MARKS.other}</svg>`;
