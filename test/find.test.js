import assert from 'node:assert/strict';
import test from 'node:test';
import { albums, byFit, fitOf, formatsOf, fromArticle, ranked, readQuery, searchShelf, shelfOf } from '../web/js/find.js';

const release = (id, title, format, more = {}) => ({ id, title, format, year: '', country: 'US', label: 'L', catno: 'C', genre: ['Rock'], style: [], thumb: '', master: 1, have: 1, ...more });
const of = (title, artist = '') => ({ fields: { title, artist } });

test('a format at the end of a search says which one you mean', () => {
  for (const [typed, text, format] of [['jurassic park dvd', 'jurassic park', 'dvd'], ['Alien 4K Blu-ray', 'Alien', 'uhd'], ['jaws on vhs', 'jaws', 'vhs'], ['rumours  LP', 'rumours', 'vinyl'], ['thriller 8-track', 'thriller', 'eightTrack'],
    ['vinyl', 'vinyl', null], ['cd projekt', 'cd projekt', null], [' tetris nes ', 'tetris nes', null]]) assert.deepEqual(readQuery(typed), { text, format });
});

test('every format but Other is on one shelf', () => {
  assert.equal(shelfOf('gameHardware'), 'hardware');
  assert.equal(shelfOf('digitalGame'), 'game');
  assert.equal(shelfOf('uhd'), 'video');
  assert.deepEqual(formatsOf('game'), ['videoGame', 'digitalGame']);
  assert.ok(formatsOf('music').includes('cassette') && !formatsOf('music').includes('other'));
});

test('an album is one row for each format, and its versions the exact pressings', () => {
  const rows = albums([release(1, 'A (2) - B', ['Vinyl', 'LP'], { year: '2011', have: 5 }), release(2, 'A - B', ['CD', 'Album'], { year: '1984' }), release(3, 'A - B (Remastered)', ['Vinyl', 'LP'], { year: '1977', have: 9 }),
    release(4, 'A - B', ['File', 'MP3']), release(5, 'C - B', ['CD'], { master: null })]);
  assert.deepEqual(rows.map((r) => [r.fields.artist, r.fields.format, r.versions.length]), [['A', 'vinyl', 2], ['A', 'cd', 1], ['C', 'cd', 1]]);
  // Of several, nothing is claimed that only one of them has; the most common one lends its cover.
  assert.deepEqual([rows[0].fields.discogsID, rows[0].fields.label, rows[0].fields.catalogNumber, rows[0].fields.year, rows[0].coverOf], [null, '', '', 1977, 3]);
  assert.deepEqual([rows[1].fields.discogsID, rows[1].fields.label, rows[1].coverOf], [2, 'L', undefined]);
  assert.deepEqual(rows[0].versions.map((v) => v.fields.discogsID), [3, 1]);
});

test('an artist’s name brings up their albums, best known first, unless a better known album is called that', () => {
  const more = [{ master: 9, title: 'A - D', year: '1979', genre: ['Rock'], style: [], thumb: 't', have: 90 }, { master: 1, title: 'A - A', year: '1977', genre: [], style: [], thumb: '', have: 50 }];
  const results = [release(1, 'A - A', ['CD'], { have: 20 }), release(2, 'A - A', ['Vinyl'], { have: 30 }), release(3, 'X - A', ['CD'], { master: 4 })];
  assert.deepEqual(albums(results, more).map((r) => [r.fields.artist, r.fields.title, r.fields.format, r.master]), [['A', 'D', null, 9], ['A', 'A', 'cd', undefined], ['A', 'A', 'vinyl', undefined], ['X', 'A', 'cd', undefined]]);
  assert.equal(albums([], more, 'vinyl')[0].fields.format, 'vinyl');
  assert.deepEqual(albums([release(1, 'A - A', ['CD'], { have: 999 })], more).map((r) => r.fields.format), ['cd']);
});

test('films and series are told from everything else at Wikipedia', () => {
  const read = (title, description) => { const m = fromArticle({ title, description }); return m && [m.fields.title, m.fields.artist, m.fields.year, m.series]; };
  assert.deepEqual(read('Jurassic Park', '1993 film by Steven Spielberg'), ['Jurassic Park', 'Steven Spielberg', 1993, false]);
  assert.deepEqual(read('Prometheus (2012 film)', 'Film by Ridley Scott'), ['Prometheus', 'Ridley Scott', 2012, false]);
  assert.deepEqual(read('The Lost World: Jurassic Park', '1997 film directed by Steven Spielberg'), ['The Lost World: Jurassic Park', 'Steven Spielberg', 1997, false]);
  assert.deepEqual(read('The Office (American TV series)', 'American television sitcom (2005–2013)'), ['The Office', '', 2005, true]);
  assert.deepEqual(read('Star Wars: Ahsoka', 'American television series'), ['Star Wars: Ahsoka', '', null, true]);
  for (const [title, description] of [['Alien (franchise)', 'Science fiction horror and action franchise'], ['Steven Spielberg', 'American film director (born 1946)'], ['Jaws (soundtrack)', '1975 film soundtrack by John Williams'],
    ['Toy Story (franchise)', 'Disney media franchise created by Pixar'], ['James Burrows', 'American television director (1940–2026)'], ['List of Star Wars films', ''], ['Star Wars: Starfighter', 'Upcoming film directed by Shawn Levy'], ['Pilot (Lost)', '1st episode of the television series Lost'], ['Alien', undefined]]) assert.equal(read(title, description), null, title);
});

test('what’s called exactly that comes first, and a shelf without a real match stays away when another has one', () => {
  assert.equal(fitOf(of('Tetris', 'NES'), 'tetris nes'), 0);
  assert.equal(fitOf(of('Rumours', 'Fleetwood Mac'), 'fleetwood mac rum'), 1);
  assert.equal(fitOf(of('Jurassic Park'), 'jurasic park'), 2);
  assert.deepEqual(ranked({ game: [of('Preview Disc', 'GameCube')], hardware: [of('GameCube', 'GameCube')] }, 'gamecube'), ['hardware', 'game']);
  assert.deepEqual(byFit([of('Aliens'), of('Alien 3'), of('Alien')], 'alien').map((m) => m.fields.title), ['Alien', 'Aliens', 'Alien 3']);
  const found = { music: [of('Jaws 2', 'X')], video: [of('Jaws')], game: [of('Jawbreaker')], hardware: [] };
  assert.deepEqual(ranked(found, 'jaws dvd'), ['video', 'music']);
  assert.deepEqual(ranked({ music: [of('Jaws')], video: [of('Jaws')] }, 'jaws', 'video'), ['video', 'music']);
  assert.deepEqual(ranked({ game: [of('Jurassic Park')], video: [of('Jurassic Park')] }, 'jurasic park'), ['video', 'game']);
});

test('hardware is found among the drawings, and not when a format is named', async () => {
  const [first] = await searchShelf('hardware', 'gamecube');
  assert.deepEqual([first.fields.title, first.fields.format, first.gear.part], ['GameCube', 'gameHardware', 'console']);
  assert.deepEqual(await searchShelf('hardware', 'gamecube dvd'), []);
});
