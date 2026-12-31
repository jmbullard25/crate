// What else is in the sleeve: inserts, posters, booklets, and the inside of a gatefold. Pictures of them are your own, kept with
// the item, or Discogs' photos of your pressing, which are only looked at there; the item just remembers what they show.
import { FORMATS, kindOf } from './model.js';

/** What a picture can be of. `inside` ones are shown when a gatefold opens. */
export const KINDS = {
  both:    { name: 'Gatefold, Both Halves', short: 'Gatefold', inside: true },
  left:    { name: 'Gatefold, Left Half', short: 'Gatefold, Left', inside: true },
  right:   { name: 'Gatefold, Right Half', short: 'Gatefold, Right', inside: true },
  insert:  { name: 'Insert' },
  inner:   { name: 'Inner Sleeve' },
  booklet: { name: 'Booklet' },
  manual:  { name: 'Manual', games: true },
  poster:  { name: 'Poster' },
  sticker: { name: 'Sticker' },
  back:    { name: 'Back Cover' },
  other:   { name: 'Something Else' },
};
const OPENS = new Set(['vinyl', 'cd', 'laserDisc', 'reelToReel']);
/** Whether this format comes in covers that open like a book. */
export const canFold = (item) => OPENS.has(item.format);
export const hasExtras = (item) => !FORMATS[item.format].digital && item.format !== 'gameHardware';
export const kindsFor = (item) => Object.keys(KINDS).filter((k) => (KINDS[k].inside ? canFold(item) : !KINDS[k].games || kindOf(item.format) === 'game'));
export const kindName = (kind) => KINDS[kind]?.short ?? KINDS[kind]?.name ?? '';

/**
 * `extras` is JSON kept as text, like `tracks`: {gatefold: true or false when you or Discogs said so, list: [{id, w, h, kind}, {key, kind}]}.
 * Those with an `id` are your own pictures, those with a `key` are Discogs' (see discogs.pictures).
 */
export function readExtras(item) {
  try {
    const { gatefold, list } = JSON.parse(item.extras || '{}') ?? {};
    return { gatefold: typeof gatefold === 'boolean' ? gatefold : null,
      list: Array.isArray(list) ? list.filter((e) => typeof (e?.id ?? e?.key) === 'string').map((e) => ({ ...e, kind: KINDS[e.kind] ? e.kind : '' })) : [] };
  } catch { return { gatefold: null, list: [] }; }
}
const write = ({ gatefold, list }) => ({ extras: gatefold == null && !list.length ? '' : JSON.stringify({ ...(gatefold != null && { gatefold }), list }) });

/** Ids of the item's own pictures. */
export const ownPictures = (item) => (item.extras ? readExtras(item).list.flatMap((e) => e.id ?? []) : []);

const same = (a, b) => (a.id ? a.id === b.id : !b.id && a.key === b.key);

/** The changes that add your own pictures: [{id, w, h, kind}]. */
export function withPictures(item, added) {
  const now = readExtras(item);
  return write({ ...now, list: [...now.list, ...added] });
}

/** The changes that say what a picture is of ('' for nothing). There's only one of each half. */
export function withKind(item, picture, kind) {
  const now = readExtras(item), taken = { both: ['both', 'left', 'right'], left: ['both', 'left'], right: ['both', 'right'] }[kind] ?? [];
  const list = now.list.map((e) => (same(e, picture) ? { ...e, kind } : taken.includes(e.kind) ? { ...e, kind: '' } : e));
  if (!list.some((e) => same(e, picture))) list.push({ key: picture.key, kind });
  return write({ gatefold: KINDS[kind]?.inside ? null : now.gatefold, list });
}

export function withoutPicture(item, picture) {
  const now = readExtras(item);
  return write({ ...now, list: now.list.filter((e) => !same(e, picture)) });
}

export const withGatefold = (item, gatefold) => write({ ...readExtras(item), gatefold });

/** One item's extras with those of others that are the same thing: its own pictures first, then theirs. */
export function joinExtras(items) {
  const all = items.map(readExtras), list = [];
  for (const { list: more } of all) for (const e of more) if (!list.some((had) => same(had, e))) list.push(KINDS[e.kind]?.inside && list.some((had) => KINDS[had.kind]?.inside) && all[0].list !== more ? { ...e, kind: '' } : e);
  return write({ gatefold: all.find((e) => e.gatefold != null)?.gatefold ?? null, list }).extras;
}

/** Whether its cover opens: because you said so, a picture shows its inside, or Discogs calls it a gatefold. */
export function isGatefold(item) {
  if (!canFold(item)) return false;
  const { gatefold, list } = readExtras(item);
  return gatefold ?? (list.some((e) => KINDS[e.kind]?.inside) || /gate[\s-]?fold/i.test(item.pressing));
}

/** Everything there is to see, your own first. `photos` are Discogs' (see discogs.pictures); its main one is the cover, which you've seen. */
export function picturesOf(item, photos = []) {
  const { list } = readExtras(item);
  return [...list.filter((e) => e.id), ...photos.filter((p) => !p.main).map((p) => ({ ...p, kind: list.find((e) => e.key === p.key)?.kind ?? '' }))];
}

/** The pictures inside a gatefold: {both} or {left, right}, any of which may be missing. */
export function insideOf(pictures) {
  const of = (kind) => pictures.find((p) => p.kind === kind);
  const both = of('both');
  return both ? { both } : { left: of('left'), right: of('right') };
}

/** Whether there's a back to turn it to. */
export const canTurn = (item) => item.hasArtwork && hasExtras(item) && item.format !== 'other';

/**
 * The picture of the back cover, or null. When none is labelled it's the first of Discogs' that has the cover's shape (`ar`):
 * people there add the front, then the back, then the rest.
 */
export function backOf(pictures, ar) {
  return pictures.find((p) => p.kind === 'back') ?? pictures.find((p) => !p.id && !p.kind && Math.abs(p.w / p.h / ar - 1) < 0.12) ?? null;
}

/** Whether a picture has the shape of an open cover. */
export const isSpread = ({ w, h }) => w / h > 1.85 && w / h < 2.15;

/**
 * Discogs doesn't say which photo shows the inside. One that's twice as wide as high is a cover laid open: from the inside, unless
 * its right half is the front. `looksLikeCover(photo)` tells. Several of them on something that Discogs doesn't call a gatefold (`named`)
 * are more likely the pages of a booklet. Null when there's none, or when one is labelled already.
 */
export async function guessInside(item, photos, named, looksLikeCover) {
  const { gatefold, list } = readExtras(item);
  if (!canFold(item) || gatefold === false || list.some((e) => KINDS[e.kind]?.inside)) return null;
  const found = [];
  for (const p of photos.filter((p) => !p.main && isSpread(p) && !list.some((e) => e.key === p.key))) {
    if (await looksLikeCover(p)) continue;
    if (named) return p;
    found.push(p);
    if (found.length > 1) return null;
  }
  return found[0] ?? null;
}

/** How alike two pictures of the same size are, −1…1, from their gray values. */
export function likeness(a, b) {
  const mean = (v) => v.reduce((n, x) => n + x, 0) / v.length;
  const ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
