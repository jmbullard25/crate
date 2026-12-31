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

const layers = (n) => (a, b) => n(a, b) * 0.6 + n(a * 2.1 + 9, b * 2.1) * 0.27 + n(a * 4.3, b * 4.3 + 5) * 0.13;

/**
 * How much of a further color there is at a point: `x` and `y` from the middle, `r` 0…1, `turn` 0…1 around. `more` is -1…1, for a little or
 * a lot of it. `which` of the `count` further colors it is matters where each has its own place.
 */
const BLENDS = {
  // Colors that ran into each other as the record was pressed: wisps on their way out to the rim.
  Swirl: (n, more) => (x, y, r, turn) => {
    const wave = n(turn * 5, r * 3, 5) - 0.5, bend = turn + r * 0.13 + wave * 0.1;
    const wide = n(bend * 13, r * 2.8 + 7, 13), fine = n(bend * 31, r * 4.5 + 21, 31) * 0.65 + n(bend * 64, r * 12 + 3, 64) * 0.35;
    const v = wide * 0.45 + fine * 0.55 + more * 0.1;
    return 0.1 + more * 0.06 + smooth(0.48, 0.72, v) * 0.85;
  },
  // Pressed from one color around another: the second is in the middle, and comes back at the rim with a ragged edge. A third takes the rim.
  Rings: (n, more, which, count) => (x, y, r, turn) => {
    const wide = n(turn * 5, 3, 5) - 0.5, uneven = n(turn * 9, 11, 9) - 0.5, ragged = n(turn * 44, 20 + r * 5, 44) - 0.5;
    const size = more * 0.1, grain = (n(turn * 60, r * 40, 60) - 0.5) * 0.05;
    const middle = 1 - smooth(0.37 + size + wide * 0.1, 0.68 + size + uneven * 0.12, r);
    const edge = 0.875 - size * 0.6 + wide * 0.07 + uneven * 0.05 + ragged * 0.06;
    const rim = smooth(edge - 0.03, edge + 0.03, r) * (0.66 + 0.34 * n(turn * 26, 40 + r * 14, 26));
    if (which === 2) return smooth(0.6 + wide * 0.08, 0.7 + uneven * 0.08, r) * (1 - smooth(edge - 0.08, edge - 0.02, r)) * 0.9;
    return (which === 1 ? rim : count > 1 ? middle : Math.max(middle, rim)) + grain;
  },
  // Veins, as in stone.
  Marbled: (n, more) => {
    const f = layers(n);
    return (x, y) => {
      const p = f(x * 1.7 + 20, y * 1.7 + 20) - 0.5, q = f(x * 1.7 + 31, y * 1.7 + 44) - 0.5;
      const v = f(x * 2.6 + p * 5 + 8, y * 2.6 + q * 5 + 8);
      const vein = 1 - Math.abs(v - 0.5) * 2; // thin where the hills are steep
      return smooth(0.8 - more * 0.08, 1, vein) * (0.62 + more * 0.2) + smooth(0.5 - more * 0.1, 0.78 - more * 0.1, v) * (0.5 + more * 0.25);
    };
  },
  // Soft clouds that fade into the color around them.
  Smoke: (n, more) => {
    const f = layers(n);
    return (x, y) => {
      const p = f(x * 1.3 + 12, y * 1.3 + 40) - 0.5, q = f(x * 1.3 + 51, y * 1.3 + 14) - 0.5;
      return smooth(0.42 - more * 0.1, 0.86 - more * 0.12, f(x * 1.9 + p * 3 + 30, y * 1.9 + q * 3 + 30)) * (0.72 + more * 0.25);
    };
  },
};
function blend(g, look, colors, more, random) {
  const image = g.createImageData(N, N), [first, ...rest] = colors.map(({ hex, alpha }) => [...rgb(hex), alpha * 255]);
  const parts = rest.map((_, i) => BLENDS[look](hills(random), more, i, rest.length));
  for (let py = 0, i = 0; py < N; py++) {
    for (let px = 0; px < N; px++, i += 4) {
      const x = (px - C) / C, y = (py - C) / C, r = Math.hypot(x, y);
      if (r > 1.01) continue;
      const turn = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
      for (let c = 0; c < 4; c++) image.data[i + c] = first[c];
      for (let k = 0; k < rest.length; k++) {
        const m = Math.max(0, Math.min(1, parts[k](x, y, r, turn)));
        for (let c = 0; c < 4; c++) image.data[i + c] += (rest[k][c] - image.data[i + c]) * m;
      }
    }
  }
  g.putImageData(image, 0, 0);
}

/** Drops flung outward from the label: streaks close to it, dots further out. */
function splatter(g, colors, more, label, random) {
  const at = (t, r) => [C + Math.cos(t) * r, C + Math.sin(t) * r];
  g.lineCap = 'round';
  for (let i = 0; i < 330 * 2.1 ** more; i++) {
    const t = random() * 2 * Math.PI, far = random() ** 1.5, r = label - 8 + far * (C - label), streak = random() < 0.62 - far * 0.35;
    const size = streak ? 1 + random() ** 2 * 5 : 1.4 + random() ** 4 * 15, long = streak ? 14 + random() ** 2 * 130 : random() * size * 2;
    g.fillStyle = g.strokeStyle = colors[Math.floor(random() * colors.length)].hex;
    g.globalAlpha = 0.72 + random() * 0.28;
    if (streak) { // thick where it hit, thin where it ends
      const [x0, y0] = at(t, r), [x1, y1] = at(t + (random() - 0.5) * 0.03, r + long), nx = -Math.sin(t) * size / 2, ny = Math.cos(t) * size / 2;
      g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1, y1); g.lineTo(x0 - nx, y0 - ny); g.arc(x0, y0, size / 2, t - Math.PI / 2, t + Math.PI / 2, true); g.fill();
    } else {
      g.lineWidth = size;
      g.beginPath(); g.moveTo(...at(t, r)); g.lineTo(...at(t, r + long)); g.stroke();
    }
  }
  g.globalAlpha = 1;
}

/** `colors` are {hex, alpha}, the main one first. `img` is the cover, or for the look 'Photo' the record itself. */
function drawRecord(g, img, { look, colors, amount }, tint, single) {
  const label = single ? 164 : 108; // a 7-inch single has the same label, so a larger one for its size
  const random = seeded(7), more = { 'A Little': -1, 'A Lot': 1 }[amount] ?? 0;
  if (look === 'Photo') { picture(g, img, C - 1, colors[0].hex); hole(g, single ? 14 : 9); return; }
  g.save();
  circle(g, C - 1);
  g.clip();
  if (BLENDS[look]) blend(g, look, colors, more, random);
  else if (look === 'Split') {
    colors.forEach(({ hex, alpha }, i) => {
      const from = -Math.PI / 2 - (i + 1) * 2 * Math.PI / colors.length;
      g.globalAlpha = alpha; g.fillStyle = hex;
      g.beginPath(); g.moveTo(C, C); g.arc(C, C, C, from, from + 2 * Math.PI / colors.length + 0.004); g.fill();
    });
  } else { g.globalAlpha = colors[0].alpha; g.fillStyle = colors[0].hex; g.fillRect(0, 0, N, N); }
  g.globalAlpha = 1;
  if (look === 'Splatter') splatter(g, colors.slice(1), more, label, random);
  if (look === 'Picture Disc') picture(g, img, C - 1, tint);
  const dark = look !== 'Picture Disc' && rgb(colors[0].hex).reduce((sum, v, i) => sum + v * [0.3, 0.6, 0.1][i], 0) < 110;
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
