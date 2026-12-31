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

/** `first` and `second` are the colors of `a` and `b`. */
function drawRecord(g, img, { look, a, first, second }, tint, single) {
  const label = single ? 164 : 108; // a 7-inch single has the same label, so a larger one for its size
  const random = seeded(7);
  g.save();
  circle(g, C - 1);
  g.clip();
  g.globalAlpha = look !== 'See-through' ? 1 : a === 'Clear' ? 0.42 : 0.72;
  g.fillStyle = first;
  g.fillRect(0, 0, N, N);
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
  if (look === 'Marbled') {
    g.globalAlpha = 0.05;
    for (let i = 0; i < 26; i++) {
      let x = random() * N, y = random() * N, t = random() * 6;
      for (let k = 0; k < 90; k++) {
        t += (random() - 0.47) * 0.5;
        x += Math.cos(t) * 7;
        y += Math.sin(t) * 7;
        g.beginPath();
        g.arc(x, y, 16 + 22 * Math.sin((k / 90) * Math.PI) * random(), 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
  if (look === 'Picture Disc') picture(g, img, C - 1, tint);
  const dark = look !== 'Picture Disc' && ['Black', 'Brown', 'Purple', 'Blue'].includes(a);
  for (let r = label + 14; r < C - 10; r += 2.6) ring(g, r, 0.9, dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)');
  for (const r of single ? [] : [156, 196, 232, 274]) ring(g, r, 3.5, dark ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.13)');
  ring(g, C - 3, 5, 'rgba(0,0,0,.22)');
  if (look !== 'Picture Disc') { picture(g, img, label, tint); ring(g, label, 1.5, 'rgba(0,0,0,.3)'); }
  g.restore();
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
