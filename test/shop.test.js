import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cut } from '../web/js/cutout.js';
import { AS_CUTOUT, AS_PHOTO, drawingOf, drawnAs } from '../web/js/hardware.js';
import { linkIn, productConsole, productName } from '../web/js/shop.js';

/** A picture of `w` × `h`, each pixel by paint(x, y) -> [r, g, b, a?]. */
function picture(w, h, paint) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const [r, g, b, a = 255] = paint(i % w, Math.floor(i / w)); data.set([r, g, b, a], i * 4); }
  return { data, width: w, height: h };
}
const at = ({ data, width }, x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
const inside = (x, y, l, t, r, b) => x >= l && x < r && y >= t && y < b;

test('a plain background goes, and white parts inside stay', () => {
  const out = cut(picture(100, 80, (x, y) => (inside(x, y, 40, 30, 60, 50) ? [255, 255, 255] : inside(x, y, 20, 20, 80, 60) ? [40, 40, 50] : [254, 255, 253])));
  assert.deepEqual([out.width, out.height], [60, 40]);
  assert.deepEqual(at(out, 0, 0), [40, 40, 50, 255]);
  assert.deepEqual(at(out, 30, 20), [255, 255, 255, 255]);
});

test('a pale thing on white stays whole, also with a gap in its edge', () => {
  const out = cut(picture(120, 90, (x, y) => (inside(x, y, 20, 20, 100, 70) && !(y < 24 && x >= 58 && x < 61) ? (inside(x, y, 30, 24, 90, 60) ? [252, 252, 252] : [230, 231, 235]) : [255, 255, 255])));
  assert.deepEqual([out.width, out.height], [80, 50]);
  assert.equal(at(out, 40, 20)[3], 255);
});

test('the edge has no rim of the background, and specks are gone', () => {
  const out = cut(picture(100, 80, (x, y) => (inside(x, y, 21, 20, 80, 60) ? [200, 0, 0] : x === 20 && y >= 20 && y < 60 ? [228, 128, 128] : inside(x, y, 5, 5, 7, 7) ? [90, 90, 90] : [255, 255, 255])));
  assert.deepEqual([out.width, out.height], [60, 40]);
  const [r, g, b, a] = at(out, 0, 20);
  assert.deepEqual([r, g, b], [200, 0, 0]);
  assert.ok(a > 110 && a < 145, a);
});

test('without a plain background, or with nothing on it, there is nothing to cut out', () => {
  assert.equal(cut(picture(60, 60, (x, y) => [x * 4, y * 4, 90])), null);
  assert.equal(cut(picture(60, 60, () => [255, 255, 255])), null);
  assert.equal(cut(picture(4, 4, () => [0, 0, 0])), null);
  const ready = cut(picture(60, 60, (x, y) => (inside(x, y, 10, 10, 50, 40) ? [255, 255, 255] : [0, 0, 0, 0])));
  assert.deepEqual([ready.width, ready.height], [40, 30]);
  const again = cut(cut(picture(100, 80, (x, y) => (Math.hypot(x - 50, y - 40) < 30 ? [60, 60, 60] : [255, 255, 255])))); // it touches every side by now
  assert.ok(again.width >= 58 && again.width <= 61 && at(again, 0, 0)[3] === 0);
});

test('names from shops are made short', () => {
  assert.equal(productName('Mobapad C2 Lite Switch 2 Controller for Switch & Switch 2'), 'Mobapad C2 Lite Switch 2 Controller');
  assert.equal(productName('8BitDo Ultimate 2.4G wireless Controller', 'White'), '8BitDo Ultimate 2.4G wireless Controller (White)');
  assert.equal(productName('Pad Pro Controller, Hall Effect, Turbo | Pads.com', 'Default Title'), 'Pad Pro Controller');
  assert.equal(productName('White Joy-Pad X-5', 'White'), 'White Joy-Pad X-5');
  assert.equal(productName('', 'White'), '');
  assert.equal(productConsole('Mobapad C2 Lite Switch 2 Controller for Switch & Switch 2'), 'Nintendo Switch 2');
  assert.equal(productConsole('8BitDo Ultimate 2.4G wireless Controller'), '');
});

test('a link is found in what was pasted', () => {
  assert.equal(linkIn(' Look: http://pads.example/x?a=1 '), 'https://pads.example/x?a=1');
  assert.equal(linkIn('www.pads.example/x'), 'https://www.pads.example/x');
  assert.equal(linkIn('8bitdo pro'), '');
});

test('a cut-out photo shows instead of a drawing, as long as there is one', () => {
  const pad = { format: 'gameHardware', title: 'Wireless Pro Controller', artist: 'Nintendo Switch', vinylColor: AS_CUTOUT, hasArtwork: true };
  assert.equal(drawingOf(pad).kind, 'cutout');
  assert.equal(drawingOf({ ...pad, hasArtwork: false }).kind, 'switchpro');
  assert.equal(drawingOf({ ...pad, vinylColor: AS_PHOTO }), null);
  assert.equal(drawingOf({ ...pad, format: 'videoGame' }), null);
  for (const title of ['Mobapad C2 Lite Pro Controller', 'GuliKit KK3 Pro Controller']) assert.equal(drawnAs({ ...pad, title }), null);
});
