// Works out which of Discogs' photos show the back of a cover and the inside of a gatefold. Discogs doesn't say, but the photos do:
// by their shape, by the order people add them in, by whether two of them continue each other across the fold, and by whether other
// pressings of the same album show the same thing. Nothing here knows what's in a picture; it only compares them.

export const RULES = 1; // goes up when these get better, so that items are looked at again
export const SIZE = 120; // photos are compared this small: SIZE² pixels, and twice as many across for a wide one

export const isSquare = ({ w, h }) => w / h > 0.8 && w / h < 1.25;
export const isSpread = ({ w, h }) => w / h > 1.85 && w / h < 2.15;

/** Pearson correlation: how alike two lists of values are, −1…1. */
export function likeness(a, b) {
  const mean = (v) => v.reduce((n, x) => n + x, 0) / v.length;
  const ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

const memo = new WeakMap(); // pixels -> what was worked out about them
const once = (pixels, key, make) => {
  if (!memo.has(pixels)) memo.set(pixels, new Map());
  const known = memo.get(pixels);
  if (!known.has(key)) known.set(key, make());
  return known.get(key);
};

/** Average color or brightness of a part of the picture (x0…x1, y0…y1 as parts of it), in cols × rows. */
function averages({ data, width, height }, x0, x1, y0, y1, cols, rows, color = false) {
  const out = [];
  const spans = (from, to, n, size) => Array.from({ length: n }, (_, i) => {
    const a = (from + (to - from) * i / n) * size, b = (from + (to - from) * (i + 1) / n) * size, span = [];
    for (let p = Math.max(0, Math.floor(a)); p < Math.min(size, Math.ceil(b)); p++) span.push([p, Math.min(b, p + 1) - Math.max(a, p)]);
    return span;
  });
  const across = spans(x0, x1, cols, width), down = spans(y0, y1, rows, height);
  for (const ys of down) for (const xs of across) {
    let r = 0, g = 0, b = 0, all = 0;
    for (const [y, wy] of ys) for (const [x, wx] of xs) { const i = (y * width + x) * 4, w = wx * wy; r += data[i] * w; g += data[i + 1] * w; b += data[i + 2] * w; all += w; }
    if (color) out.push(r / all, g / all, b / all); else out.push((r * 0.299 + g * 0.587 + b * 0.114) / all);
  }
  return out;
}

const PARTS = { all: [0, 1], left: [0, 0.5], right: [0.5, 1] };
/** Brightness on a small grid, with `trim` of every edge left out, because some photos have the table around the cover. */
const grid = (pixels, part, trim, n) => once(pixels, `${part} ${trim} ${n}`, () => {
  const [a, b] = PARTS[part], m = (b - a) * trim;
  return averages(pixels, a + m, b - m, trim, 1 - trim, n, n);
});

/** Whether two photos are of the same thing, 0…1 or so. */
export function same(a, b, partA = 'all', partB = 'all') {
  const g = (p, part, trim) => grid(p, part, trim, 24);
  return Math.max(likeness(g(a, partA, 0), g(b, partB, 0)), ...[0.05, 0.1].flatMap((trim) => [likeness(g(a, partA, trim), g(b, partB, 0)), likeness(g(a, partA, 0), g(b, partB, trim))]));
}

/** The same by small details only, for covers whose backs have the same background. */
function sameDetails(a, b) {
  const detail = (p, trim) => once(p, `detail ${trim}`, () => {
    const n = 48, v = grid(p, 'all', trim, n), r = 4;
    return v.map((x, i) => {
      const cx = i % n, cy = Math.floor(i / n);
      let sum = 0, count = 0;
      for (let y = Math.max(0, cy - r); y <= Math.min(n - 1, cy + r); y++) for (let q = Math.max(0, cx - r); q <= Math.min(n - 1, cx + r); q++) { sum += v[y * n + q]; count++; }
      return x - sum / count;
    });
  });
  return Math.max(...[0, 0.04, 0.08].flatMap((trim) => [likeness(detail(a, trim), detail(b, 0)), likeness(detail(a, 0), detail(b, trim))]));
}

/** A photo of a record or its label looks the same when it's turned. */
export function isDisc(pixels) {
  return once(pixels, 'disc', () => {
    const n = 24, v = grid(pixels, 'all', 0, n);
    const quarter = v.map((_, i) => v[(i % n) * n + (n - 1 - Math.floor(i / n))]), half = [...v].reverse();
    return Math.min(likeness(v, quarter), likeness(v, half)) > 0.5;
  });
}

/** How well the right edge of one continues in the left edge of the other, −1…1. */
export function meets(left, right) {
  const n = 48;
  const edge = (p, at) => once(p, `edge ${at}`, () => averages(p, Math.max(0, at - 1 / 60), Math.min(1, at + 1 / 60), 0, 1, 1, n, true));
  const spread = (v) => { // how much it varies from top to bottom
    let all = 0;
    for (let c = 0; c < 3; c++) { const one = v.filter((_, i) => i % 3 === c), m = one.reduce((s, x) => s + x, 0) / one.length; all += Math.sqrt(one.reduce((s, x) => s + (x - m) ** 2, 0) / one.length); }
    return all / 3;
  };
  let best = -1;
  for (const l of [0.985, 0.96, 0.93]) for (const r of [0.015, 0.04, 0.07]) for (const up of [-2, -1, 0, 1, 2]) {
    const a = edge(left, l).slice(Math.max(0, up) * 3, (n + Math.min(0, up)) * 3), b = edge(right, r).slice(Math.max(0, -up) * 3, (n + Math.min(0, -up)) * 3);
    if (Math.min(spread(a), spread(b)) <= 8) continue; // a plain edge goes with anything
    best = Math.max(best, likeness(a, b) - a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length / 80);
  }
  return best;
}

/**
 * `photos` are Discogs' of your pressing in their order: [{key, w, h, main, pixels}], without `pixels` when it wasn't loaded. `others` are
 * other pressings: [{id, gatefold, photos}]. `front` is the cover's pixels, `gatefold` whether it's known to be one (null: isn't known).
 * Resolves to {back, both, left, right}, each {photo, from} or missing; `from` is the other pressing's id.
 */
export function findSides({ photos, others = [], front, gatefold = null }) {
  const usable = (p) => !p.main && p.pixels;
  const isFront = (p) => front && same(p.pixels, front) > 0.75 && sameDetails(p.pixels, front) > 0.63;
  const sidesOf = (list) => list.map((p, n) => ({ p, n })).filter(({ p }) => usable(p) && isSquare(p) && !isDisc(p.pixels) && !isFront(p));
  const spreadsOf = (list, from, named) => list.map((p, n) => ({ p, n, from, named }))
    .filter(({ p }) => usable(p) && isSpread(p) && !(front && same(p.pixels, front, 'right') > 0.7)); // that's the outside
  const spreads = [...spreadsOf(photos, null, gatefold), ...others.flatMap((o) => spreadsOf(o.photos, o.id, o.gatefold))];
  const found = {};

  // A wide photo counts when another pressing has the same one, or when it's among the first.
  if (gatefold !== false) {
    const alike = (a, b) => same(a.p.pixels, b.p.pixels, 'left', 'left') > 0.7 && same(a.p.pixels, b.p.pixels, 'right', 'right') > 0.7;
    const ranked = spreads.map((s) => ({ s, seen: new Set(spreads.filter((o) => o.from !== s.from && alike(s, o)).map((o) => o.from)).size }))
      .filter(({ s, seen }) => (gatefold ? seen || s.n <= 3 || (s.named && (s.n <= 5 || !s.from)) : seen && s.n <= 3)) // a folded insert looks the same
      .sort((a, b) => !b.s.from - !a.s.from || Math.min(b.seen, 3) - Math.min(a.seen, 3) || !!b.s.named - !!a.s.named || a.s.n - b.s.n);
    const best = ranked[0]?.s;
    if (best && !best.from) found.both = { photo: best.p };
    // Without one: front, left, right, back; or front, back, left, right.
    const sides = sidesOf(photos);
    if (!found.both && sides.length > 2) {
      const pair = (a, b) => {
        if (b.n !== a.n + 1) return -9;
        return meets(a.p.pixels, b.p.pixels) + (spreads.some((s) => same(a.p.pixels, s.p.pixels, 'all', 'left') > 0.72 && same(b.p.pixels, s.p.pixels, 'all', 'right') > 0.72) ? 1 : 0);
      };
      const first = pair(sides[0], sides[1]), second = pair(sides[1], sides[2]), score = Math.max(first, second);
      if (score > (gatefold ? 0.3 : 1)) {
        const at = first > second ? 0 : 1;
        found.left = { photo: sides[at].p };
        found.right = { photo: sides[at + 1].p };
      }
    }
    if (!found.both && !found.left && gatefold && best) found.both = { photo: best.p, from: best.from, n: best.n };
  }

  // The back is what most other pressings show first after the front, if yours has that too; else the first that's left.
  const mine = sidesOf(photos).filter(({ p }) => p !== found.left?.photo && p !== found.right?.photo);
  const backs = others.flatMap((o) => { const [one] = sidesOf(o.photos); return one ? [{ ...one, from: o.id }] : []; });
  const votes = backs.map((b) => backs.filter((o) => same(o.p.pixels, b.p.pixels) > 0.7).length), most = Math.max(...votes);
  const usual = most > 1 ? backs[votes.indexOf(most)] : null;
  const back = (usual && mine.slice(0, 3).find(({ p }) => same(p.pixels, usual.p.pixels) > 0.7)) ?? mine[0];
  if (back) found.back = { photo: back.p };
  else if (usual) found.back = { photo: usual.p, from: usual.from, n: usual.n };
  return found;
}
