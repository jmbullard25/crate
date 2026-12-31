// Paints records and discs. This runs in a worker where it can (see paintJob in media.js), because drawing one takes long
// enough to be seen as a hitch.

export const N = 640, C = N / 2;
const circle = (g, r, fill) => { g.beginPath(); g.arc(C, C, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } };
const ring = (g, r, width, color) => { circle(g, r); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
const hole = (g, r) => { g.globalCompositeOperation = 'destination-out'; circle(g, r, '#000'); g.globalCompositeOperation = 'source-over'; };
function picture(g, img, r, tint) { // the middle of the cover, or the format's color without one
  g.save();
  circle(g, r, tint);
  g.clip();
  const w = img?.width, h = img?.height, m = Math.min(w, h);
  if (m) g.drawImage(img, (w - m) / 2, (h - m) / 2, m, m, C - r, C - r, 2 * r, 2 * r);
  g.restore();
}
/** The same "random" numbers every time, so a record keeps its splatter. */
const seeded = (s) => () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0; return ((s ^ (s >>> 14)) >>> 0) / 4294967296; };

const smooth = (from, to, v) => { const t = Math.max(0, Math.min(1, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Soft random hills: noise(x, y) is 0…1. With `around`, it repeats after that many steps of x, to go round in a circle. */
function hills(random) {
  const grid = Float32Array.from({ length: 4096 }, random);
  return (x, y, around = 64) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), u = smooth(0, 1, x - x0), v = smooth(0, 1, y - y0);
    const at = (i, j) => grid[(((i % around) + around) % around) + (((j % 64) + 64) % 64) * 64];
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * u, low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * u;
    return top + (low - top) * v;
  };
}

/** How much of the second color there is at a point: `x` and `y` from the middle, `r` 0…1, `turn` 0…1 around. */
const BLENDS = {
  // Pressed from one color around another: the second is in the middle, and comes back at the rim with a ragged edge.
  Swirl: (n) => (x, y, r, turn) => {
    const wide = n(turn * 5, 3, 5) - 0.5, uneven = n(turn * 9, 11, 9) - 0.5, ragged = n(turn * 44, 20 + r * 5, 44) - 0.5;
    const middle = 1 - smooth(0.37 + wide * 0.1, 0.68 + uneven * 0.12, r);
    const edge = 0.875 + wide * 0.07 + uneven * 0.05 + ragged * 0.06;
    const rim = smooth(edge - 0.03, edge + 0.03, r) * (0.66 + 0.34 * n(turn * 26, 40 + r * 14, 26));
    return Math.max(middle, rim) + (n(turn * 60, r * 40, 60) - 0.5) * 0.05;
  },
  // Wisps, as of smoke.
  Marbled: (n) => (x, y) => {
    const f = (a, b) => n(a, b) * 0.6 + n(a * 2.1 + 9, b * 2.1) * 0.27 + n(a * 4.3, b * 4.3 + 5) * 0.13;
    const p = f(x * 1.7 + 20, y * 1.7 + 20) - 0.5, q = f(x * 1.7 + 31, y * 1.7 + 44) - 0.5;
    const v = f(x * 2.6 + p * 5 + 8, y * 2.6 + q * 5 + 8);
    const vein = 1 - Math.abs(v - 0.5) * 2; // thin where the hills are steep
    return smooth(0.8, 1, vein) * 0.62 + smooth(0.5, 0.78, v) * 0.5;
  },
};
function blend(g, look, first, second, random) {
  const image = g.createImageData(N, N), at = BLENDS[look](hills(random)), one = rgb(first), two = rgb(second);
  for (let py = 0, i = 0; py < N; py++) {
    for (let px = 0; px < N; px++, i += 4) {
      const x = (px - C) / C, y = (py - C) / C, r = Math.hypot(x, y);
      if (r > 1.01) continue;
      const m = Math.max(0, Math.min(1, at(x, y, r, Math.atan2(y, x) / (2 * Math.PI) + 0.5)));
      for (let c = 0; c < 3; c++) image.data[i + c] = one[c] + (two[c] - one[c]) * m;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
}

/** `first` and `second` are the colors of `a` and `b`. */
function drawRecord(g, img, { look, a, first, second }, tint, single) {
  const label = single ? 164 : 108; // a 7-inch single has the same label, so a larger one for its size
  const random = seeded(7);
  g.save();
  circle(g, C - 1);
  g.clip();
  g.globalAlpha = look !== 'See-through' ? 1 : a === 'Clear' ? 0.42 : 0.72;
  g.fillStyle = first;
  if (BLENDS[look]) blend(g, look, first, second, random); else g.fillRect(0, 0, N, N);
  g.globalAlpha = 1;
  g.fillStyle = g.strokeStyle = second;
  if (look === 'Split') g.fillRect(C, 0, C, N);
  if (look === 'Splatter') {
    g.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
      const t = random() * 2 * Math.PI, r = 90 + random() * 235, size = random() ** 3 * 13 + 1.4, to = r + random() * size * 4;
      g.lineWidth = size;
      g.beginPath();
      g.moveTo(C + Math.cos(t) * r, C + Math.sin(t) * r);
      g.lineTo(C + Math.cos(t) * to, C + Math.sin(t) * to);
      g.stroke();
    }
  }
  if (look === 'Picture Disc') picture(g, img, C - 1, tint);
  const dark = look !== 'Picture Disc' && rgb(first).reduce((sum, v, i) => sum + v * [0.3, 0.6, 0.1][i], 0) < 110;
  for (let r = label + 14; r < C - 10; r += 2.6) ring(g, r, 0.9, dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.055)');
  for (const r of single ? [] : [156, 196, 232, 274]) ring(g, r, 3, dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.075)');
  ring(g, C - 3, 5, 'rgba(0,0,0,.22)');
  if (look !== 'Picture Disc') { picture(g, img, label, tint); ring(g, label, 1.5, 'rgba(0,0,0,.3)'); }
  g.restore();
  if (BLENDS[look]) { g.globalCompositeOperation = 'destination-in'; circle(g, C - 1, '#000'); g.globalCompositeOperation = 'source-over'; } // painted past the edge
  hole(g, single ? 14 : 9);
}

function drawDisc(g, img, kind, tint) {
  const silver = g.createLinearGradient(0, 0, N, N);
  silver.addColorStop(0, '#eceff3'); silver.addColorStop(0.5, '#b4bac3'); silver.addColorStop(1, '#e4e8ed');
  circle(g, C - 1, silver);
  if (kind === 'laserDisc') {
    for (let r = 130; r < C - 12; r += 4) ring(g, r, 1, 'rgba(60,60,80,.1)');
    picture(g, img, 104, tint);
    hole(g, 38);
    return;
  }
  if (kind === 'cd') ring(g, 118, 2, 'rgba(60,60,80,.25)'); else picture(g, img, C - 9, tint);
  const k = kind === 'mini' ? 1.5 : 1; // a small disc has the same hole
  circle(g, 100 * k, { bluRay: '#8fc0ff', uhd: '#3c3f46' }[kind] ?? '#d3d8df');
  circle(g, 72 * k, 'rgba(255,255,255,.55)');
  ring(g, 100 * k, 1.5, 'rgba(0,0,0,.18)');
  hole(g, 42 * k);
}

/** `job` is {kind, tint, color, single}, `img` the cover or null. */
export function paint(g, img, { kind, tint, color, single }) {
  if (kind === 'vinyl') drawRecord(g, img, color, tint, single); else drawDisc(g, img, kind, tint);
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data: { id, img, job } }) => {
    try {
      const canvas = new OffscreenCanvas(N, N);
      paint(canvas.getContext('2d'), img, job);
      self.postMessage({ id, blob: await canvas.convertToBlob() });
    } catch { self.postMessage({ id, blob: null }); }
  };
}
