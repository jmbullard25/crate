// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangement, copiesOf, newItem, normalize, valueOf, withCopy, withoutCopy } from '../web/js/model.js';
import { exportCSV, parseCollectionCSV } from '../web/js/io.js';
import { askedKey, estimateAll, needsAttention, parseMoney, priceable, pricedInNotes, priceInNotes, priceLinks, rangeOf, valuedText, usePrices, usePricesInNotes, worth } from '../web/js/value.js';

const two = () => {
  const item = newItem({ title: 'Rumours', format: 'vinyl', condition: 'nearMint', discogsID: 7, pricePaid: 1000, value: 2500 });
  return Object.assign(item, withCopy(item, { condition: 'good', pricePaid: 400 }));
};

test('amounts as people type them', () => {
  for (const [text, cents] of [['12', 1200], ['$12.50', 1250], ['1,234.5', 123450], ['12,50', 1250], ['1,234', 123400], ['.5', 50], ['0', 0], [' ', null], ['19.99', 1999]]) assert.equal(parseMoney(text), cents, text);
  for (const text of ['x', '1.2.3', '€5', '-3', '1.999']) assert.equal(parseMoney(text), undefined, text);
});

test('each copy has its own price, and removing one takes its value away', () => {
  const item = two();
  assert.deepEqual(copiesOf(item).map((c) => [c.pricePaid, c.value]), [[1000, 2500], [400, null]]);
  assert.equal(valueOf(item), 2500);
  Object.assign(item, withoutCopy(item, ''));
  assert.deepEqual([item.pricePaid, item.value, valueOf(item)], [400, null, null]);
  assert.deepEqual([normalize({}).pricePaid, normalize({ value: 0 }).value, normalize({ value: -5 }).value], [null, 0, null]);
});

test('totals leave out the wishlist, and digital games have no value', () => {
  const sums = worth([two(), newItem({ format: 'vinyl', value: 9900, isWishlist: true }), newItem({ format: 'digitalGame', pricePaid: 6000, value: 1 })]);
  assert.deepEqual([sums.value, sums.paid, sums.copies, sums.valued], [2500, 7400, 2, 1]);
  assert.deepEqual(sums.formats.map((f) => [f.format, f.value, f.paid]), [['vinyl', 2500, 1400], ['digitalGame', 0, 6000]]);
});

test('Discogs prices go by grade and leave typed values alone', () => {
  const item = two(), day = new Date(2026, 11, 30);
  usePrices(item, { nearMint: 3000, good: 500 }, null, day);
  assert.deepEqual(copiesOf(item).map((c) => [c.value, c.valued]), [[2500, ''], [500, 'Discogs 2026-12-30']]);
  usePrices(item, { good: 600 }, null, day); // its own older one is brought up to date
  usePrices(item, { nearMint: 3000 }, '', day); // asked for on the copy itself
  assert.deepEqual(copiesOf(item).map((c) => c.value), [3000, 600]);
  assert.deepEqual([priceable([two(), newItem({ format: 'vinyl', discogsID: 1 }), newItem({ format: 'vinyl' })])].map((p) => [p.graded.length, p.ungraded]), [[1, 1]]);
});

test('prices that imports left in the notes', () => {
  for (const [notes, cents] of [['Nice\nPrice paid: 12.5', 1250], ['Purchase Price: $8', 800], ['Price: €8', null], ['paid too much', null], ['Vendor: Priceless: 4', null]]) assert.equal(priceInNotes(notes), cents, notes);
  const item = Object.assign(two(), { pricePaid: null, notes: 'Price: 9' });
  assert.equal(pricedInNotes([item]).length, 1);
  usePricesInNotes(item);
  assert.deepEqual(copiesOf(item).map((c) => c.pricePaid), [900, 400]);
  assert.equal(pricedInNotes([item]).length, 0);
  const csv = 'Artist,Title,Format,Released,release_id,CollectionFolder,Date Added,Collection Price\nA,B,LP,1980,5,Jazz,2026-12-01 10:00:00,$7.25\n';
  assert.equal(parseCollectionCSV(csv, []).items[0].pricePaid, 725);
});

test('spreadsheet export and back, and sorting', () => {
  const items = [newItem({ title: 'None', format: 'cd' }), two()];
  Object.assign(items[1], { valued: 'Discogs 2026-12-30' });
  const back = parseCollectionCSV(exportCSV(items), []).items;
  assert.deepEqual(back.flatMap(copiesOf).map((c) => [c.pricePaid, c.value, c.valued]), items.flatMap(copiesOf).map((c) => [c.pricePaid, c.value, c.valued]));
  assert.equal([...items].sort(arrangement('all', 'value').cmp)[0].title, 'Rumours');
});

test('links to look a price up', () => {
  const words = (fields) => priceLinks(newItem(fields)).map((l) => { const q = new URL(l.url).searchParams; return q.get('_nkw') ?? q.get('q'); });
  assert.deepEqual(words({ title: 'Ratchet & Clank', artist: 'PlayStation 2', format: 'videoGame' }), ['Ratchet & Clank PlayStation 2', 'Ratchet & Clank PlayStation 2']);
  assert.deepEqual(words({ title: 'Game Boy Color', artist: 'Game Boy', format: 'gameHardware' }), ['Game Boy Color', 'Game Boy Color']);
  assert.deepEqual(words({ title: 'Alien', artist: 'Ridley Scott', format: 'vhs' }), ['Alien VHS']);
  assert.deepEqual(words({ title: '', format: 'dvd' }), []);
});

test('records that need attention, and why', () => {
  const rec = (title, more) => newItem({ title, format: 'vinyl', discogsID: 1, condition: 'good', ...more });
  const items = [rec('unlinked', { discogsID: null }), rec('new'), rec('ungraded', { condition: 'unknown' }), rec('wish', { isWishlist: true }), newItem({ title: 'game', format: 'videoGame' }), rec('typed', { value: 0, condition: 'unknown' })];
  const list = (asked) => needsAttention(items, asked).map((n) => [n.item.title, n.why]);
  assert.deepEqual(list(), [['ungraded', 'condition'], ['unlinked', 'pressing']]); // nothing looked up yet
  items.push(rec('priced', { value: 500, valued: 'Discogs 2026-12-30' }));
  assert.deepEqual(list(), [['ungraded', 'condition'], ['new', 'lookup'], ['unlinked', 'pressing']]);
  const asked = new Set([askedKey(items[1], copiesOf(items[1])[0])]);
  assert.deepEqual(list(asked)[1], ['new', 'none']);
  items[1].condition = 'nearMint'; // another grade may have a price
  assert.deepEqual(list(asked)[1], ['new', 'lookup']);
  items.push(newItem({ title: 'priced game', format: 'videoGame', value: 1 }), newItem({ title: 'digital', format: 'digitalGame' }));
  assert.deepEqual(list(asked).at(-1), ['game', 'price']);
  assert.equal(list(asked).length, 4);
});

test('low, median and high for everything', () => {
  const cart = newItem({ format: 'videoGame', value: 1000, valued: 'PriceCharting 2026-12-22 299-2199' });
  assert.deepEqual(rangeOf(cart), { low: 299, high: 2199 });
  assert.match(valuedText(cart), /^PriceCharting, .*2026: sold for \$2\.99 to \$21\.99$/);
  const items = [cart, two(), newItem({ format: 'gameHardware', value: 500 }), newItem({ format: 'gameHardware' }),
    newItem({ format: 'digitalGame', value: 1 }), newItem({ format: 'videoGame', value: 9, isWishlist: true })];
  assert.deepEqual(estimateAll(items, { low: 100, median: 200, high: 300 }), { low: 899, median: 1700, high: 2999, others: 2, missing: 1 });
  assert.deepEqual(estimateAll(items, null), { low: 3299, median: 4000, high: 5199, others: 3, missing: 2 }); // then the records' own values count
});
