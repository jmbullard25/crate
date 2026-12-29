// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportCSV, parseCollectionCSV } from '../web/js/io.js';
import { hoursToMinutes, newItem, normalize, playTime } from '../web/js/model.js';
import { planDLC, planGames, readOwned } from '../web/js/steam.js';

const about = new Map([
  [10, { id: 10, name: 'Portal', type: 'game', year: 2007 }], [20, { id: 20, name: 'Wallpaper', type: 'other' }],
  [31, { id: 31, name: 'Blood  and Wine', type: 'dlc', parent: 10 }], [32, { id: 32, name: 'Hearts', type: 'dlc', parent: 10 }], [33, { id: 33, name: 'Elsewhere', type: 'dlc', parent: 77 }],
]);
const games = [{ id: 10, name: 'Portal', minutes: 90 }, { id: 20, name: 'Wallpaper', minutes: 5 }, { id: 40, name: 'No longer sold', minutes: 0 }];

test('new games, without tools', () => {
  const { items, changes } = planGames(games, about, []);
  assert.deepEqual(items.map((i) => [i.title, i.artist, i.format, i.year, i.steamID, i.playMinutes]),
    [['Portal', 'PC', 'digitalGame', 2007, 10, 90], ['No longer sold', 'PC', 'digitalGame', null, 40, 0]]);
  assert.equal(changes.size, 0);
  assert.deepEqual(planGames(games, about, [], { unplayed: false }).items.map((i) => i.title), ['Portal']);
});

test('importing again only updates hours', () => {
  const have = planGames(games, about, []).items;
  assert.deepEqual(planGames(games, about, have), { items: [], changes: new Map() });
  have[0].title = 'My Portal';
  const { items, changes } = planGames([{ ...games[0], minutes: 120 }], about, have);
  assert.equal(items.length, 0);
  assert.deepEqual([...changes], [[have[0].id, { playMinutes: 120 }]]);
});

test('a game entered by hand or wanted becomes the Steam one; a disc or another console doesn’t', () => {
  const mine = newItem({ title: 'portal', artist: 'PC', format: 'digitalGame', isWishlist: true });
  const others = [newItem({ title: 'Portal', artist: 'Xbox 360', format: 'videoGame' }), newItem({ title: 'Portal', artist: 'Nintendo Switch', format: 'digitalGame' })];
  assert.deepEqual([...planGames([games[0]], about, [...others, mine]).changes], [[mine.id, { steamID: 10, playMinutes: 90, isWishlist: false }]]);
  assert.equal(planGames([games[0]], about, others).items.length, 1);
});

test('Steam’s own list', () => {
  assert.deepEqual(readOwned('{"rgWishlist":[5],"rgOwnedPackages":[1],"rgOwnedApps":[10, 31,31],"x":1}'), [10, 31]);
  assert.throws(() => readOwned('{"rgWishlist":[5]'), /whole page/);
  assert.throws(() => readOwned('{"rgOwnedApps":[]}'), /signed in/);
});

test('DLC goes with its game and keeps what was typed', () => {
  const portal = newItem({ title: 'Portal', format: 'digitalGame', steamID: 10, dlc: 'My own\nhearts' });
  const { changes, count } = planDLC(about, [portal]);
  assert.equal(count, 2);
  assert.deepEqual([...changes], [[portal.id, { dlc: 'Blood and Wine\nhearts\nMy own' }]]);
  Object.assign(portal, changes.get(portal.id));
  assert.equal(planDLC(about, [portal]).changes.size, 0);
});

test('hours', () => {
  assert.deepEqual(['', '12', '12.5', '12,5', '1:30', '.5', 'x', '1:75', '-3'].map(hoursToMinutes), [0, 720, 750, 750, 90, 30, null, null, null]);
  assert.deepEqual([0, 45, 90].map((playMinutes) => playTime({ format: 'digitalGame', playMinutes })), ['', '45 min', '1.5 hr']);
  assert.equal(playTime({ format: 'vinyl', playMinutes: 90 }), '');
});

test('older items, and spreadsheet export and back', () => {
  const old = normalize({ title: 'x' });
  assert.deepEqual([old.steamID, old.playMinutes, old.dlc], [null, 0, '']);
  const item = newItem({ title: 'Portal', artist: 'PC', format: 'digitalGame', steamID: 10, playMinutes: 754, dlc: 'One\nTwo, "Three"' });
  const [back] = parseCollectionCSV(exportCSV([item]), []).items;
  for (const k of ['title', 'artist', 'format', 'steamID', 'playMinutes', 'dlc']) assert.equal(back[k], item[k]);
});
