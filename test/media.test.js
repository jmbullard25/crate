// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORMAT_KEYS, newItem, normalize } from '../web/js/model.js';
import { consoleNamed, consoleNames } from '../web/js/barcode.js';
import { discogs } from '../web/js/covers.js';
import { sync } from '../web/js/sync.js';
import { gameMedium, hasDrawing, kitKey, mediumOf } from '../web/js/media.js';
import { cartColor, cartColorName, dyed, hasShell, packCartColor } from '../web/js/cart.js';
import { changeVinylColor, colorName, packVinylColor, readVinylColor, recordCount, vinylColor, vinylColorName, vinylRecords, withRecordColor, withRecordCount } from '../web/js/vinyl.js';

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

test('what the records look like that say more than a color', () => {
  for (const [text, name] of [
    ['LP · Mercury Blue, 180g, Gatefold', 'Teal'], ['LP · Custard', 'Mustard'], ['LP · Smoky Clear, 180g', 'See-through Gray'], ['LP · Marbled', 'Cream & Gray Marbled'], ['LP · Magenta & Black Galaxy', 'Black & Hot Pink Smoke'],
    ['LP · Clear W/ Red, Blue, & Yellow Splatter', 'Clear, Red, Blue & Yellow Splatter'], ['LP · Blue With Rainbow Spatter', 'Blue, Red, Cream & Dark Green Splatter'], ['LP · Clear w/ White Splatter ["Spilled Milk"]', 'Clear & White Splatter'],
    ['LP · Translucent Red With Black Splatter', 'See-through Red & Black Splatter'], ['LP · Blue Color-In-Color, White', 'Blue & White Rings'],
  ]) assert.equal(named(text), name, text);
});

test('a color set by hand wins, and nonsense is ignored', () => {
  const item = newItem({ format: 'vinyl', pressing: 'LP · Blue' });
  assert.deepEqual([vinylColor(item).colors, vinylColor(item).by], [['Blue'], 'Discogs']);
  item.vinylColor = packVinylColor({ look: 'Splatter', colors: ['Red', 'Black', '#12ab9f'], clear: true, amount: 'A Lot' });
  assert.equal(item.vinylColor, 'Splatter, See-through, A Lot, Red, Black, #12ab9f');
  assert.deepEqual(vinylColor(item), { look: 'Splatter', colors: ['Red', 'Black', '#12ab9f'], clear: true, amount: 'A Lot', by: 'you' });
  assert.equal(vinylColorName(vinylColor(item)), 'See-through Red, Black & Turquoise Splatter');
  assert.equal(colorName('#1c1c1c'), 'Black');
  for (const nonsense of ['Plaid, Red', 'Solid', 'Solid, Reddish', 'Solid, #12', 'Photo, https://example.com/a.jpg', 'Photo']) assert.deepEqual(vinylColor({ ...item, vinylColor: nonsense }).colors, ['Blue'], nonsense);
  assert.deepEqual([normalize({}).pressing, normalize({}).vinylColor], ['', '']);
});

test('colors chosen in an earlier version still count', () => {
  const by = (vinylColorText) => vinylColorName(vinylColor(newItem({ format: 'vinyl', vinylColor: vinylColorText })));
  assert.deepEqual(['See-through, Red', 'Swirl, Red, White', 'Solid, Gold', 'Picture Disc, Black'].map(by), ['See-through Red', 'Red & White Swirl', 'Gold', 'Picture Disc']);
});

test('a pattern gets as many colors as it needs, and a photo is kept whole', () => {
  const now = vinylColor(newItem({ format: 'vinyl', pressing: 'LP · White' }));
  assert.equal(changeVinylColor(now, { look: 'Swirl' }), 'Swirl, White, Black');
  assert.equal(changeVinylColor({ ...now, colors: ['Red', 'Blue'] }, { look: 'Solid' }), 'Solid, Red');
  const photo = 'data:image/jpeg;base64,/9j/4AAQ+w==', kept = changeVinylColor(now, { look: 'Photo', photo });
  assert.deepEqual([vinylColor({ vinylColor: kept, pressing: '' }).photo, vinylColorName(vinylColor({ vinylColor: kept, pressing: '' }))], [photo, 'From a Photo']);
  assert.equal(changeVinylColor(vinylColor({ vinylColor: kept, pressing: '' }), { look: 'Solid' }), 'Solid, Black');
});

test('every record in the sleeve, with its size and color', () => {
  const names = (item) => vinylRecords(item).map((r) => `${r.inches} ${vinylColorName(r)}`);
  const item = newItem({ format: 'vinyl', pressing: '2 × LP, Album · Red\n1 × 7", Single · Blue' });
  assert.deepEqual(names(item), ['12 Red', '12 Red', '7 Blue']);
  const sides = (exact) => newItem({ format: 'vinyl', pressing: 'LP', tracks: JSON.stringify({ exact, list: [{ n: 'A1' }, { n: 'D2' }, { n: '' }] }) });
  assert.deepEqual([recordCount(sides(true)), recordCount(sides(false)), recordCount(newItem({ format: 'vinyl' }))], [2, 1, 1]);
  item.vinylColor = withRecordColor(item, 1, 'Swirl, White, Black');
  assert.equal(item.vinylColor, 'Discogs\nSwirl, White, Black\nDiscogs');
  assert.deepEqual(names(item), ['12 Red', '12 White & Black Swirl', '7 Blue']);
  item.vinylColor = withRecordCount(item, 2);
  assert.equal(item.vinylColor, '2 ×\nDiscogs\nSwirl, White, Black');
  item.vinylColor = withRecordColor(item, null, 'Solid, Gold');
  assert.deepEqual([item.vinylColor, names(item)], ['2 ×\nSolid, Gold', ['12 Gold', '12 Gold']]);
  item.vinylColor = withRecordCount({ ...item, vinylColor: withRecordColor(item, null, '') }, 3);
  assert.equal(item.vinylColor, '');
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

test('the color of a cartridge', () => {
  const game = (title, artist, vinylColor = '') => newItem({ format: 'videoGame', title, artist, vinylColor });
  const name = (item) => cartColorName(cartColor(item, mediumOf(item)));
  assert.deepEqual([name(game('Star Fox 64', 'Nintendo 64')), name(game('Donkey Kong 64', 'Nintendo 64')), name(game('Tony Hawk’s Pro Skater 2', 'N64')), name(game('Pokémon Red Version', 'Game Boy')), name(game('Pokémon: Sapphire Version', 'GBA'))],
    ['Usual Color', 'Yellow', 'Yellow', 'Red', 'See-through Blue']);
  const mine = game('Donkey Kong 64', 'Nintendo 64', packCartColor({ color: 'Green', clear: true }));
  assert.deepEqual([mine.vinylColor, name(mine), cartColor(mine, 'n64').by], ['Solid, See-through, Green', 'See-through Green', 'you']);
  assert.equal(name(game('Star Fox 64', 'N64', 'Splatter, Red, Black')), 'Usual Color'); // it was a record before
  assert.deepEqual(['n64', 'card', 'disc', 'huCard'].map(hasShell), [true, true, false, false]);
  const html = '<svg viewBox="0 0 10 10"><path d="M0 0" fill="#8e8f92"/><text>#8e8f92</text></svg>';
  assert.equal(dyed(html, 'nes', { color: '#8e8f92', clear: false, by: '' }), html);
  assert.equal(dyed(html, 'nes', { color: '#cf2b2b', clear: false, by: 'you' }), html.replace('"#8e8f92"', '"#cf2b2b"'));
  assert.match(dyed(html, 'nes', { color: '#cf2b2b', clear: true, by: 'you' }), /fill="#cf2b2b" fill-opacity/);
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
  answer({ formats: [{ name: 'Vinyl', qty: '2', text: 'Red', descriptions: ['LP', 'Album'] }, { name: 'Vinyl', qty: '1', text: '', descriptions: ['7"', 'Single'] }] });
  assert.equal(await discogs.pressing(1), '2 × LP, Album · Red\n1 × 7", Single');
  answer({ tracks: [] });
  await assert.rejects(discogs.pressing(1));
});
