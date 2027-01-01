import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interiorName } from '../web/js/interiors.js';

const game = (artist, onDisc = false) => interiorName({ format: 'videoGame', artist }, onDisc);

test('games on a cartridge come in a cardboard box, unless that console had cases', () => {
  for (const name of ['NES/Famicom', 'Super Nintendo', 'Nintendo 64', 'Nintendo Game Boy', 'Nintendo Game Boy Color', 'Nintendo Game Boy Advance', 'Atari 2600', 'Game Gear']) assert.equal(game(name), 'gray', name);
  for (const name of ['Sega Genesis', 'Master System', 'Nintendo DS']) assert.equal(game(name), 'black', name);
  assert.equal(game('Nintendo 3DS'), 'whitePlastic');
  assert.equal(game('Nintendo Switch'), 'clear');
});

test('games on a disc have the case of their console', () => {
  const cases = { Wii: 'whitePlastic', 'Wii U': 'blue', GameCube: 'black', PlayStation: 'jewel', PS1: 'jewel', 'PlayStation 2': 'black', 'PlayStation 3': 'clear', 'PlayStation 4': 'blue', PS5: 'blue', 'PlayStation Vita': 'blue', 'PlayStation Portable': 'clear', Xbox: 'green', 'Xbox 360': 'green', Dreamcast: 'jewel', PC: 'black' };
  for (const [name, is] of Object.entries(cases)) assert.equal(game(name, true), is, name);
});

test('music and films have the case of their format', () => {
  const cases = { cd: 'jewel', dvd: 'black', bluRay: 'blue', uhd: 'black', vhs: 'white', cassette: 'jewel' };
  for (const [format, is] of Object.entries(cases)) assert.equal(interiorName({ format, artist: '' }), is, format);
});
