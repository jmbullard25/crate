// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copiesOf, matches, newItem, normalize, originalityText, withCopy, withCopyChanged, withoutCopy } from '../web/js/model.js';
import { exportCSV, parseCollectionCSV } from '../web/js/io.js';
import { mergeOf } from '../web/js/duplicates.js';
import { inventory } from '../web/js/value.js';

const gbc = (fields) => newItem({ title: 'Game Boy Color', artist: 'Game Boy Color', format: 'gameHardware', originality: 'modified', mods: 'LCD screen\n New shell \n', dateAdded: '2020-01-02T03:04:05.000Z', ...fields });

test('says what was changed, and only on hardware', () => {
  assert.equal(originalityText('gameHardware', gbc()), 'Modified: LCD screen, New shell');
  assert.equal(originalityText('gameHardware', gbc({ mods: '' })), 'Modified');
  assert.equal(originalityText('gameHardware', gbc({ originality: 'original' })), 'All Original');
  assert.equal(originalityText('gameHardware', gbc({ originality: '' })), '');
  assert.equal(originalityText('vinyl', gbc()), '');
  for (const originality of [undefined, 'nonsense', 'constructor', 3]) assert.equal(normalize({ originality }).originality, '');
});

test('search finds it', () => {
  assert.ok(matches(gbc(), 'modified') && matches(gbc(), 'lcd'));
  assert.ok(!matches(gbc({ originality: 'original' }), 'lcd'));
});

test('each copy has its own', () => {
  const item = gbc();
  Object.assign(item, withCopy(item));
  assert.deepEqual(copiesOf(item).map((c) => c.originality), ['modified', '']);
  Object.assign(item, withCopyChanged(item, '2', { originality: 'original' }));
  assert.deepEqual(inventory([item]).map((r) => r.about), ['Modified: LCD screen, New shell', 'All Original']);
  Object.assign(item, withoutCopy(item, ''));
  assert.deepEqual([item.originality, item.mods], ['original', '']);
});

test('spreadsheet export and back', () => {
  const item = gbc();
  Object.assign(item, withCopy(item, { originality: 'original', dateAdded: '2021-01-02T03:04:05.000Z' }));
  assert.deepEqual(copiesOf(parseCollectionCSV(exportCSV([item]), []).items[0]), copiesOf(item));
});

test('merging into one keeps it', () => {
  const { keep, changes } = mergeOf([gbc({ originality: '', mods: '', notes: 'x', year: 1998 }), gbc()], { single: true });
  assert.deepEqual([{ ...keep, ...changes }.originality, { ...keep, ...changes }.mods], ['modified', gbc().mods]);
});
