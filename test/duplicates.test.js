// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alreadyHere, findDuplicates, mergeOf, nameKey, waysToMerge } from '../web/js/duplicates.js';
import { copiesOf, newItem, quantity, withCopy } from '../web/js/model.js';

const OLD = '2020-01-02T03:04:05.000Z', NEW = '2021-01-02T03:04:05.000Z';
const lp = (f) => newItem({ title: 'Rumours', artist: 'Fleetwood Mac', format: 'vinyl', dateAdded: OLD, ...f });
const game = (f) => newItem({ title: 'Tetris', artist: 'NES', format: 'videoGame', dateAdded: OLD, ...f });
const count = (...items) => findDuplicates(items).length;

test('names that are written differently', () => {
  for (const [a, b] of [['The Beatles', 'beatles'], ['Beatles, The', 'The Beatles'], ['Pokémon: Red', 'Pokemon Red'], ['Simon & Garfunkel', 'Simon and Garfunkel'], ['Schindler’s List', "Schindler's list"]]) assert.equal(nameKey(a), nameKey(b));
  for (const [a, b] of [['÷', '×'], ['が', 'か'], ['Mario Party', 'Mario Party 2'], ['The', 'A'], ['Ultra', 'Ultra+']]) assert.notEqual(nameKey(a), nameKey(b));
});

test('finds what is listed twice', () => {
  assert.equal(count(lp(), lp({ title: 'rumours ', artist: '' })), 1);
  assert.equal(count(game(), game({ artist: 'Nintendo Entertainment System' })), 1);
  assert.equal(count(game({ artist: 'NES/Famicom' }), game()), 1);
  assert.equal(count(game({ artist: 'Xbox Series X/S' }), game({ artist: 'Xbox Series X' })), 1);
  assert.equal(count(lp({ discogsID: 5 }), lp({ discogsID: 5, title: 'Rumours (Reissue)' })), 1);
  assert.equal(count(lp({ barcode: '075992731324' }), lp({ barcode: '0075992731324' })), 1);
  assert.deepEqual(findDuplicates([lp(), lp(), lp()]).map((g) => g.length), [3]);
});

test('leaves alone what only looks the same', () => {
  assert.equal(count(lp({ discogsID: 5 }), lp({ discogsID: 6 })), 0); // pressings
  assert.equal(count(lp({ year: 1977 }), lp({ year: 2011 })), 0);
  assert.equal(count(lp({ catalogNumber: 'BSK 3010' }), lp({ catalogNumber: 'K 56344' })), 0);
  assert.equal(count(lp(), lp({ format: 'cd' })), 0);
  assert.equal(count(lp(), lp({ isWishlist: true })), 0);
  assert.equal(count(lp({ title: '' }), lp({ title: '' })), 0);
  assert.equal(count(game(), game({ artist: 'Nintendo Game Boy' })), 0);
  assert.equal(count(game({ artist: 'NES/Famicom' }), game({ artist: 'Nintendo Game Boy' })), 0);
  assert.equal(count(game({ artist: 'Atari 2600' }), game({ artist: 'Atari 7800' })), 0);
  // One with only a title can't tie two different ones together.
  assert.deepEqual(findDuplicates([lp({ artist: '' }), lp({ artist: 'A' }), lp({ artist: 'B' })]).map((g) => g.length), [2]);
});

test('merging keeps every copy and fills in what is missing', () => {
  const a = lp({ condition: 'good', notes: 'mine', pricePaid: 500, rating: 4 });
  const b = lp({ condition: 'mint', location: 'Den', notes: 'gift', year: 1977, dateAdded: NEW, hasArtwork: true, isFavorite: true });
  Object.assign(b, withCopy(b, { location: 'Attic', dateAdded: NEW }));
  const { keep, changes, gone } = mergeOf([a, b]);
  assert.equal(keep, b);
  assert.deepEqual(gone, [a.id]);
  const now = { ...b, ...changes };
  assert.equal(quantity(now), 3);
  assert.deepEqual(copiesOf(now).map((c) => [c.condition, c.location, c.notes, c.pricePaid]), [['mint', 'Den', 'gift', null], ['unknown', 'Attic', '', null], ['good', '', 'mine', 500]]);
  assert.deepEqual([now.year, now.rating, now.isFavorite], [1977, 4, true]);
  assert.deepEqual(waysToMerge([a, b]), { copies: true, single: false, total: 3 });
});

test('one thing entered twice stays one', () => {
  const a = lp({ condition: 'good', notes: 'mine', value: 900, valued: 'Discogs 2026-12-30' });
  const b = lp({ notes: 'Mine', location: 'Den', pricePaid: 500, dateAdded: NEW, discogsID: 7 });
  const { keep, changes } = mergeOf([a, b], { single: true });
  const now = { ...keep, ...changes };
  assert.equal(quantity(now), 1);
  assert.deepEqual([now.condition, now.location, now.pricePaid, now.value, now.valued, now.dateAdded, now.discogsID], ['good', 'Den', 500, 900, 'Discogs 2026-12-30', OLD, 7]);
  assert.equal(now.notes.toLowerCase(), 'mine');
  const digital = [game({ format: 'digitalGame', dlc: 'One' }), game({ format: 'digitalGame', dlc: 'one\nTwo', playMinutes: 60 })];
  assert.deepEqual(waysToMerge(digital), { copies: false, single: true, total: 2 });
  assert.deepEqual([mergeOf(digital, { single: true }).changes.dlc.toLowerCase(), mergeOf(digital, { single: true }).changes.playMinutes], ['one\ntwo', 60]);
});

test('what you have of something being typed', () => {
  const items = [lp({ year: 1977 }), lp({ format: 'cd' }), newItem({ title: 'Halloween', format: 'dvd', year: 1978 }), game({ isWishlist: true })];
  const kinds = (typed) => Object.values(alreadyHere(typed, items)).map((l) => l.length);
  assert.deepEqual(kinds({ title: 'rumours', format: 'vinyl' }), [1, 1, 0]);
  assert.deepEqual(kinds({ title: 'Rumours', format: 'vinyl', year: 2011 }), [1, 1, 0]);
  assert.deepEqual(kinds({ title: 'Rumours', format: 'vinyl', artist: 'Someone' }), [0, 0, 0]);
  assert.deepEqual(kinds({ title: 'Rumours', format: 'dvd' }), [0, 0, 0]);
  assert.deepEqual(kinds({ title: 'Halloween', format: 'bluRay' }), [0, 1, 0]);
  assert.deepEqual(kinds({ title: 'Halloween', format: 'bluRay', year: 2018 }), [0, 0, 0]);
  assert.deepEqual(kinds({ title: 'Tetris', artist: 'Nintendo Entertainment System', format: 'videoGame' }), [0, 0, 1]);
  assert.deepEqual(kinds({ title: ' ', format: 'vinyl' }), [0, 0, 0]);
});

test('copies keep their own colors when they become one item', () => {
  const plain = game(), red = game({ vinylColor: 'Solid, Red', dateAdded: NEW });
  const { keep, changes } = mergeOf([plain, red]);
  assert.deepEqual(copiesOf({ ...keep, ...changes }).map((c) => c.vinylColor).sort(), ['', 'Solid, Red']);
});
