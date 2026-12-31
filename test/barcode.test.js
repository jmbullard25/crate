// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.matchMedia ??= () => ({ matches: false });
const { barcodeDigits, barcodeKey, consoleChoices, consoleNamed, fromDiscogs, ownConsole, parseProduct, tidyBarcode, validBarcode } = await import('../web/js/barcode.js');

test('numbers', () => {
  assert.equal(barcodeDigits('04252614', 'UPCE'), '042100005264');
  assert.equal(tidyBarcode('0042100005264'), '042100005264');
  assert.equal(barcodeKey('0 42100 00526 4'), barcodeKey('0042100005264'));
  assert.equal(barcodeKey('none'), '');
  assert.ok(validBarcode('042100005264') && validBarcode('5099902988023'));
  assert.ok(!validBarcode('042100005265') && !validBarcode('123'));
});

const GAME = 'Software > Video Game Software', FILM = 'Media > DVDs & Videos';
for (const [title, category, want] of [
  ['Halo 3 (Microsoft Xbox 360, 2007)', GAME, { title: 'Halo 3', format: 'videoGame', artist: 'Xbox 360', year: 2007 }],
  ['The Legend of Zelda: Twilight Princess - Nintendo Wii', GAME, { title: 'The Legend of Zelda: Twilight Princess', format: 'videoGame', artist: 'Wii' }],
  ['Mario Kart DS (Nintendo DS)', GAME, { title: 'Mario Kart DS', format: 'videoGame', artist: 'Nintendo DS' }],
  ['New Super Mario Bros. Wii', GAME, { title: 'New Super Mario Bros. Wii', format: 'videoGame', artist: 'Wii' }],
  ['Super Smash Bros. Melee Nintendo GameCube', '', { title: 'Super Smash Bros. Melee', format: 'videoGame', artist: 'GameCube' }],
  ['Donkey Kong Country (Super Nintendo Entertainment System, 1994)', GAME, { title: 'Donkey Kong Country', format: 'videoGame', artist: 'Super Nintendo', year: 1994 }],
  ['Sony PlayStation 2 Console', 'Electronics > Video Game Consoles', { title: 'Sony PlayStation 2 Console', format: 'gameHardware', artist: 'PlayStation 2' }],
  ['The Dark Knight (DVD, 2008)', FILM, { title: 'The Dark Knight', format: 'dvd' }],
  ['Blade Runner 2049 [Blu-ray] [2017]', FILM, { title: 'Blade Runner 2049', format: 'bluRay' }],
  ['Frozen (Blu-ray + DVD + Digital HD)', FILM, { title: 'Frozen', format: 'bluRay' }],
  ['Jurassic Park VHS', '', { title: 'Jurassic Park', format: 'vhs' }],
  ['The Switch (DVD)', FILM, { title: 'The Switch', format: 'dvd' }],
  ['Fleetwood Mac - Rumours (CD)', 'Media > Music & Sound Recordings', { title: 'Rumours', artist: 'Fleetwood Mac', format: 'cd' }],
  ['Paper towels', 'Home & Garden', { title: 'Paper towels', format: null }],
]) test(title, () => assert.deepEqual(parseProduct({ title, category }), want));

test('a console keeps the spelling the collection uses', () => {
  const items = [{ format: 'videoGame', artist: 'Gamecube' }, { format: 'videoGame', artist: 'Nintendo NES' }, { format: 'videoGame', artist: 'Super Nintendo' }];
  assert.equal(ownConsole('GameCube', items), 'Gamecube');
  assert.equal(ownConsole('NES', items), 'Nintendo NES');
  assert.equal(ownConsole('Wii', items), 'Wii');
});

test('Discogs', () => {
  const m = fromDiscogs({ id: 7, title: 'Prince (2) - 1999 - Live', year: '1982', country: 'US', format: ['Vinyl', 'LP'], label: 'Warner', catno: 'none', genre: ['Rock'], style: [] });
  assert.deepEqual(m.fields, { title: '1999 - Live', artist: 'Prince', format: 'vinyl', year: 1982, label: 'Warner', catalogNumber: '', discogsID: 7 });
  assert.equal(m.detail, 'Vinyl, LP · US · 1982 · Warner · none');
});

test('a console is picked from your own names first, then the usual ones you don’t have', () => {
  const own = ['Nintendo Game Boy', 'Nintendo 64', 'NES/Famicom', 'PC'].sort();
  const choices = new Map(consoleChoices(own, 'NES/Famicom'));
  assert.deepEqual(choices.get('Your Consoles'), own);
  const rest = [...choices].slice(1).flatMap(([, names]) => names);
  for (const name of ['NES', 'Game Boy', 'Nintendo 64', 'PC']) assert.ok(!rest.includes(name), name);
  assert.ok(choices.get('Nintendo').includes('Game Boy Color') && choices.get('Sega').includes('Sega 32X') && choices.get('More').includes('3DO'));
  assert.ok(choices.get('Nintendo').includes('Famicom') && choices.get('Nintendo').includes('Super Famicom'), 'not the same as an NES');
  assert.deepEqual(['Famicom', 'Super Famicom', 'NES/Famicom', 'NES'].map(consoleNamed), ['Famicom', 'Super Famicom', 'NES', 'NES']);
  assert.deepEqual(consoleChoices(['Gamecube'], 'gamecube')[0][1].toSorted(), ['Gamecube', 'gamecube'].toSorted(), 'an item keeps its own spelling');
  assert.ok(!new Map(consoleChoices([])).has('Your Consoles'));
});
