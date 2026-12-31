import assert from 'node:assert/strict';
import test from 'node:test';
import { findSides, isDisc, likeness, meets, same, SIZE } from '../web/js/inside.js';

/** Made-up pictures: smooth waves that differ by `seed`, x and y count in covers. */
const paint = (color, width = SIZE) => {
  const data = new Uint8ClampedArray(width * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < width; x++) data.set([...color(x / SIZE, y / SIZE), 255], (y * width + x) * 4);
  return { data, width, height: SIZE };
};
const waves = (seed) => (x, y) => [0, 1, 2].map((c) => 128 + 60 * Math.sin((3 + seed) * x + 5 * y + seed * 2 + c) + 60 * Math.cos((9 - seed) * y - 4 * x * (seed % 3) + c * seed));
const square = (key, color, main = false) => ({ key, w: 600, h: 600, main, pixels: paint(color) });
const wide = (key, color) => ({ key, w: 600, h: 298, pixels: paint(color, SIZE * 2) });
const front = square('front', waves(1), true), back = square('back', waves(2)), sheet = waves(4);
const left = square('left', sheet), right = square('right', (x, y) => sheet(x + 1, y)), spread = wide('spread', sheet);
const keys = (found) => Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.from ? `${v.from}/${v.n}` : v.photo.key]));
const find = (photos, gatefold = null, others = []) => keys(findSides({ photos: [front, ...photos], others, front: front.pixels, gatefold }));

test('likeness', () => {
  assert.ok(likeness([1, 2, 3, 9], [2, 4, 6, 18]) > 0.99);
  assert.ok(likeness([1, 2, 3, 9], [9, 3, 2, 1]) < 0);
  assert.equal(likeness([1, 1], [1, 2]), 0);
});

test('comparing pictures', () => {
  assert.ok(same(front.pixels, front.pixels) > 0.99);
  assert.ok(same(front.pixels, back.pixels) < 0.7);
  assert.ok(same(left.pixels, spread.pixels, 'all', 'left') > 0.95);
  assert.ok(meets(left.pixels, right.pixels) > 0.8);
  assert.ok(meets(right.pixels, left.pixels) < 0.3);
  assert.equal(meets(paint(() => [9, 9, 9]), paint(() => [9, 9, 9])), -1); // plain edges say nothing
  assert.equal(isDisc(paint((x, y) => { const r = Math.hypot(x - 0.5, y - 0.5); return r < 0.48 ? [20, 20, 20 + 200 * (r < 0.2)] : [250, 250, 250]; })), true);
  assert.equal(isDisc(back.pixels), false);
});

test('both usual orders of a gatefold’s photos', () => {
  assert.deepEqual(find([left, right, back], true), { left: 'left', right: 'right', back: 'back' });
  assert.deepEqual(find([back, left, right], true), { left: 'left', right: 'right', back: 'back' });
});

test('two photos that go together make a gatefold only if another pressing shows them open', () => {
  assert.deepEqual(find([left, right, back]), { back: 'left' });
  assert.deepEqual(find([left, right, back], null, [{ id: 5, gatefold: true, photos: [front, spread] }]), { left: 'left', right: 'right', back: 'back' });
});

test('a photo of it lying open', () => {
  const outside = wide('outside', (x, y) => (x < 1 ? waves(2)(x, y) : waves(1)(x - 1, y)));
  assert.deepEqual(find([outside, spread, back], true), { both: 'spread', back: 'back' });
  assert.deepEqual(find([spread, back]), { back: 'back' }); // could be an insert
  assert.deepEqual(find([spread, back], false), { back: 'back' });
  const other = { id: 5, gatefold: true, photos: [front, outside, spread] };
  assert.deepEqual(find([spread, back], null, [other]), { both: 'spread', back: 'back' });
  assert.deepEqual(find([back], true, [other]), { both: '5/2', back: 'back' });
  assert.deepEqual(find([back], null, [other]), { back: 'back' }); // that one opens, but yours may not
});

test('the back is what other pressings show too, and theirs when yours has none', () => {
  const insert = square('insert', waves(6)), others = [5, 6].map((id) => ({ id, gatefold: false, photos: [front, { ...back, key: `b${id}` }] }));
  assert.deepEqual(find([insert, back], null, others), { back: 'back' });
  assert.deepEqual(find([insert, back]), { back: 'insert' });
  assert.deepEqual(find([], null, others), { back: '5/1' });
  assert.deepEqual(find([], null, others.slice(1)), {});
  assert.deepEqual(find([{ ...front, key: 'again', main: false }]), {}); // a second photo of the front
  assert.deepEqual(find([{ ...back, pixels: null }]), {}); // couldn't be loaded
});
