import test from 'node:test';
import assert from 'node:assert/strict';
import { hardwarePlan, rankHardware } from '../web/js/covers.js';

const photos = (names) => names.map((detail) => ({ id: detail, detail, _file: `${detail}.jpg`, source: 'Wikimedia Commons' }));
const ranked = (item, names) => rankHardware(hardwarePlan(item), photos(names)).map((c) => c.detail);

test('a special console is searched by color and edition', () => {
  const plan = hardwarePlan({ title: 'Funtastic Jungle Green Nintendo 64 System', artist: 'Nintendo 64' });
  assert.equal(plan.platform, 'Nintendo 64');
  assert.ok(plan.searches.includes('nintendo 64 green') && plan.searches.includes('nintendo 64 console'));
});

test('sizes, selling words and long lists of contents are left out', () => {
  assert.deepEqual(hardwarePlan({ title: 'Steam Deck [256 GB]', artist: 'PC' }).searches, ['steam deck console']);
  assert.deepEqual(hardwarePlan({ title: 'Black Nintendo Wii System [Wii Sports + Wii Sports Resort + Wii MotionPlus]', artist: 'Nintendo Wii' }).searches, ['wii black', 'wii console']);
  assert.ok(hardwarePlan({ title: 'Quick Shot Python 2 Deluxe Digital Joystick', artist: 'NES/Famicom' }).searches.includes('quickshot python'));
  assert.deepEqual(hardwarePlan({ title: 'Console' }).searches, ['console']);
});

test('the right color comes first', () => {
  const item = { title: 'Funtastic Jungle Green Nintendo 64 System', artist: 'Nintendo 64' };
  assert.equal(ranked(item, ['N64 Console Orange', 'Nintendo 64 Console FL', 'N64JungleGreenSet', 'N64 motherboard'])[0], 'N64JungleGreenSet');
});

test('other consoles, other models and unrelated photos drop out or down', () => {
  const wii = ranked({ title: 'Nintendo Wii Console', artist: 'Nintendo Wii' }, ['Wii U Console and Gamepad', 'Nintendo Wii Mini Console FL', 'Wii Console', 'Wii Cake', 'Apple TV remote']);
  assert.equal(wii[0], 'Wii Console');
  assert.ok(!wii.includes('Wii U Console and Gamepad') && !wii.includes('Wii Cake') && !wii.includes('Apple TV remote'));
  assert.deepEqual(ranked({ title: 'PORTHOLIC Wii to HDMI Converter 1080P for Full HD Device', artist: 'Nintendo Wii' }, ['DVI to HDMI converter pin', 'Wii Console']), []);
  assert.equal(ranked({ title: 'Nintendo NES Controller', artist: 'NES/Famicom' }, ['Nintendo Super NES Controller', 'NES Console Set', 'NES Controller Flat'])[0], 'NES Controller Flat');
});
