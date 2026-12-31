// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCollectionCSV } from '../web/js/io.js';
import { newItem } from '../web/js/model.js';

const csv = `UserRecordType,Category,Platform,Title
Collection,Games,NES/Famicom,Metroid
Collection,Games,Nintendo Game Boy,Tetris
Collection,Games,Nintendo Game Boy Color,Tetris
Collection,Peripherals,NES/Famicom,NES Controller
`;

test('GAMEYE’s "NES/Famicom" is an NES', () => {
  assert.deepEqual(parseCollectionCSV(csv, []).items.map((i) => i.artist), ['NES', 'Nintendo Game Boy', 'Nintendo Game Boy Color', 'NES']);
});

test('importing again adds nothing, whichever name the NES games have', () => {
  const { items } = parseCollectionCSV(csv, []);
  assert.equal(parseCollectionCSV(csv, items).items.length, 0);
  const before = items.map((i) => newItem({ ...i, artist: i.artist.replace(/^NES$/, 'NES/Famicom') }));
  assert.equal(parseCollectionCSV(csv, before).items.length, 0);
});
