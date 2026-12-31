import assert from 'node:assert/strict';
import test from 'node:test';
import { backOf, guessInside, insideOf, isGatefold, joinExtras, likeness, ownPictures, picturesOf, readExtras, withGatefold, withKind, withoutPicture, withPictures } from '../web/js/extras.js';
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

test('the inside is guessed from its shape, not when it shows the front, and only once', async () => {
  const no = async () => false, wide = photo('in', 600, 299);
  assert.equal((await guessInside(lp(), [photo('front', 600, 300, true), photo('strip', 600, 15), wide], false, no)).key, 'in');
  assert.equal(await guessInside(lp(), [wide], true, async () => true), null);
  const pages = [wide, photo('p2', 600, 301)];
  assert.equal(await guessInside(lp(), pages, false, no), null);
  assert.equal((await guessInside(lp(), pages, true, no)).key, 'in');
  assert.equal(await guessInside(after(lp(), withKind(lp(), wide, '')), [wide], true, no), null); // you said it isn't
  assert.equal(await guessInside(after(lp(), withGatefold(lp(), false)), [wide], true, no), null);
});

test('merging keeps the pictures of both', () => {
  const a = after(lp(), withPictures(lp(), [{ id: 'A', kind: 'both' }])), b = after(lp(), withPictures(lp(), [{ id: 'B', kind: 'both' }, { id: 'C', kind: 'insert' }]));
  assert.deepEqual(readExtras({ extras: joinExtras([a, b]) }).list.map((e) => [e.id, e.kind]), [['A', 'both'], ['B', ''], ['C', 'insert']]);
  assert.equal(joinExtras([lp(), lp()]), '');
});

test('likeness', () => {
  assert.ok(likeness([1, 2, 3, 9], [2, 4, 6, 18]) > 0.99);
  assert.ok(likeness([1, 2, 3, 9], [9, 3, 2, 1]) < 0);
  assert.equal(likeness([1, 1], [1, 2]), 0);
});

test('the back is the labelled picture, or else the first of Discogs’ with the cover’s shape', () => {
  const photo = (key, w, h, kind = '') => ({ key, w, h, kind });
  assert.equal(backOf([photo('wide', 1200, 600), photo('second', 600, 590), photo('third', 600, 600)], 1).key, 'second');
  assert.equal(backOf([photo('second', 600, 600), photo('named', 500, 600, 'back')], 1).key, 'named');
  assert.equal(backOf([photo('second', 600, 600, 'insert'), photo('wide', 1200, 600)], 1), null);
  assert.equal(backOf([{ id: 'MINE', w: 600, h: 600, kind: '' }], 1), null);
});
