import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataSide, solidParts, thicknessOf } from '../web/js/backs.js';
import { CARTRIDGES } from '../web/js/cartridges.js';

const of = { item: { title: 'Sample', artist: '' }, src: null, tint: '#336699' };

test('every cartridge has a back in the color of its shell, and an outline', () => {
  for (const [medium, draw] of Object.entries(CARTRIDGES)) {
    const { back, shape, shell, sides } = solidParts(medium, draw(of).html);
    assert.match(shell, /^#[0-9a-f]{6}$/, medium);
    assert.ok(back.includes(shell), medium);
    assert.ok(!back.includes('NaN') && !back.includes('undefined'), medium);
    assert.equal((shape.match(/<(path|rect|circle)/g) ?? []).length, 1, medium);
    assert.equal((shape.match(/ fill="/g) ?? []).length, 1, medium);
    assert.equal(sides.length, 2, medium);
    assert.ok(thicknessOf(medium) > 0.05, medium);
  }
});

test('a dyed cartridge has a back in that color', () => {
  assert.ok(solidParts('n64', CARTRIDGES.n64(of).html, '#d4af37').back.includes('#d4af37'));
});

test('a disc is round and thin, and plays on the other side', () => {
  assert.equal(solidParts('cd', '<span class="turn"></span>'), null);
  assert.ok(thicknessOf('cd') < 0.02);
  assert.equal(dataSide({ format: 'cd', artist: 'The Samples' }, 'cd'), 'silver');
  assert.equal(dataSide({ format: 'bluRay', artist: '' }, 'bluRay'), 'blue');
  assert.equal(dataSide({ format: 'videoGame', artist: 'PlayStation 1' }, 'dvd'), 'black');
  assert.equal(dataSide({ format: 'videoGame', artist: 'PlayStation 2' }, 'dvd'), 'silver');
});
