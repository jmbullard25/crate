// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countOf, findGear, GEAR, gearFor, likeIt, partOf } from '../web/js/gear.js';
import { drawnConsoles } from '../web/js/hardware.js';
import { DRAWINGS } from '../web/js/lively.js';
import { newItem } from '../web/js/model.js';

const all = GEAR.flatMap((g) => g.entries), thing = (title, artist, more) => newItem({ format: 'gameHardware', title, artist, ...more });
const found = (part, query) => findGear(part, query).flatMap((g) => g.entries.map((e) => e.title));

test('every drawing can be picked, and picking it gives that drawing', () => {
  assert.deepEqual(Object.keys(DRAWINGS).filter((kind) => kind !== 'other' && !all.some((e) => e.kind === kind)), []);
  assert.deepEqual(all.filter((e) => e.kind === 'other').map((e) => e.title), []);
  assert.deepEqual(all.filter((e) => e.part === 'console').map((e) => e.title).sort(), [...drawnConsoles].sort());
  assert.equal(new Set(all.map((e) => e.title)).size, all.length);
  for (const e of all) assert.equal(partOf(thing(e.title, e.console)), e.part, e.title);
  assert.equal(partOf(thing('NES Console with 2 Controllers', 'NES')), 'console');
  assert.equal(gearFor('dualshock', 'PlayStation 2').title, 'DualShock 2 Controller');
});

test('it is found by what people call it', () => {
  assert.deepEqual(found('accessory', 'wavebird'), ['WaveBird Controller']);
  assert.deepEqual(found('console', 'zapper'), ['NES Zapper']);
  assert.deepEqual(found('accessory', 'n64 pad'), ['Nintendo 64 Controller']);
  assert.deepEqual(found('accessory', 'light gun'), ['NES Zapper', 'Super Scope']);
  assert.deepEqual(found('accessory', 'rob'), ['R.O.B.']);
  assert.deepEqual(found('accessory', 'joycon'), ['Joy-Con Pair']);
  assert.equal(found('console', 'snes')[0], 'Super Nintendo');
  assert.equal(found('accessory', 'snes')[0], 'Super Nintendo Controller');
  assert.deepEqual(found('console', 'toaster'), []);
  assert.ok(findGear('console').every((g) => g.part === 'console') && findGear('accessory', ' ').every((g) => g.part === 'accessory'));
});

test('it knows which you have, whatever they are called', () => {
  const items = [thing('Nintendo NES Console', 'NES'), thing('Wii Remote (Black)', 'Nintendo Wii', { copies: [{}] }), thing('DualShock 2', 'PlayStation 2'), thing('Game Boy Printer', 'Nintendo Game Boy', { isWishlist: true }), thing('EyeToy', 'PlayStation 2')];
  const like = (title, artist) => likeIt({ title, artist }, items).map((i) => i.title);
  assert.deepEqual(like('NES', 'NES'), ['Nintendo NES Console']);
  assert.deepEqual(like('Wii Remote', 'Wii'), ['Wii Remote (Black)']);
  assert.deepEqual(like('DualShock Controller', 'PlayStation'), []);
  assert.deepEqual(like('DualShock 2 Controller', 'PlayStation 2'), ['DualShock 2']);
  assert.deepEqual(like('Game Boy Printer', 'Game Boy'), []);
  assert.deepEqual(like('Something Else', 'PlayStation 2'), []);
  assert.deepEqual(like('', 'NES'), []);
  assert.equal(countOf(items.slice(0, 1)), 1);
});
