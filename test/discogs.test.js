// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newItem, withCopy } from '../web/js/model.js';
import { parseCollectionCSV } from '../web/js/io.js';

const csv = (...times) => ['Artist,Title,Format,Released,release_id,CollectionFolder,Date Added',
  ...times.map((t) => `Miles Davis,Kind Of Blue,LP,1959,1234,Jazz,2026-12-${t} 10:00:00`)].join('\n');
const found = (text, have) => { const { items, skipped } = parseCollectionCSV(text, have); return [items.length, skipped]; };
const scanned = (fields) => newItem({ title: 'Kind Of Blue', artist: 'Miles Davis', format: 'vinyl', discogsID: 1234, ...fields });

test('a record already added by scanning isn’t imported again', () => {
  assert.deepEqual(found(csv('30'), [scanned()]), [0, 1]);
  assert.deepEqual(found(csv('30'), [scanned({ discogsID: 5 })]), [1, 0]);
  assert.deepEqual(found(csv('30'), [scanned({ isWishlist: true })]), [1, 0]);
});

test('importing the same file twice adds nothing, and a second copy is still new', () => {
  const { items } = parseCollectionCSV(csv('28'), []);
  assert.deepEqual(found(csv('28'), items), [0, 1]);
  for (const text of [csv('28', '30'), csv('30', '28')]) {
    const { items: [added], skipped } = parseCollectionCSV(text, items);
    assert.equal(skipped, 1);
    assert.equal(new Date(added.dateAdded).getDate(), 30);
  }
});

test('each copy of an item stands for one row', () => {
  const item = scanned();
  Object.assign(item, withCopy(item));
  assert.deepEqual(found(csv('28', '29', '30'), [item]), [1, 2]);
});
