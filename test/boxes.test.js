import assert from 'node:assert/strict';
import test from 'node:test';
import { bestBack, launchBoxConsole } from '../web/js/boxes.js';
import { readExtras, wantsBoxBack, withBoxBack, withoutPicture } from '../web/js/extras.js';
import { newItem } from '../web/js/model.js';

test('consoles have LaunchBox’s names, however they are written', () => {
  for (const [text, name] of [['NES', 'Nintendo Entertainment System'], ['Nintendo Game Boy', 'Nintendo Game Boy'], ['Game Boy Color', 'Nintendo Game Boy Color'],
    ['Nintendo 64', 'Nintendo 64'], ['PS2', 'Sony Playstation 2'], ['Sega Genesis', 'Sega Genesis'], ['Nintendo Switch', 'Nintendo Switch'], ['pc', 'Windows'], [' Vectrex ', 'Vectrex']]) assert.equal(launchBoxConsole(text), name);
});

test('the American box comes first, a scan before a redrawn one, and the Japanese one for a Famicom', () => {
  const backs = [{ file: 'j', region: 'Japan' }, { file: 'e', region: 'Europe' }, { file: 'r', region: 'North America', redrawn: true }, { file: 'n', region: 'North America' }, { file: 'm', region: 'North America' }];
  assert.equal(bestBack(backs, 'NES').file, 'n');
  assert.equal(bestBack(backs, 'Famicom').file, 'j');
  assert.equal(bestBack(backs.slice(0, 2)).file, 'e');
  assert.equal(bestBack([]), null);
});

test('a back is looked for once, and stays away when you remove it', () => {
  let game = newItem({ format: 'videoGame', title: 'Sample', hasArtwork: true });
  assert.equal(wantsBoxBack({ ...game, hasArtwork: false }), false);
  assert.equal(wantsBoxBack({ ...game, format: 'digitalGame' }), false);
  assert.equal(wantsBoxBack({ ...game, extras: '{"list":[{"id":"A","kind":"back"}]}' }), false);
  assert.equal(wantsBoxBack(game), true);
  game = { ...game, ...withBoxBack(game, { id: 'B', w: 3, h: 4 }) };
  assert.deepEqual(readExtras(game).list, [{ id: 'B', w: 3, h: 4, kind: 'back', by: 'LaunchBox' }]);
  assert.equal(wantsBoxBack({ ...game, ...withoutPicture(game, { id: 'B' }) }), false);
});
