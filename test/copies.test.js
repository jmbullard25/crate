// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amongCopies, copiesOf, countIn, extraCopies, inSection, lastAdded, matches, newItem, normalize, quantity, withCopy, withCopyChanged, withoutCopy } from '../web/js/model.js';
import { exportCSV, parseCollectionCSV } from '../web/js/io.js';

const OLD = '2020-01-02T03:04:05.000Z', NEW = '2021-01-02T03:04:05.000Z';
const two = () => {
  const item = newItem({ title: 'Rumours', artist: 'Fleetwood Mac', format: 'vinyl', condition: 'nearMint', location: 'Den', notes: 'first', dateAdded: OLD });
  return Object.assign(item, withCopy(item, { condition: 'good', location: 'Attic', notes: 'paid $4', dateAdded: NEW }));
};

test('each copy has its own details', () => {
  const item = two();
  assert.equal(quantity(item), 2);
  Object.assign(item, withCopyChanged(item, '2', { condition: 'veryGood' }));
  assert.deepEqual(copiesOf(item).map((c) => c.condition), ['nearMint', 'veryGood']);
  assert.equal(amongCopies(item, (c) => c.location), 'Den, Attic');
  assert.equal(lastAdded(item), NEW);
  assert.ok(inSection(item, 'shelf:Attic') && inSection(item, 'shelf:Den') && matches(item, 'paid $4'));
  Object.assign(item, withCopyChanged(item, null, { location: 'Hall' }));
  assert.equal(amongCopies(item, (c) => c.location), 'Hall');
});

test('removing the first copy makes the next one the item’s own', () => {
  const item = two();
  Object.assign(item, withoutCopy(item, ''));
  assert.deepEqual([quantity(item), item.copies, item.condition, item.notes, item.dateAdded], [1, '', 'good', 'paid $4', NEW]);
  assert.deepEqual(withoutCopy(item, ''), {});
});

test('every copy counts, on the shelf it is on', () => {
  const item = two();
  const now = Object.assign(two(), withCopy(two(), { location: 'Den' }));
  assert.deepEqual(['all', 'format:vinyl', 'lib:all:vinyl', 'shelf:Den', 'shelf:Attic', 'recent', 'wishlist'].map((s) => countIn(item, s)), [2, 2, 2, 1, 1, 0, 0]);
  assert.deepEqual(['all', 'shelf:Den', 'recent', 'lib:recent:vinyl', 'lib:recent:cd'].map((s) => countIn(now, s)), [3, 2, 1, 1, 0]);
  assert.equal(countIn({ ...item, isWishlist: true }, 'wishlist'), 1);
});

test('older, damaged and wishlist items', () => {
  assert.equal(quantity(normalize({ title: 'x' })), 1);
  for (const copies of ['{', '{}', 'null', '[null]']) assert.deepEqual(extraCopies(normalize({ copies })), []);
  const wanted = { ...two(), isWishlist: true };
  assert.equal(quantity(wanted), 1);
  assert.equal(extraCopies(wanted).length, 1); // kept, for when it's moved back
});

test('spreadsheet export and back', () => {
  const items = [two(), newItem({ title: 'Single', format: 'cd', dateAdded: OLD })];
  const csv = exportCSV(items);
  const back = parseCollectionCSV(csv, []).items;
  assert.deepEqual(back.map(quantity), [2, 1]);
  assert.deepEqual(copiesOf(back[0]), copiesOf(items[0]));
  assert.deepEqual(parseCollectionCSV(csv, items), { items: [], skipped: 3 });
});

test('PriceCharting quantities become copies, and only new ones are added', () => {
  const csv = 'product-name,console-name,quantity,date-entered\nTetris,NES,3,2024-01-01\n';
  const { items } = parseCollectionCSV(csv, []);
  assert.deepEqual(items.map(quantity), [3]);
  assert.equal(parseCollectionCSV(csv, items).items.length, 0);
});

test('each copy has its own color', () => {
  const item = two(), colors = () => copiesOf(item).map((c) => c.vinylColor);
  Object.assign(item, withCopyChanged(item, '', { vinylColor: 'Solid, Red' }));
  assert.deepEqual(colors(), ['Solid, Red', '']); // only the one it was chosen for
  Object.assign(item, withCopyChanged(item, '2', { vinylColor: 'Solid, Blue' }));
  Object.assign(item, withCopy(item));
  assert.deepEqual(colors(), ['Solid, Red', 'Solid, Blue', 'Solid, Red']); // a new one looks like the first
  Object.assign(item, withoutCopy(item, ''));
  assert.deepEqual(colors(), ['Solid, Blue', 'Solid, Red']);
});

test('copies from before they had colors look like the first, and keep that when it changes', () => {
  const item = newItem({ title: 'Tetris', format: 'videoGame', vinylColor: 'Solid, Red', copies: '[{"id":"2"}]' });
  assert.equal(copiesOf(item)[1].vinylColor, 'Solid, Red');
  Object.assign(item, withCopyChanged(item, '', { vinylColor: 'Solid, Blue' }));
  assert.deepEqual(copiesOf(item).map((c) => c.vinylColor), ['Solid, Blue', 'Solid, Red']);
});
