// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consoleNames } from '../web/js/barcode.js';
import { DRAWINGS } from '../web/js/consoles.js';
import { AS_PHOTO, drawingOf, drawnAs, drawnConsoles, gamesFor, hardwareColors } from '../web/js/hardware.js';
import { newItem } from '../web/js/model.js';

const thing = (title, artist = '', more = {}) => newItem({ format: 'gameHardware', title, artist, hasArtwork: true, ...more });
const drawn = (...of) => { const d = drawnAs(thing(...of)); return d && [d.kind, hardwareColors(d)[d.color]?.name].filter(Boolean).join(', '); };

test('every console Crate offers has a drawing', () => {
  assert.deepEqual([...consoleNames, 'PC'].filter((name) => !drawnConsoles.includes(name)), []);
  for (const name of [...consoleNames, 'PC']) assert.ok(DRAWINGS[drawnAs(thing(`${name} Console`, name)).kind], name);
});

test('the drawings are whole', () => {
  for (const [kind, d] of Object.entries(DRAWINGS)) {
    const svg = d.draw('id');
    assert.ok(!/undefined|NaN|\[object/.test(svg), kind);
    assert.ok(d.d > 1 && d.d < 6 && d.crop.length === 4 && typeof d.pose === 'function', kind);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.every((id) => id.startsWith('id')) && new Set(ids).size === ids.length, `${kind} has names of its own`);
  }
});

test('the drawing and its color come from the title', () => {
  for (const [title, artist, want] of [
    ['Nintendo NES Console', 'NES', 'nes'], ['Funtastic Jungle Green Nintendo 64 System', 'Nintendo 64', 'n64, Jungle Green'], ['Nintendo 64 Console', 'Nintendo 64', 'n64, Charcoal'],
    ['Pokémon Game Boy Color', 'Nintendo Game Boy Color', 'gbc, Pokémon Yellow'], ['Game Boy Color, Teal', 'Nintendo Game Boy Color', 'gbc, Teal'], ['Game Boy Color', 'Nintendo Game Boy Color', 'gbc, Grape'],
    ['Black Nintendo Wii System [Wii Sports + Wii Sports Resort + Wii MotionPlus]', 'Nintendo Wii', 'wii, Black'], ['Wii Console', 'Nintendo Wii', 'wii, White'],
    ['Switch 2 (Mario Kart Bundle)', 'Nintendo Switch 2', 'switch2'], ['Nintendo Switch with Gray Joy-Con', 'Nintendo Switch', 'switch, Gray'], ['Xbox 360 Elite', 'Xbox 360', 'xbox360, Elite Black'],
    ['Sega Genesis with 2 Controllers', 'Sega Genesis', 'genesis'], ['Gaming PC', 'PC', 'pc'],
  ]) assert.equal(drawn(title, artist), want, title);
});

test('accessories get their own drawing, or keep their photo', () => {
  for (const [title, artist, want] of [
    ['Nintendo NES Controller', 'NES', 'nespad'], ['Wii Remote (Black)', 'Nintendo Wii', 'remote, Black'], ['White Wii Remote Controller', 'Nintendo Wii', 'remote, White'],
    ['Quick Shot Python 2 Deluxe Digital Joystick', 'NES', 'python'], ['PORTHOLIC Wii to HDMI Converter 1080P for Full HD Device', 'Nintendo Wii', 'hdmi'],
    ['Nintendo 64 Controller', 'Nintendo 64', null], ['NES Zapper', 'NES', null], ['PlayStation Memory Card', 'PlayStation', null], ['Game Boy Camera', 'Nintendo Game Boy', null], ['Super Game Boy', 'Super Nintendo', null],
  ]) assert.equal(drawn(title, artist), want, title);
});

test('models that look different keep their photo, and without one there is a plain drawing', () => {
  for (const [title, artist] of [['Steam Deck [256 GB]', 'PC'], ['Game Boy Advance SP', 'Game Boy Advance'], ['Nintendo Switch Lite', 'Nintendo Switch'], ['Xbox Series S', 'Xbox Series X'], ['Something', '']]) {
    assert.equal(drawn(title, artist), null, title);
    assert.equal(drawnAs(thing(title, artist, { hasArtwork: false })).kind, 'other', title);
  }
  assert.equal(drawnAs(newItem({ format: 'videoGame', title: 'Wii Sports', artist: 'Nintendo Wii' })), null);
});

test('a color or the photo can be chosen by hand', () => {
  const item = thing('Nintendo 64 Console', 'Nintendo 64', { vinylColor: 'Ice Blue' }), { color, by } = drawnAs(item);
  assert.deepEqual([hardwareColors({ kind: 'n64' })[color].name, by], ['Ice Blue', 'you']);
  assert.equal(drawingOf({ ...item, vinylColor: AS_PHOTO }), null);
  assert.equal(drawingOf({ ...item, vinylColor: AS_PHOTO, hasArtwork: false }).kind, 'n64');
});

test('your own games go in, those with a cover first', () => {
  const game = (title, artist, more) => newItem({ format: 'videoGame', title, artist, ...more });
  const items = [game('Metroid', 'NES', { hasArtwork: true }), game('Excitebike', 'NES'), game('Zelda', 'NES', { hasArtwork: true, isWishlist: true }), game('Tetris', 'Nintendo Game Boy', { hasArtwork: true })];
  assert.deepEqual(gamesFor(thing('NES Console', 'NES'), items).map((i) => i.title), ['Metroid']);
  assert.deepEqual(gamesFor(thing('Nintendo Game Boy', 'Nintendo Game Boy'), items).map((i) => i.title), ['Tetris']);
  assert.deepEqual(gamesFor(thing('Xbox', 'Xbox'), items), []);
});
