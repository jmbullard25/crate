// Games by name with the fronts and backs of their boxes, from the LaunchBox Games Database: people's own scans, free and without an account.
// Its list of games is far too large to look through here, so your own Crate server keeps the part that matters, see LaunchBox there.
import { consoleIn, consoleNamed, ownConsole } from './barcode.js';
import { FORMATS } from './model.js';
import { sync } from './sync.js';

/** What LaunchBox calls a console, where that isn't what Crate does. */
const NAMES = {
  NES: 'Nintendo Entertainment System', Famicom: 'Nintendo Entertainment System',
  'Super Nintendo': 'Super Nintendo Entertainment System', 'Super Famicom': 'Super Nintendo Entertainment System',
  GameCube: 'Nintendo GameCube', Wii: 'Nintendo Wii', 'Wii U': 'Nintendo Wii U', 'Virtual Boy': 'Nintendo Virtual Boy',
  'Game Boy': 'Nintendo Game Boy', 'Game Boy Color': 'Nintendo Game Boy Color', 'Game Boy Advance': 'Nintendo Game Boy Advance',
  PlayStation: 'Sony Playstation', 'PlayStation 2': 'Sony Playstation 2', 'PlayStation 3': 'Sony Playstation 3', 'PlayStation 4': 'Sony Playstation 4',
  'PlayStation 5': 'Sony Playstation 5', 'PlayStation Vita': 'Sony Playstation Vita', PSP: 'Sony PSP',
  Xbox: 'Microsoft Xbox', 'Xbox 360': 'Microsoft Xbox 360', 'Xbox One': 'Microsoft Xbox One', 'Xbox Series X': 'Microsoft Xbox Series X/S',
  'TurboGrafx-16': 'NEC TurboGrafx-16', 'Neo Geo': 'SNK Neo Geo AES', '3DO': '3DO Interactive Multiplayer', Intellivision: 'Mattel Intellivision', PC: 'Windows',
};
const usualName = (text) => (/^\s*(pc|windows)\s*$/i.test(text) ? 'PC' : consoleNamed(text) ?? consoleIn(text)?.[0] ?? text.trim());
export const launchBoxConsole = (text) => NAMES[usualName(text)] ?? usualName(text);
/** The other way around: what Crate calls one of theirs. */
export const consoleFrom = (name) => Object.keys(NAMES).find((own) => NAMES[own] === name) ?? consoleNamed(name) ?? name;

/**
 * Games that go by this, best first, as [{title, artist: the console as you spell it, year, maker, front: a picture's name or null, fit}],
 * or 'later' while the server is still getting the list. With `artist` only those for that console. A small misspelling is fine.
 */
export async function searchGames(text, artist = '', items = []) {
  const query = new URLSearchParams({ q: text.slice(0, 300), ...(artist.trim() && { console: launchBoxConsole(artist) }) });
  const { ready, games } = await (await sync.request(`games?${query}`)).json();
  if (!ready) return 'later';
  const spelled = new Map();
  const own = (name) => { if (!spelled.has(name)) spelled.set(name, artist.trim() || ownConsole(consoleFrom(name), items)); return spelled.get(name); };
  return yoursFirst(games.map(({ console, ...game }) => ({ ...game, artist: own(console) })), items);
}

/** Of games that fit equally well, those for the consoles you have games for come first. */
export function yoursFirst(games, items) {
  const yours = new Set(items.filter((i) => FORMATS[i.format].game).map((i) => i.artist.trim()));
  const out = [];
  for (let from = 0, to; from < games.length; from = to) {
    for (to = from + 1; to < games.length && games[to].fit === games[from].fit;) to++;
    const alike = games.slice(from, to);
    out.push(...alike.filter((g) => yours.has(g.artist)), ...alike.filter((g) => !yours.has(g.artist)));
  }
  return out;
}

/** The front of a box, for downloadCover. */
export const frontCover = ({ title, artist, front }) => ({ id: `lb-${front}`, thumb: `https://images.launchbox-app.com/${front}`, path: `box-backs/image/${front}`, source: 'LaunchBox', detail: [title, artist].filter(Boolean).join(' · ') });

const REGIONS = ['North America', 'United States', 'Canada', 'World', '', 'United Kingdom', 'Europe', 'Australia', 'Oceania'];
/** The American box, or the one that's most like it; the Japanese one for a console by its Japanese name. */
export function bestBack(backs, console = '') {
  const regions = /famicom/i.test(usualName(console)) ? ['Japan', ...REGIONS] : REGIONS;
  const rank = ({ region }) => (regions.includes(region) ? regions.indexOf(region) : regions.length);
  return backs.map((b, i) => ({ b, i })).sort((x, y) => rank(x.b) - rank(y.b) || !!x.b.redrawn - !!y.b.redrawn || x.i - y.i)[0]?.b ?? null;
}

/** The scan of the back as {blob}, null when there's none, or 'later' while the server is still getting the list. */
export async function findBack({ title, artist }) {
  if (!title.trim() || !artist.trim()) return null;
  const { ready, backs } = await (await sync.request(`box-backs?${new URLSearchParams({ title, console: launchBoxConsole(artist) })}`)).json();
  if (!ready) return 'later';
  const best = bestBack(backs, artist);
  return best && { blob: await (await sync.request(`box-backs/image/${best.file}`)).blob() };
}
