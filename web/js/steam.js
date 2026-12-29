// The Steam library: which games you own and for how long you've played them, through your own Crate server (Steam
// doesn't answer web pages, and asks for a key). Steam tells no app which DLC you own. It only shows that to you, on a
// page of its own, so that list is pasted in; it's read here and only the numbers in it go to your server.
import { dlcList, isDigital, newItem, sameName } from './model.js';
import { sync } from './sync.js';

const ask = async (path) => (await sync.request(path)).json();
let connected = null; // null until asked

export const steam = {
  /** null when the server is too old to know Steam. */
  async connected() {
    if (connected == null) {
      try { ({ connected } = await ask('steam')); } catch (e) { if (e.status === 404) return null; throw e; }
    }
    return connected;
  },
  async connect(key, profile) {
    ({ connected } = await (await sync.request('steam', { method: 'PUT', body: JSON.stringify({ key, profile }) })).json());
  },
  async disconnect() {
    ({ connected } = await (await sync.request('steam', { method: 'DELETE' })).json());
  },
  games: async () => (await ask('steam/games')).games,
  /** Map of id -> {id, name, type: 'game' | 'dlc' | 'other', parent, year}. Things Steam no longer describes are missing. */
  async describe(ids, progress = () => {}) {
    const found = new Map();
    for (let n = 0; n < ids.length; n += 100) {
      const { apps } = await ask(`steam/apps?ids=${ids.slice(n, n + 100).join()}`);
      for (const a of apps) found.set(a.id, a);
      progress(Math.min(ids.length, n + 100), ids.length);
    }
    return found;
  },
  cover: async (id) => (await sync.request(`steam/cover/${id}`)).blob(),
};

/** What importing would do: {items: new ones, changes: id -> fields}. Anything you've edited in Crate stays, except hours. */
export function planGames(games, about, existing, { unplayed = true } = {}) {
  const bySteam = new Map(existing.filter((i) => i.steamID).map((i) => [i.steamID, i]));
  const byHand = existing.filter((i) => !i.steamID && isDigital(i.format) && /^(pc|steam|steam deck|windows|mac|linux)?$/i.test(i.artist.trim()));
  const items = [], changes = new Map();
  for (const g of games) {
    const app = about.get(g.id);
    const name = g.name || app?.name;
    if (!name || (app && app.type !== 'game')) continue; // tools, soundtracks and videos
    const mine = bySteam.get(g.id) ?? byHand.find((i) => !changes.has(i.id) && sameName(i.title, name));
    if (mine) {
      const next = { steamID: g.id, playMinutes: g.minutes, isWishlist: false }; // on the wishlist: you've bought it since
      const different = Object.fromEntries(Object.entries(next).filter(([k, v]) => mine[k] !== v));
      if (Object.keys(different).length) changes.set(mine.id, different);
    } else if (unplayed || g.minutes) {
      items.push(newItem({ title: name, artist: 'PC', format: 'digitalGame', year: app?.year, steamID: g.id, playMinutes: g.minutes }));
    }
  }
  return { items, changes };
}

/** The numbers of everything you own, from the text of Steam's own page. Throws with what to do when it isn't that. */
export function readOwned(text) {
  const [, list] = text.match(/"rgOwnedApps"\s*:\s*\[([\d,\s]*)\]/) ?? [];
  if (list == null) throw new Error('That isn’t the whole page. Select all of it, copy, and paste again.');
  const ids = [...new Set(list.split(',').map(Number).filter((n) => n > 0))];
  if (!ids.length) throw new Error('Steam’s page was empty, which means you weren’t signed in. Sign in at store.steampowered.com, then open it again.');
  return ids;
}

/** Puts DLC with its games. Names you've added yourself stay. Returns {changes, count}, `count` being the DLC found. */
export function planDLC(about, existing) {
  const names = new Map();
  for (const a of about.values()) if (a.type === 'dlc' && a.parent && a.name) names.set(a.parent, [...(names.get(a.parent) ?? []), a.name.replace(/\s+/g, ' ').trim()]);
  const changes = new Map();
  let count = 0;
  for (const i of existing) {
    const found = names.get(i.steamID);
    if (!found) continue;
    count += found.length;
    const all = dlcList(i);
    for (const n of found) if (!all.some((have) => sameName(have, n))) all.push(n);
    const dlc = all.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join('\n');
    if (dlc !== i.dlc) changes.set(i.id, { dlc });
  }
  return { changes, count };
}
