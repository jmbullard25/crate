// Run with: node --test test/*.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consoleNames } from '../web/js/barcode.js';
import { DRAWINGS } from '../web/js/lively.js';
import { AS_PHOTO, drawingOf, drawnAs, drawnConsoles, gamesFor, hardwareColors, isAccessory, packHardwareColor, swapsGames, turnsFor } from '../web/js/hardware.js';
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
    const part = { style: {}, setAttribute: (name, value) => assert.ok(!/undefined|NaN/.test(value), `${kind}, ${name}: ${value}`) }, parts = new Proxy({}, { get: () => part });
    for (let t = 0; t <= d.d; t += 0.1) d.pose(parts, t);
    d.tint?.(parts, 0);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.every((id) => id.startsWith('id')) && new Set(ids).size === ids.length, `${kind} has names of its own`);
  }
});

test('the drawing and its color come from the title', () => {
  for (const [title, artist, want] of [
    ['Nintendo NES Console', 'NES', 'nes'], ['Funtastic Jungle Green Nintendo 64 System', 'Nintendo 64', 'n64, Jungle Green'], ['Nintendo 64 Console', 'Nintendo 64', 'n64, Charcoal'],
    ['Pokémon Game Boy Color', 'Nintendo Game Boy Color', 'gbc, Pokémon Yellow'], ['Game Boy Color [Pokemon Special Edition]', 'Nintendo Game Boy Color', 'gbc, Pokémon Yellow'], ['Yellow Pokémon Game Boy Color', 'Nintendo Game Boy Color', 'gbc, Pokémon Yellow'],
    ['Game Boy Color, Yellow', 'Nintendo Game Boy Color', 'gbc, Yellow'], ['Game Boy Color, Teal', 'Nintendo Game Boy Color', 'gbc, Teal'], ['Game Boy Color', 'Nintendo Game Boy Color', 'gbc, Grape'],
    ['Black Nintendo Wii System [Wii Sports + Wii Sports Resort + Wii MotionPlus]', 'Nintendo Wii', 'wii, Black'], ['Wii Console', 'Nintendo Wii', 'wii, White'],
    ['Switch 2 (Mario Kart Bundle)', 'Nintendo Switch 2', 'switch2'], ['Nintendo Switch with Gray Joy-Con', 'Nintendo Switch', 'switch, Gray'], ['Xbox 360 Elite', 'Xbox 360', 'xbox360, Elite Black'],
    ['Sega Genesis with 2 Controllers', 'Sega Genesis', 'genesis'], ['Gaming PC', 'PC', 'pc'],
  ]) assert.equal(drawn(title, artist), want, title);
});

test('accessories get their own drawing, or the one for any brand', () => {
  for (const [title, artist, want] of [
    ['Nintendo NES Controller', 'NES', 'nespad'], ['Wii Remote (Black)', 'Nintendo Wii', 'remote, Black'], ['White Wii Remote Controller', 'Nintendo Wii', 'remote, White'],
    ['Quick Shot Python 2 Deluxe Digital Joystick', 'NES', 'python'], ['PORTHOLIC Wii to HDMI Converter 1080P for Full HD Device', 'Nintendo Wii', 'hdmi'],
    ['Super Nintendo Controller', 'Super Nintendo', 'snespad, Super Nintendo'], ['Controller', 'Super Famicom', 'snespad, Super Famicom'], ['Nintendo 64 Controller (Grape Purple)', 'Nintendo 64', 'n64pad, Grape Purple'],
    ['GameCube Controller, Platinum', 'GameCube', 'gcpad, Platinum'], ['WaveBird Wireless Controller', 'GameCube', 'wavebird, Gray'], ['Memory Card 251', 'GameCube', 'gcCard, Black'],
    ['Wii Nunchuk', 'Nintendo Wii', 'nunchuk, White'], ['Classic Controller', 'Nintendo Wii', 'classic, White'], ['Wii Wheel', 'Nintendo Wii', 'wiiWheel'], ['Wii Balance Board', 'Nintendo Wii', 'balanceBoard, White'],
    ['Joy-Con Pair, Neon Red / Neon Blue', 'Nintendo Switch', 'joycon, Neon Blue and Red'], ['Nintendo Switch Pro Controller', 'Nintendo Switch', 'switchpro, Black'], ['Switch 2 Pro Controller', 'Nintendo Switch 2', 'switchpro, Light Gray Sticks'],
    ['NES Zapper', 'NES', 'zapper, Gray'], ['Orange NES Zapper Light Gun', 'NES', 'zapper, Orange'], ['Power Glove', 'NES', 'powerglove'], ['R.O.B. the Robot', 'NES', 'rob'], ['Game Genie', 'NES', 'gameGenie'], ['Super Scope 6', 'Super Nintendo', 'superscope'],
    ['Super Game Boy', 'Super Nintendo', 'superGameBoy'], ['Game Boy Camera', 'Nintendo Game Boy', 'gbCamera, Red'], ['Game Boy Printer', 'Nintendo Game Boy', 'gbPrinter'], ['Rumble Pak', 'Nintendo 64', 'rumblePak'], ['N64 Expansion Pak', 'Nintendo 64', 'expansionPak'], ['DK Bongos', 'GameCube', 'bongos'],
    ['PlayStation DualShock Controller', 'PlayStation', 'dualshock, Gray'], ['DualShock 2', 'PlayStation 2', 'dualshock, Black'], ['DualShock 2 (Satin Silver)', 'PlayStation 2', 'dualshock, Satin Silver'], ['Sixaxis Wireless Controller', 'PlayStation 3', 'dualshock3, Black'],
    ['DualShock 4 Wireless Controller, Magma Red', 'PlayStation 4', 'dualshock4, Magma Red'], ['DualSense Wireless Controller', 'PlayStation 5', 'dualsense, White'], ['PlayStation Memory Card', 'PlayStation', 'ps1Card, Gray'], ['Memory Card (8 MB)', 'PlayStation 2', 'ps2Card, Black'],
    ['PlayStation Move Motion Controller', 'PlayStation 3', 'psMove'], ['PlayStation VR Headset', 'PlayStation 4', 'psvr'],
    ['Xbox Controller S', 'Xbox', 'controllerS, Black'], ['Xbox "Duke" Controller', 'Xbox', 'duke, Black'], ['Xbox 360 Wireless Controller, Black', 'Xbox 360', 'pad360, Black'], ['Kinect Sensor', 'Xbox 360', 'kinect'], ['Xbox Wireless Controller - Robot White', 'Xbox Series X', 'xboxPad, Robot White'], ['Guitar Hero III Les Paul Controller', 'Xbox 360', 'guitar, Black Les Paul'],
    ['Sega Genesis Controller', 'Sega Genesis', 'gen3'], ['Genesis 6-Button Arcade Pad', 'Sega Genesis', 'gen6'], ['Saturn Controller', 'Sega Saturn', 'saturnPad, Black'], ['Dreamcast Controller', 'Sega Dreamcast', 'dcPad'], ['VMU, Blue', 'Sega Dreamcast', 'vmu, Blue'], ['Control Pad', 'Sega Master System', 'smsPad'], ['Atari 2600 Joystick', 'Atari 2600', 'cx40'],
    ['Mad Catz GameCube Controller', 'GameCube', 'anyPad, Gray'], ['NES Advantage', 'NES', 'anyPad, Gray'], ['NES Advantage Joystick', 'NES', 'anyPad, Gray'], ['DualSense Charging Station', 'PlayStation 5', 'anyGear, White'], ['Xbox Elite Wireless Controller Series 2', 'Xbox One', 'anyPad, Gray'], ['Nintendo 64 Controller Pak', 'Nintendo 64', 'anyGear, White'], ['Nintendo 64 Jumper Pak', 'Nintendo 64', 'anyGear, White'], ['Wii U Pro Controller', 'Wii U', 'anyPad, Gray'], ['PlayStation VR2', 'PlayStation 5', 'anyGear, White'], ['Kinect', 'Xbox One', 'anyGear, White'], ['Game Genie', 'Sega Genesis', 'anyGear, White'],
  ]) assert.equal(drawn(title, artist), want, title);
});

test('one drawing for every other controller and one for other accessories, in the color of the title or the one picked', () => {
  for (const [title, artist, want] of [
    ['Mobapad C2 Lite', 'Nintendo Switch 2', 'anyPad, Gray'], ['8BitDo Ultimate 2.4G, White', '', 'anyPad, White'], ['8BitDo Pro 2', 'Nintendo Switch', 'anyPad, Gray'], ['8BitDo Ultimate 2.4G Controller with Charging Dock (Black)', '', 'anyPad, Black'], ['Retro Fighters Brawler64 Controller, Red', 'Nintendo 64', 'anyPad, Red'],
    ['8BitDo Charging Dock', 'Nintendo Switch', 'anyGear, White'], ['8BitDo Retro Mechanical Keyboard', '', 'anyGear, White'], ['Kaico PS2 to HDMI Adapter, Black', 'PlayStation 2', 'anyGear, Black'], ['EyeToy', 'PlayStation 2', 'anyGear, White'],
    ['Switch Carrying Case', 'Nintendo Switch', null], ['Super Nintendo Manual', 'Super Nintendo', null], ['Hyperkin RetroN 2', 'NES', null],
  ]) assert.equal(drawn(title, artist), want, title);
  const mine = thing('Thingamajig', '', { vinylColor: 'Other Controller, Teal' });
  assert.equal(drawn('Thingamajig', '', { vinylColor: 'Other Controller, Teal' }), 'anyPad, Teal');
  assert.equal(drawn('Blue Thingamajig', 'NES', { vinylColor: 'Other Accessory' }), 'anyGear, Blue');
  assert.ok(isAccessory(mine));
  assert.equal(packHardwareColor(mine, 'Red'), 'Other Controller, Red');
  assert.equal(packHardwareColor(mine), 'Other Controller');
  assert.equal(packHardwareColor(thing('NES Zapper', 'NES'), 'Orange'), 'Orange');
  const photo = { ...mine, vinylColor: packHardwareColor(mine, AS_PHOTO) };
  assert.equal(drawingOf(photo), null);
  assert.equal(drawnAs(photo).kind, 'anyPad');
});
test('a guitar has one drawing, whatever game or console it is for', () => {
  for (const [title, artist] of [['Guitar Hero SG Controller', 'PlayStation 2'], ['Guitar Hero World Tour Guitar', 'Nintendo Wii'], ['Rock Band Fender Stratocaster', 'Xbox 360'], ['Guitar Hero Live Guitar', 'PlayStation 4'], ['Mad Catz Rock Band 3 Wireless Guitar', 'PlayStation 3'], ['Guitar Hero Guitar', '']]) {
    assert.equal(drawnAs(thing(title, artist))?.kind, 'guitar', title);
  }
  assert.equal(drawn('Guitar Strap', 'Xbox 360'), null);
  assert.equal(drawn('Rock Band Guitar and Drum Kit', 'Xbox 360').split(',')[0], 'guitar');
  assert.equal(drawn('Guitar Hero Drum Kit', 'Xbox 360'), 'anyGear, White');
});

test('models that look different keep their photo, and without one there is a plain drawing', () => {
  for (const [title, artist] of [['Hyperkin RetroN 2', 'NES'], ['Anbernic RG35XX SP', ''], ['Miyoo Mini Flip', ''], ['Game Boy Advance SP', 'Game Boy Advance'], ['Nintendo Switch Lite', 'Nintendo Switch'], ['Xbox Series S', 'Xbox Series X'], ['Something', '']]) {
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
  items.push(game('Mario Golf', 'Nintendo Game Boy Color', { hasArtwork: true }), game('Pokémon Yellow Version', 'Nintendo Game Boy', { hasArtwork: true }));
  assert.deepEqual(gamesFor(thing('Game Boy Color [Pokemon Special Edition]', 'Nintendo Game Boy Color'), items).map((i) => i.title), ['Pokémon Yellow Version']);
  assert.deepEqual(gamesFor(thing('Game Boy Color, Teal', 'Nintendo Game Boy Color'), items).map((i) => i.title), ['Mario Golf']);
});

test('the screen shows the game that goes in', () => {
  const show = (kind, title, src) => {
    const parts = { game: { innerHTML: '', setAttribute() {}, querySelectorAll: (_, all = [...parts.game.innerHTML.matchAll(/data-p="([^"]+)"/g)]) => all.map(([, p]) => ({ dataset: { p }, setAttribute: (name, value) => assert.ok(!/undefined|NaN/.test(value), `${title}, ${p}: ${value}`) })) } };
    DRAWINGS[kind].show(parts, title, src);
    for (let t = 0; t <= DRAWINGS[kind].d; t += 0.1) DRAWINGS[kind].pose(parts, t);
    assert.ok(!/undefined|NaN/.test(parts.game.innerHTML), title);
    return { parts, svg: parts.game.innerHTML };
  };
  for (const [title, part] of [['Pokémon Yellow Version: Special Pikachu Edition', 'foehp'], ['Pokemon Blue', 'foehp'], ['Dr. Mario', 'two'], ['Tetris', 'three'], ['Baseball', 'bat'], ['Frogger', 'frog'], ['Super Mario Bros. Deluxe', 'hero'], ['Mario Kart: Super Circuit', 'kart'],
    ['Mario Golf', 'start'], ['Metroid II: Return of Samus', 'start'], ['Pokémon Trading Card Game', 'start']]) assert.ok(show('gameBoy', title).parts[`g-${part}`], title);
  assert.match(show('gbc', 'Tom & <Jerry>').svg, /Tom &#38; &#60;Jerry&#62;/);
  assert.match(show('gbc', 'Mario Golf', 'blob:a').svg, /<image [^>]*href="blob:a"/);
});

test('a click on a Game Boy puts the next game in', () => {
  const game = (title, artist) => newItem({ format: 'videoGame', title, artist, hasArtwork: true });
  const items = [game('Dr. Mario', 'Nintendo Game Boy'), game('Pokémon Blue', 'Nintendo Game Boy'), game('Super Mario Bros. Deluxe', 'Nintendo Game Boy Color'), game('Metroid', 'NES')];
  const turns = (...of) => { const { games, first } = turnsFor(thing(...of), items); return [first, ...games.map((i) => i.title)]; };
  assert.deepEqual(turns('Game Boy Color [Pokemon Special Edition]', 'Nintendo Game Boy Color'), [1, 'Pokémon Blue', 'Dr. Mario', 'Super Mario Bros. Deluxe']);
  assert.deepEqual(turns('Game Boy Color, Teal', 'Nintendo Game Boy Color'), [1, 'Super Mario Bros. Deluxe', 'Dr. Mario', 'Pokémon Blue']);
  assert.deepEqual(turns('Nintendo Game Boy', 'Nintendo Game Boy'), [2, 'Dr. Mario', 'Pokémon Blue']);
  assert.ok(swapsGames(thing('Game Boy Advance', 'Nintendo Game Boy Advance')) && !swapsGames(thing('NES Console', 'NES')));
  for (const [kind, d] of Object.entries(DRAWINGS)) assert.ok(!d.swap || (d.swap < d.d && d.playOn), kind);
});

test('consoles by others have their own drawing, and play your games', () => {
  for (const [title, artist, want] of [
    ['Analogue Pocket - Transparent Purple', 'Analogue Pocket', 'analoguePocket, Transparent Purple'], ['Analogue Pocket', 'Nintendo Game Boy', 'analoguePocket, Black'], ['Analogue Pocket (Classic Indigo)', '', 'analoguePocket, Indigo'],
    ['Analogue Super Nt (SF)', 'Super Nintendo', 'superNt, SF'], ['Super Nt+', 'Analogue', 'superNt, Classic'], ['Analogue Mega Sg', 'Sega Genesis', 'megaSg, Black'], ['Analogue Nt Mini Noir', 'NES', 'ntMini, Noir'], ['Analogue 3D Jungle Green', 'Nintendo 64', 'analogue3D, Jungle Green'],
    ['Analogue Duo', '', 'analogueDuo, Black'], ['ModRetro Chromatic [Wave]', '', 'chromatic, Wave'], ['ModRetro M64', 'Nintendo 64', 'm64, Purple'], ['Hyperkin RetroN 5 Gaming Console', '', 'retron5, Black'], ['Hyperkin SupaBoy SFC', 'Super Nintendo', 'supaboy, Gray'],
    ['Evercade EXP', '', 'evercade, White'], ['Evercade VS', 'Evercade', 'evercadeVs, White'], ['Miyoo Mini Plus', '', 'miyooMini, Retro Gray'], ['Steam Deck [256 GB]', 'PC', 'steamDeck'],
  ]) assert.equal(drawn(title, artist), want, title);
  assert.equal(drawn('Analogue Pocket Dock', 'Analogue Pocket'), 'anyGear, White');
  assert.equal(drawn('Super Nintendo Console', 'Super Nintendo').split(',')[0], 'snes');
  const game = (title, artist) => newItem({ format: 'videoGame', title, artist, hasArtwork: true }), items = [game('Tetris', 'Nintendo Game Boy'), game('Wario Land 3', 'Nintendo Game Boy Color'), game('Metroid', 'NES')];
  assert.deepEqual(gamesFor(thing('Analogue Pocket'), items).map((i) => i.title), ['Tetris', 'Wario Land 3']);
  assert.deepEqual(gamesFor(thing('Analogue Nt mini'), items).map((i) => i.title), ['Metroid']);
});
