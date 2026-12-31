import test from 'node:test';
import assert from 'node:assert/strict';
import { cartColor, dyes } from '../web/js/cart.js';

test('a cartridge in a console takes its game\'s color, and its label stays', () => {
  const shapes = ['#a9abb0', '#ffffff', '#7d8086', '#e0b32c', '#c8432f'];
  const to = dyes(shapes, cartColor({ title: 'Pokémon Red', artist: 'Nintendo Game Boy' }, 'gameBoy'));
  assert.deepEqual(Object.keys(to), ['#a9abb0', '#7d8086']);
  assert.notEqual(to['#a9abb0'], '#a9abb0');
  assert.deepEqual(dyes(shapes, cartColor({ title: 'Tetris', artist: 'Nintendo Game Boy' }, 'gameBoy')), {});
});
