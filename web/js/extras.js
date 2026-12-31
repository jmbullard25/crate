// What else is in the sleeve: inserts, posters, booklets, and the inside of a gatefold. Pictures of them are your own, kept with
// the item, or Discogs' photos of your pressing, which are only looked at there; the item just remembers what they show.
import { isSpread } from './inside.js';
import { FORMATS, kindOf } from './model.js';

export { isSpread };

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
 * Those with an `id` are your own pictures, those with a `key` are Discogs' (see discogs.pictures). `auto` ones Crate worked out by itself
 * (see inside.js), and `from` and `n` say which other pressing one is from. `looked` is the version of the rules it last did that with,
 * and `maybe` is set when other pressings are gatefolds and nothing says whether yours is.
 */
export function readExtras(item) {
  try {
    const { gatefold, list, looked, maybe } = JSON.parse(item.extras || '{}') ?? {};
    return { ...(looked && { looked }), ...(maybe && { maybe }), gatefold: typeof gatefold === 'boolean' ? gatefold : null,
      list: Array.isArray(list) ? list.filter((e) => typeof (e?.id ?? e?.key) === 'string').map((e) => ({ ...e, kind: KINDS[e.kind] ? e.kind : '' })) : [] };
  } catch { return { gatefold: null, list: [] }; }
}
const write = ({ gatefold, list, looked, maybe }) => ({ extras: gatefold == null && !list.length && !looked ? ''
  : JSON.stringify({ ...(gatefold != null && { gatefold }), ...(looked && { looked }), ...(maybe && { maybe }), list }) });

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
  const list = now.list.map((e) => (same(e, picture) ? { ...e, kind, auto: undefined } : taken.includes(e.kind) ? { ...e, kind: '' } : e));
  if (!list.some((e) => same(e, picture))) list.push({ key: picture.key, kind });
  return write({ ...now, gatefold: KINDS[kind]?.inside ? null : now.gatefold, list });
}

/** The changes that keep what Crate worked out (see findSides), in place of what it did before. What you said yourself stays. */
export function withFound(item, found, { looked, maybe } = {}) {
  const now = readExtras(item), list = now.list.filter((e) => !e.auto);
  const has = (...kinds) => list.some((e) => kinds.includes(e.kind));
  const add = (kind, side) => {
    if (!side || list.some((e) => e.key === side.photo.key)) return;
    const { key, w, h } = side.photo;
    list.push({ key, kind, auto: true, ...(side.from && { from: side.from, n: side.n, w, h }) });
  };
  if (!has('back')) add('back', found.back);
  if (!has('both', 'left', 'right') && now.gatefold !== false) for (const kind of ['both', 'left', 'right']) add(kind, found[kind]);
  return write({ gatefold: now.gatefold, list, looked: looked ?? now.looked, maybe });
}

/** The changes that add the scan of a box's back that Crate found. That counts as looked, so it stays away once you remove it. */
export function withBoxBack(item, picture) {
  const now = readExtras(item);
  return write({ ...now, looked: now.looked ?? 1, list: [...now.list, { ...picture, kind: 'back', by: 'LaunchBox' }] });
}
/** Whether to look for one: a game with a box, no back yet, and none that you removed. */
export function wantsBoxBack(item) {
  const { looked, list } = readExtras(item);
  return item.format === 'videoGame' && item.hasArtwork && !looked && !list.some((e) => e.kind === 'back');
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
  return [...list.filter((e) => e.id), ...photos.filter((p) => !p.main).map((p) => ({ ...p, kind: list.find((e) => e.key === p.key)?.kind ?? '' })),
    ...list.filter((e) => e.from).map((e) => ({ ...e, path: `discogs/release/${e.from}/image/${e.n}` }))];
}

/** The shapes to keep room for while Discogs' photos are looked up: of those that are known, and at least three. */
export function waitingFor(item) {
  const shapes = readExtras(item).list.filter((e) => !e.id && !e.from).map((e) => (e.kind === 'both' ? 2 : 1));
  return [...shapes, 1, 1, 1].slice(0, Math.max(3, shapes.length));
}

/** The pictures inside a gatefold: {both} or {left, right}, any of which may be missing. */
export function insideOf(pictures) {
  const of = (kind) => pictures.find((p) => p.kind === kind);
  const both = of('both');
  return both ? { both } : { left: of('left'), right: of('right') };
}

/** Whether there's a back to turn it to. */
export const canTurn = (item) => item.hasArtwork && hasExtras(item) && item.format !== 'other';

export const backOf = (pictures) => pictures.find((p) => p.kind === 'back') ?? null;
