import assert from 'node:assert/strict';
import test from 'node:test';
import { backOf, insideOf, isGatefold, joinExtras, ownPictures, picturesOf, readExtras, withFound, withGatefold, withKind, withoutPicture, withPictures, waitingFor } from '../web/js/extras.js';
import { newItem } from '../web/js/model.js';

const lp = (fields = {}) => newItem({ format: 'vinyl', ...fields });
const after = (item, changes) => ({ ...item, ...changes });
const photo = (key, w = 600, h = 600, main = false) => ({ key, w, h, main, path: key });

test('unreadable extras count as none', () => {
  for (const extras of ['', 'x', 'null', '[]', '{"list":3}', '{"list":[null,{"kind":"both"}]}']) assert.deepEqual(readExtras(lp({ extras })), { gatefold: null, list: [] });
});

test('there is one of each half, and both halves replace them', () => {
  let item = after(lp(), withPictures(lp(), [{ id: 'A', w: 1, h: 1, kind: 'left' }, { id: 'B', w: 1, h: 1, kind: 'right' }]));
  assert.deepEqual(Object.values(insideOf(picturesOf(item))).map((p) => p.id), ['A', 'B']);
  item = after(item, withKind(item, photo('k'), 'both'));
  assert.deepEqual(readExtras(item).list.map((e) => e.kind), ['', '', 'both']);
  assert.equal(insideOf(picturesOf(item, [photo('k')])).both.key, 'k');
  assert.deepEqual(ownPictures(item), ['A', 'B']);
  assert.deepEqual(ownPictures(after(item, withoutPicture(item, { id: 'A' }))), ['B']);
});

test('a gatefold is one because of its pictures, Discogs or you, and you have the last word', () => {
  assert.equal(isGatefold(lp()), false);
  assert.equal(isGatefold(lp({ pressing: '1 × LP · 180g, Gatefold' })), true);
  assert.equal(isGatefold(after(lp(), withKind(lp(), photo('k'), 'left'))), true);
  assert.equal(isGatefold(after(lp(), withGatefold(lp({ pressing: 'Gatefold' }), false))), false);
  assert.equal(isGatefold({ ...lp({ format: 'cassette' }), extras: '{"gatefold":true,"list":[]}' }), false);
});

test('what Crate worked out is kept, replaced the next time, and gives way to what you said', () => {
  const found = { back: { photo: photo('b') }, both: { photo: photo('in', 600, 300), from: 12, n: 3 } };
  let item = after(lp(), withFound(lp(), found, { looked: 1 }));
  assert.equal(readExtras(item).looked, 1);
  assert.equal(isGatefold(item), true);
  const pictures = picturesOf(item, [photo('front', 600, 600, true), photo('b')]);
  assert.equal(backOf(pictures).key, 'b');
  assert.equal(insideOf(pictures).both.path, 'discogs/release/12/image/3');
  item = after(item, withKind(item, photo('b'), 'insert'));
  item = after(item, withFound(item, { back: { photo: photo('b') } }));
  assert.deepEqual(readExtras(item).list, [{ key: 'b', kind: 'insert' }]);
  assert.equal(readExtras(item).looked, 1);
  const closed = after(lp(), withGatefold(lp(), false));
  assert.deepEqual(readExtras(after(closed, withFound(closed, found))).list.map((e) => e.kind), ['back']);
});

test('room is kept for the pictures that are known, and at least three', () => {
  assert.deepEqual(waitingFor(lp()), [1, 1, 1]);
  const extras = JSON.stringify({ list: [{ id: 'A', kind: '' }, { key: 'a', kind: 'both' }, { key: 'b', kind: 'back' }, { key: 'c', kind: 'back', from: 5, n: 1 }] });
  assert.deepEqual(waitingFor(lp({ extras })), [2, 1, 1]);
});

test('merging keeps the pictures of both', () => {
  const a = after(lp(), withPictures(lp(), [{ id: 'A', kind: 'both' }])), b = after(lp(), withPictures(lp(), [{ id: 'B', kind: 'both' }, { id: 'C', kind: 'insert' }]));
  assert.deepEqual(readExtras({ extras: joinExtras([a, b]) }).list.map((e) => [e.id, e.kind]), [['A', 'both'], ['B', ''], ['C', 'insert']]);
  assert.equal(joinExtras([lp(), lp()]), '');
});
