// The consoles and accessories to pick from when adding one: every drawing Crate has, by the name and console that lead to it (see hardware.js).
import { consoleChoices, consoleIn } from './barcode.js';
import { drawnAs, GENERIC, isAccessory } from './hardware.js';
import { quantity } from './model.js';

const FOR = { // by console, oldest first within a maker; '' is for more than one
  NES: ['NES Controller', 'NES Zapper', 'Power Glove', 'R.O.B.', 'Game Genie', 'QuickShot Python Joystick'],
  'Super Nintendo': ['Super Nintendo Controller', 'Super Scope', 'Super Game Boy'],
  'Super Famicom': ['Super Famicom Controller'],
  'Game Boy': ['Game Boy Camera', 'Game Boy Printer'],
  'Nintendo 64': ['Nintendo 64 Controller', 'Rumble Pak', 'Expansion Pak'],
  GameCube: ['GameCube Controller', 'WaveBird Controller', 'GameCube Memory Card', 'DK Bongos'],
  Wii: ['Wii Remote', 'Wii Nunchuk', 'Wii Classic Controller', 'Wii Wheel', 'Wii Balance Board', 'Wii to HDMI Adapter'],
  'Nintendo Switch': ['Joy-Con Pair', 'Switch Pro Controller'],
  'Nintendo Switch 2': ['Switch 2 Pro Controller'],
  PlayStation: ['DualShock Controller', 'PlayStation Memory Card'],
  'PlayStation 2': ['DualShock 2 Controller', 'PlayStation 2 Memory Card'],
  'PlayStation 3': ['DualShock 3 Controller', 'PlayStation Move'],
  'PlayStation 4': ['DualShock 4 Controller', 'PlayStation VR'],
  'PlayStation 5': ['DualSense Controller'],
  Xbox: ['Xbox Duke Controller', 'Xbox Controller S'],
  'Xbox 360': ['Xbox 360 Controller', 'Xbox 360 Kinect'],
  'Xbox One': ['Xbox One Controller'],
  'Xbox Series X': ['Xbox Series X Controller'],
  'Sega Master System': ['Master System Controller'],
  'Sega Genesis': ['Genesis 3-Button Controller', 'Genesis 6-Button Controller'],
  'Sega Saturn': ['Saturn Controller'],
  'Sega Dreamcast': ['Dreamcast Controller', 'Dreamcast VMU'],
  'Atari 2600': ['Atari CX40 Joystick'],
  '': ['Guitar Controller'],
};
const ALSO = { // what else people call a console
  NES: 'nintendo entertainment system', 'Super Nintendo': 'snes', 'Super Famicom': 'sfc', 'Nintendo 64': 'n64', GameCube: 'gc ngc nintendo', Wii: 'nintendo', 'Wii U': 'nintendo', 'Game Boy': 'gb gameboy nintendo', 'Game Boy Color': 'gbc gameboy nintendo', 'Game Boy Advance': 'gba gameboy nintendo',
  'Nintendo DS': 'nds', 'Virtual Boy': 'nintendo', Famicom: 'nintendo family computer', PlayStation: 'ps1 psx psone sony', 'PlayStation 2': 'ps2 sony', 'PlayStation 3': 'ps3 sony', 'PlayStation 4': 'ps4 sony', 'PlayStation 5': 'ps5 sony', 'PlayStation Vita': 'ps vita sony', PSP: 'playstation portable sony',
  Xbox: 'microsoft', 'Xbox 360': 'microsoft', 'Xbox One': 'microsoft', 'Xbox Series X': 'microsoft', 'Sega Genesis': 'mega drive megadrive', 'Atari 2600': 'vcs', 'TurboGrafx-16': 'pc engine turbografx16', 'Neo Geo': 'snk aes neogeo', '3DO': 'panasonic', Intellivision: 'mattel', 'Commodore 64': 'c64', PC: 'computer desktop',
};
const WORDS = [[/controller|remote|joy-con|joystick|nunchuk/i, 'controller gamepad pad joypad'], [/zapper|super scope/i, 'light gun lightgun'], [/r\.o\.b/i, 'rob robot'], [/vmu/i, 'visual memory unit card'], [/dualshock 3/i, 'sixaxis'],
  [/memory card/i, 'memorycard'], [/hdmi/i, 'converter cable'], [/guitar/i, 'hero rock band les paul'], [/bongos/i, 'donkey konga drums'], [/wavebird/i, 'wireless'], [/ vr$/i, 'psvr headset'], [/kinect/i, 'camera'], [/duke|controller s$/i, 'original']];

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const bits = (text) => plain(text).match(/[a-z0-9]+/g) ?? [];
/** One to pick: {part, title, console: the usual name or '', kind: its drawing, words: what finds it}. */
function entry(part, title, name) {
  const more = WORDS.filter(([re]) => part === 'accessory' && re.test(title)).map(([, words]) => words);
  const { kind } = drawnAs({ format: 'gameHardware', title, artist: name, vinylColor: '', hasArtwork: false });
  return { part, title, console: name, kind, words: [title, title.replace(/[-.\s]/g, ''), name, ALSO[name] ?? '', ...more].flatMap(bits) };
}

/** For everything without a drawing of its own. `any` is what makes an item one, see packHardwareColor in hardware.js. */
const ANY = Object.entries(GENERIC).map(([kind, title]) => ({ part: 'accessory', title, console: '', kind, any: title,
  words: bits(`${title} generic third party 3rd brand ${kind === 'anyPad' ? 'gamepad pad joypad joystick 8bitdo mobapad hori powera gamesir gulikit' : 'peripheral adapter converter cable charger dock hub'}`) }));

/** Everything there is to pick, as [{part, heading, entries}]: consoles by maker, then accessories by console. */
export const GEAR = [
  ...consoleChoices([]).map(([maker, names]) => ({ part: 'console', heading: maker, entries: names.map((name) => entry('console', name, name)) })),
  { part: 'accessory', heading: 'Any Brand', entries: ANY },
  ...Object.entries(FOR).map(([name, titles]) => ({ part: 'accessory', heading: name || 'Several Consoles', entries: titles.map((title) => entry('accessory', title, name)) })),
];

/** The groups to show: those of a part, or with something typed whatever fits it from both, that part first. */
export function findGear(part, query = '') {
  const typed = bits(query);
  if (!typed.length) return GEAR.filter((g) => g.part === part);
  const fits = ({ words }) => typed.every((t) => words.some((w) => w.startsWith(t)));
  return GEAR.map((g) => ({ ...g, entries: g.entries.filter(fits) })).filter((g) => g.entries.length).sort((a, b) => (b.part === part) - (a.part === part));
}

/** Which part something is in. */
export const partOf = (item) => (isAccessory(item) ? 'accessory' : 'console');
/** The one to pick that has this drawing, for its console if there are several. */
export function gearFor(kind, console = '') {
  const all = GEAR.flatMap((g) => g.entries).filter((e) => e.kind === kind), name = consoleIn(console)?.[0];
  return all.find((e) => e.console === name) ?? all[0] ?? null;
}

/** Which of your things have the same drawing, for the same console if both say one: whatever its color or exact name. */
export function likeIt({ title, artist }, items) {
  const probe = (i) => drawnAs({ ...i, format: 'gameHardware', hasArtwork: false })?.kind, on = (text) => consoleIn(text ?? '')?.[0] ?? '';
  const kind = title.trim() ? probe({ title, artist }) : 'other', name = on(artist);
  if (kind === 'other' || kind in GENERIC) return []; // the same drawing says nothing there
  return items.filter((i) => i.format === 'gameHardware' && !i.isWishlist && probe(i) === kind && (!name || !on(i.artist) || on(i.artist) === name));
}
/** How many of them that is, by copies. */
export const countOf = (items) => items.reduce((n, i) => n + quantity(i), 0);
