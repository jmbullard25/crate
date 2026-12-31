// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORMAT_KEYS, newItem, normalize } from '../web/js/model.js';
import { consoleNamed, consoleNames } from '../web/js/barcode.js';
import { discogs } from '../web/js/covers.js';
import { sync } from '../web/js/sync.js';
import { gameMedium, hasDrawing, kitKey, mediumOf, packVinylColor, readVinylColor, vinylColor, vinylColorName } from '../web/js/media.js';

const named = (pressing) => vinylColorName(readVinylColor(pressing));

test('the color of a record as Discogs words it', () => {
  for (const [text, name] of [
    ['LP, Album · Blue Translucent', 'See-through Blue'], ['LP · Clear Red', 'See-through Red'], ['LP · Clear', 'Clear'], ['LP · Coke Bottle Clear', 'See-through Green'],
    ['LP · Red with Black Splatter', 'Red & Black Splatter'], ['LP · Black & White Marbled', 'Black & White Marbled'], ['LP · Half White/Half Pink', 'White & Pink Split'],
    ['LP · White [Cream]', 'White'], ['LP · Oxblood, 180g', 'Maroon'], ['LP, Club Edition, Stereo · Pink & Sky Blue Swirl', 'Pink & Sky Blue Swirl'], ['LP · Gray w/ White Swirl [Storm Cloud] 180g', 'Gray & White Swirl'],
    ['LP · Brown Opaque, 180g', 'Brown'], ['LP · Baby-Blue', 'Light Blue'], ['LP · Forest Green Translucent', 'See-through Dark Green'], ['LP · Blue/White', 'Blue & White Marbled'], ['LP · Red [Red With Black Splatter]', 'Red & Black Splatter'], ['LP, Picture Disc', 'Picture Disc'],
  ]) assert.equal(named(text), name, text);
});

test('words about something else than the record leave it black', () => {
  for (const text of ['', 'LP, Album, Reissue', 'LP · 180 Gram, Gatefold', 'LP · Red Labels', 'LP · Gold Foil Numbered', 'LP · Half-Speed Mastered', 'LP · White Label']) {
    assert.deepEqual([named(text), readVinylColor(text).found], ['Black', false], text);
  }
});

test('a color set by hand wins, and nonsense is ignored', () => {
  const item = newItem({ format: 'vinyl', pressing: 'LP · Blue' });
  assert.deepEqual([vinylColor(item).a, vinylColor(item).by], ['Blue', 'Discogs']);
  item.vinylColor = packVinylColor({ look: 'Splatter', a: 'Red', b: 'Black' });
  assert.equal(item.vinylColor, 'Splatter, Red, Black');
  assert.deepEqual([vinylColorName(vinylColor(item)), vinylColor(item).by], ['Red & Black Splatter', 'you']);
  assert.equal(packVinylColor({ look: 'Solid', a: 'Red', b: 'Black' }), 'Solid, Red');
  assert.equal(vinylColor({ ...item, vinylColor: 'Plaid, Red' }).a, 'Blue');
  assert.deepEqual([normalize({}).pressing, normalize({}).vinylColor], ['', '']);
});

test('what a game comes on', () => {
  for (const [medium, ...names] of [
    ['nes', 'NES', 'Nintendo Entertainment System', 'NES/Famicom', 'Famicom/NES'], ['famicom', 'Famicom'], ['snes', 'SNES', 'Super Nintendo', 'SNES/Super Famicom', 'Super Nintendo/Super Famicom'], ['superFamicom', 'Super Famicom'], ['n64', 'Nintendo 64'],
    ['gameBoy', 'Game Boy', 'GB'], ['gameBoyColor', 'Game Boy Color', 'Gameboy Colour', 'GBC'], ['gameBoyAdvance', 'Game Boy Advance', 'GBA', 'Nintendo Gameboy Advance'],
    ['ds', 'Nintendo DS'], ['ds3', 'Nintendo 3DS'], ['card', 'Nintendo Switch'], ['switch2', 'Nintendo Switch 2'], ['vita', 'PlayStation Vita'], ['umd', 'PSP'],
    ['miniDVD', 'GameCube'], ['disc', 'Sega CD', 'PS2', 'PlayStation', 'Wii', 'Wii U', 'Xbox 360', '3DO', 'PC', ''],
    ['cartridge', 'Sega Genesis', 'Genesis/Mega Drive', 'Sega Mega Drive/Genesis', 'Sega 32X', 'ColecoVision', 'Neo Geo Pocket'], ['masterSystem', 'Sega Master System'], ['gameGear', 'Sega Game Gear'], ['virtualBoy', 'Virtual Boy'],
    ['huCard', 'TurboGrafx-16', 'TurboGrafx-16/PC Engine'], ['neoGeo', 'Neo Geo'], ['atari', 'Atari 2600', 'Atari 7800'], ['lynx', 'Atari Lynx'], ['jaguar', 'Atari Jaguar'],
    ['intellivision', 'Intellivision'], ['floppy', 'Amiga', 'MS-DOS'], ['floppy5', 'Commodore 64'],
  ]) for (const name of names) assert.equal(gameMedium(name), medium, name);
  assert.deepEqual(['videoGame', 'gameHardware', 'other', 'cd'].map((format) => mediumOf(newItem({ format, artist: 'NES' }))), ['nes', 'box', 'box', 'cd']);
});

test('everything has a drawing, and every console a known medium', () => {
  for (const format of FORMAT_KEYS) if (!['gameHardware', 'other', 'videoGame'].includes(format)) assert.ok(hasDrawing(format), format);
  for (const name of consoleNames) assert.ok(hasDrawing(gameMedium(name)), name);
  assert.deepEqual(['atari', 'atari lynx', 'atari 7800', 'c64', 'sega 32x'].map((t) => consoleNamed(t)), ['Atari 2600', 'Atari Lynx', 'Atari 7800', 'Commodore 64', 'Sega 32X']);
});

test('what is drawn is only made again when it shows', () => {
  const item = newItem({ format: 'videoGame', artist: 'NES', title: 'A' });
  assert.equal(kitKey({ ...item, notes: 'x', artist: 'Nintendo Entertainment System' }), kitKey(item));
  assert.notEqual(kitKey({ ...item, artist: 'SNES' }), kitKey(item));
});

test('the pressing is about the vinyl in a set, and an older server says nothing', async () => {
  const answer = (body) => { sync.request = async () => ({ json: async () => body }); };
  answer({ formats: [{ name: 'CD', text: 'Red', descriptions: ['Album'] }, { name: 'Vinyl', text: 'Blue Translucent', descriptions: ['LP', 'Album'] }] });
  assert.equal(await discogs.pressing(1), 'LP, Album · Blue Translucent');
  answer({ formats: [{ name: 'Vinyl', text: '', descriptions: [] }] });
  assert.equal(await discogs.pressing(1), 'Vinyl');
  answer({ tracks: [] });
  await assert.rejects(discogs.pressing(1));
});
