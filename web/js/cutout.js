// Takes the plain background off a product photo, so the thing itself stands on the shelf like the drawn ones. On this device, without AI:
// from the edges inward, whatever has the color of the edges goes.
const PLAIN = 12; // how far from the background's color still is background, of 255. A white controller on white is only just beyond it
const WAY = 2; // a gap narrower than twice this isn't a way in, so a faint edge doesn't let it leak
const SOFT = 2; // px along the edge that are partly background

/** `image` {data, width, height} without its background and cropped to what's left, or null when it has no plain background or nothing sensible is left. */
export function cut({ data, width: w, height: h }) {
  const size = w * h, edge = [];
  if (w < 16 || h < 16) return null;
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  const clear = edge.filter((i) => data[i * 4 + 3] < 16).length;
  if (clear > edge.length * 0.05) return crop(new Uint8ClampedArray(data), w, h); // somebody did it already
  if (clear) return null;
  const bg = [0, 1, 2].map((c) => edge.map((i) => data[i * 4 + c]).sort((a, b) => a - b)[edge.length >> 1]);
  const off = (i) => Math.max(Math.abs(data[i * 4] - bg[0]), Math.abs(data[i * 4 + 1] - bg[1]), Math.abs(data[i * 4 + 2] - bg[2]));
  if (edge.filter((i) => off(i) <= PLAIN).length < edge.length * 0.97) return null;

  const like = new Uint8Array(size);
  for (let i = 0; i < size; i++) like[i] = off(i) <= PLAIN / 2 ? 1 : 0;
  // Where there's room to pass, then as far as the background goes from there.
  const open = spread(like, w, h, WAY, 0), gone = new Uint8Array(size), queue = new Int32Array(size);
  let end = 0;
  const take = (i) => { if (open[i] && !gone[i]) { gone[i] = 1; queue[end++] = i; } };
  edge.forEach(take);
  for (let at = 0; at < end; at++) {
    const i = queue[at], x = i % w;
    if (x) take(i - 1);
    if (x < w - 1) take(i + 1);
    if (i >= w) take(i - w);
    if (i < size - w) take(i + w);
  }
  const back = spread(gone, w, h, WAY + 1, 1);
  for (let i = 0; i < size; i++) if (back[i] && off(i) <= PLAIN) gone[i] = 1;
  dust(gone, w, h, queue);

  const out = new Uint8ClampedArray(data), near = spread(gone, w, h, SOFT, 1);
  for (let i = 0; i < size; i++) {
    if (gone[i]) { out[i * 4 + 3] = 0; continue; }
    if (!near[i]) continue;
    // Along the edge a pixel is a mix of the background and what's just inside: take the background's part out.
    const x = i % w, y = (i - x) / w;
    let inside = i, most = off(i);
    for (let dy = -SOFT; dy <= SOFT; dy++) for (let dx = -SOFT; dx <= SOFT; dx++) {
      const nx = x + dx, ny = y + dy, j = ny * w + nx;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !gone[j] && off(j) > most) { most = off(j); inside = j; }
    }
    const part = most ? Math.min(1, off(i) / most) : 1;
    for (let c = 0; c < 3; c++) out[i * 4 + c] = part < 1 ? data[inside * 4 + c] : data[i * 4 + c];
    out[i * 4 + 3] = Math.round(255 * part);
  }
  return crop(out, w, h);
}

/** Every pixel within `r` of one that is `value` becomes that too. */
function spread(mask, w, h, r, value) {
  const pass = (from, step, line, count, lines) => {
    const to = new Uint8Array(from.length).fill(1 - value);
    for (let l = 0; l < lines; l++) for (let k = 0, last = -Infinity; k < count + r; k++) {
      if (k < count && from[l * line + k * step] === value) last = k;
      if (k >= r && k - r < count && last >= k - 2 * r) to[l * line + (k - r) * step] = value;
    }
    return to;
  };
  return pass(pass(mask, 1, w, w, h), w, 1, h, w);
}

/** Specks and faint logos beside the thing go as well: whatever is under a hundredth of the largest piece. */
function dust(gone, w, h, queue) {
  const piece = new Int32Array(w * h), sizes = [0];
  for (let s = 0; s < piece.length; s++) {
    if (gone[s] || piece[s]) continue;
    const n = sizes.length;
    let end = 0;
    const take = (i) => { if (!gone[i] && !piece[i]) { piece[i] = n; queue[end++] = i; } };
    take(s);
    for (let at = 0; at < end; at++) {
      const i = queue[at], x = i % w;
      if (x) take(i - 1);
      if (x < w - 1) take(i + 1);
      if (i >= w) take(i - w);
      if (i < piece.length - w) take(i + w);
    }
    sizes.push(end);
  }
  const least = sizes.reduce((a, b) => Math.max(a, b), 0) / 100;
  for (let i = 0; i < piece.length; i++) if (piece[i] && sizes[piece[i]] < least) gone[i] = 1;
}

function crop(data, w, h) {
  let left = w, right = -1, top = h, bottom = -1, kept = 0;
  for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] > 24) {
    const x = i % w, y = (i - x) / w;
    kept++;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const width = right - left + 1, height = bottom - top + 1;
  if (kept < w * h * 0.02 || kept < width * height * 0.2 || kept > w * h * 0.97) return null;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) out.set(data.subarray(((top + y) * w + left) * 4, ((top + y) * w + left + width) * 4), y * width * 4);
  return { data: out, width, height };
}

/** The same for a picture file: a PNG with its longest side ≤ max, or null. */
export async function cutOut(file, max = 800) {
  const bitmap = await createImageBitmap(file), scale = Math.min(1, (max * 2) / Math.max(bitmap.width, bitmap.height));
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const from = canvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)), ctx = from.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, from.width, from.height);
  bitmap.close?.();
  const done = cut(ctx.getImageData(0, 0, from.width, from.height));
  if (!done) return null;
  const whole = canvas(done.width, done.height), k = Math.min(1, max / Math.max(done.width, done.height));
  whole.getContext('2d').putImageData(new ImageData(done.data, done.width, done.height), 0, 0);
  const small = canvas(Math.max(1, Math.round(done.width * k)), Math.max(1, Math.round(done.height * k))), to = small.getContext('2d');
  to.imageSmoothingQuality = 'high';
  to.drawImage(whole, 0, 0, small.width, small.height);
  return new Promise((resolve) => small.toBlob(resolve, 'image/png'));
}
