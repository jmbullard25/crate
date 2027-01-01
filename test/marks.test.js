// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consoleNames } from '../web/js/barcode.js';
import { hasMark, markName } from '../web/js/marks.js';
import { hasDrawing } from '../web/js/media.js';
import { FORMAT_KEYS, newItem } from '../web/js/model.js';

const of = (format, artist = '', title = 'X') => markName(newItem({ format, artist, title }));

test('everything has a drawing beside its title', () => {
  for (const format of FORMAT_KEYS) assert.ok(hasMark(of(format)), format);
  for (const name of consoleNames) assert.ok(hasMark(of('videoGame', name)), name);
  for (const medium of ['famicom', 'superFamicom', 'umd', 'huCard', 'neoGeo', 'floppy', 'floppy5', 'intellivision', 'virtualBoy', 'lynx', 'jaguar', 'card', 'switch2', 'vita']) {
    assert.ok(hasDrawing(medium) && hasMark(medium), medium);
  }
});

test('the drawing is of what the item is on', () => {
  assert.equal(of('videoGame', 'NES'), 'nes');
  assert.equal(of('videoGame', 'Game Boy Advance'), 'gameBoyAdvance');
  assert.equal(of('videoGame', 'Wii'), 'disc');
  assert.equal(of('vinyl', 'Tom Misch'), 'vinyl');
  assert.equal(of('digitalGame', 'PC'), 'digitalGame');
  assert.equal(of('gameHardware', 'Nintendo 64', 'Nintendo 64'), 'console');
  assert.equal(of('gameHardware', 'NES', 'NES Controller'), 'accessory');
});
