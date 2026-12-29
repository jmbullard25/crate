// Track lists with times. Your exact pressing first (Discogs through your own Crate server, or MusicBrainz via the
// Discogs ID), then the same album on Apple Music or MusicBrainz. Pressings often list no times; those are filled in
// from the same songs elsewhere.
import { FORMATS } from './model.js';
import { appleMatches, appleSongs, discogs, lucene, mb, musicMatch, plainTitle, words } from './covers.js';

const clock = (ms) => {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};
const seconds = (time) => (/^\d+(:\d\d){1,2}$/.test(time) ? time.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) : 0);

/** The running time of the whole album, or '' if it isn't known for every track. */
export function totalTime(list) {
  // A time on a row without a number covers the parts of a medley listed below it, so adding up would count twice.
  if (!list.every((t) => (t.n ? seconds(t.time) : !t.time))) return '';
  const sum = list.reduce((n, t) => n + seconds(t.time), 0);
  return sum ? clock(sum * 1000) : '';
}

const row = (n, title, time, artist) => ({ n, title, time, ...(artist ? { artist } : {}) });
const sameArtist = (a, b) => words(a).join('') === words(b).join('');

async function fromDiscogs(id) {
  const { tracks, url } = await discogs.tracks(id);
  const list = tracks.filter((t) => t.title).map((t) => {
    const s = seconds(t.duration.trim());
    return row(t.position, t.title, s ? clock(s * 1000) : '', t.artist);
  });
  // Some releases number nothing; without numbers or times every row would look like a heading.
  if (!list.some((t) => t.n)) list.forEach((t, i) => { t.n = String(i + 1); });
  return list.length ? { from: 'Discogs', url, exact: true, list } : null;
}

async function mbRelease(id, item, exact) {
  const r = await mb(`release/${id}`, { inc: 'recordings+artist-credits' }, 3);
  const media = (r.media ?? []).filter((m) => m.tracks?.length);
  const credit = (c) => (c ?? []).map((a) => a.name + (a.joinphrase ?? '')).join('');
  const list = media.flatMap((m) => m.tracks.map((t) => {
    const n = String(t.number ?? t.position);
    const artist = credit(t['artist-credit']);
    return row(media.length > 1 && /^\d+$/.test(n) ? `${m.position}-${n}` : n, t.title, t.length ? clock(t.length) : '',
      sameArtist(artist, credit(r['artist-credit'])) || sameArtist(artist, item.artist) ? '' : artist);
  }));
  return list.length ? { from: 'MusicBrainz', url: `https://musicbrainz.org/release/${id}`, exact, list } : null;
}

async function mbExact(item) {
  const json = await mb('url', { resource: `https://www.discogs.com/release/${item.discogsID}`, inc: 'release-rels' }, 3);
  const id = json.relations?.find((r) => r.release?.id)?.release.id;
  return id ? mbRelease(id, item, true) : null;
}

async function mbSearch(item) {
  const query = `release:"${lucene(plainTitle(item.title))}" AND artist:"${lucene(item.artist)}"`;
  const { releases = [] } = await mb('release', { query, limit: '25' }, 3);
  const format = FORMATS[item.format].name.toLowerCase();
  const rank = (r, m) => [m, r.media?.some((x) => x.format?.toLowerCase().includes(format)) ? 0 : 1,
    item.year ? Math.abs(item.year - (parseInt(r.date, 10) || 9999)) : 0];
  const best = releases.map((r) => ({ r, m: musicMatch(item, r.title, (r['artist-credit'] ?? []).map((a) => a.name).join(' ')) }))
    .filter((x) => x.m != null).map((x) => ({ id: x.r.id, k: rank(x.r, x.m) }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2])[0];
  return best ? mbRelease(best.id, item, false) : null;
}

async function fromApple(item) {
  const [album] = await appleMatches(item);
  if (!album) return null;
  const songs = await appleSongs(album.collectionId);
  songs.sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber);
  const discs = new Set(songs.map((s) => s.discNumber)).size;
  const list = songs.map((s) => row(discs > 1 ? `${s.discNumber}-${s.trackNumber}` : String(s.trackNumber), s.trackName,
    s.trackTimeMillis ? clock(s.trackTimeMillis) : '', sameArtist(s.artistName, album.artistName) ? '' : s.artistName));
  return list.length ? { from: 'Apple Music', url: album.collectionViewUrl, exact: false, list } : null;
}

/** Adds missing times from another edition, if it's clearly the same album. */
function fillTimes(found, other) {
  if (!other) return found;
  const key = (t) => words(plainTitle(t.title)).join('');
  const times = new Map(other.list.filter((t) => t.time).map((t) => [key(t), t.time]));
  const songs = found.list.filter((t) => t.n);
  const shared = songs.filter((t) => times.has(key(t)));
  if (shared.length < songs.length / 2 || !shared.some((t) => !t.time)) return found;
  return { ...found, times: other.from, list: found.list.map((t) => (t.n && !t.time && times.has(key(t)) ? { ...t, time: times.get(key(t)) } : t)) };
}

/** Returns what trackList() in model.js reads, or null when nothing fits. Throws if the sites couldn't be asked. */
export async function findTracks(item) {
  let failure = null;
  const attempt = async (fn) => { try { return await fn(); } catch (e) { if (e.status !== 404) failure ??= e; return null; } };
  // A title alone ("Greatest Hits" by Various) isn't enough to say it's the same album.
  const known = item.artist && !/^various\b/i.test(item.artist);
  let apple;
  const likeIt = () => (apple ??= known ? attempt(() => fromApple(item)) : Promise.resolve(null));

  let exact = item.discogsID && await discogs.connected() ? await attempt(() => fromDiscogs(item.discogsID)) : null;
  if (!exact && item.discogsID) {
    likeIt(); // MusicBrainz is often slow, so ask both
    exact = await attempt(() => mbExact(item));
  }
  if (exact) return exact.list.some((t) => t.n && !t.time) ? fillTimes(exact, await likeIt()) : exact;
  const found = await likeIt() ?? (known ? await attempt(() => mbSearch(item)) : null);
  if (!found && failure) throw failure;
  return found;
}
