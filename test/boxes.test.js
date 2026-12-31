import assert from 'node:assert/strict';
import test from 'node:test';
import { bestBack, consoleFrom, launchBoxConsole, yoursFirst } from '../web/js/boxes.js';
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

test('a game found at LaunchBox gets the console’s usual name', () => {
  for (const [theirs, name] of [['Nintendo Entertainment System', 'NES'], ['Super Nintendo Entertainment System', 'Super Nintendo'], ['Sony Playstation 2', 'PlayStation 2'], ['Windows', 'PC'],
    ['Nintendo Switch 2', 'Nintendo Switch 2'], ['Nintendo 3DS', 'Nintendo 3DS'], ['Sega Genesis', 'Sega Genesis'], ['MS-DOS', 'MS-DOS'], ['Microsoft Xbox Series X/S', 'Xbox Series X']]) assert.equal(consoleFrom(theirs), name);
});

test('of games that fit equally well, those for your own consoles come first', () => {
  const games = [['a', 'Wii', 0], ['b', 'NES', 1], ['c', 'Wii', 1], ['d', 'N64', 1], ['e', 'N64', 2]].map(([title, artist, fit]) => ({ title, artist, fit }));
  const mine = [newItem({ format: 'videoGame', artist: 'N64' }), newItem({ format: 'vinyl', artist: 'NES' })];
  assert.equal(yoursFirst(games, mine).map((g) => g.title).join(''), 'adbce');
  assert.deepEqual(yoursFirst([], mine), []);
});
