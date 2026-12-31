// Drawing a record from a photo of it: pick one of the pressing's photos on Discogs, or your own, and put the circle around the record.
import { icon } from './icons.js';
import { discogs, downloadCover } from './covers.js';

const SIZE = 480; // px, kept as a JPEG of about 40 KB with the item
const ROUND = 0.86; // the circle's part of the frame

const pickHTML = (photos) => `
  <div class="pick-title"><span>Photo of the Record</span><button class="btn link-btn" data-photo-close>Cancel</button></div>
  ${photos.length ? `<div class="photo-row" role="group" aria-label="Photos on Discogs">${photos.map((_, n) => `<button data-photo="${n}" aria-label="Photo ${n + 1} on Discogs"><img alt="" loading="lazy"></button>`).join('')}</div>` : ''}
  <p class="photo-note" role="status"></p>
  <label class="btn">${icon('photo')}Choose Your Own<input type="file" accept="image/*" class="visually-hidden"></label>`;

const placeHTML = `
  <div class="pick-title"><span>Put the Circle Around the Record</span></div>
  <div class="photo-frame" tabindex="0" role="application" aria-label="Move the photo with the arrow keys"><img alt="" draggable="false"><i></i></div>
  <label class="photo-size"><span>Size</span><input type="range" min="0" max="100" step="0.5" value="50"></label>
  <div class="photo-done"><button class="btn" data-photo-back>Back</button><button class="btn primary" data-photo-use>Use Photo</button></div>`;

/** `onTry` gets the photo while it's being placed, or null for none; `onUse` once it's chosen. Returns the element to show. */
export function photoTool(item, { onTry, onUse, onClose }) {
  const el = Object.assign(document.createElement('div'), { className: 'pick vinyl-photo' });
  let photos = null, url = null;
  const forget = () => { if (url) URL.revokeObjectURL(url); url = null; };
  const say = (text) => { const note = el.querySelector('.photo-note'); if (note) note.textContent = text; };

  async function pick() {
    forget();
    el.innerHTML = pickHTML(photos ?? []);
    if (!photos && item.discogsID) {
      say('Getting the photos from Discogs…');
      try { photos = await discogs.connected() ? await discogs.covers(item.discogsID) : []; } catch { say('Couldn’t get the photos from Discogs.'); return; }
      if (url || !el.querySelector('.photo-note')) return; // your own was faster
      el.innerHTML = pickHTML(photos);
    }
    say(photos?.length ? 'Pick one that shows the record from above.' : 'Take one from straight above, with the whole record in it.');
    el.querySelectorAll('[data-photo] img').forEach((img, n) => { img.referrerPolicy = 'no-referrer'; img.onerror = () => img.parentElement.remove(); img.src = photos[n].thumb; });
  }

  async function place(blob) {
    forget();
    url = URL.createObjectURL(blob);
    const probe = new Image();
    probe.src = url;
    try { await probe.decode(); } catch { forget(); say('That image couldn’t be read.'); return; }
    el.innerHTML = placeHTML;
    const frame = el.querySelector('.photo-frame'), img = frame.querySelector('img'), size = el.querySelector('input'), { naturalWidth: w, naturalHeight: h } = probe;
    const start = (Math.min(w, h) / 2) * 0.96; // the record's radius in the photo, to begin with
    let r = start, x = w / 2, y = h / 2, waiting = null;
    img.src = url;
    const scale = () => (frame.clientWidth * ROUND) / 2 / r;
    const draw = () => { const k = scale(), half = frame.clientWidth / 2; img.style.transform = `translate(${half - x * k}px, ${half - y * k}px) scale(${k})`; };
    const crop = () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }), g = canvas.getContext('2d'), k = SIZE / 2 / r;
      g.imageSmoothingQuality = 'high';
      g.fillRect(0, 0, SIZE, SIZE);
      g.drawImage(probe, SIZE / 2 - x * k, SIZE / 2 - y * k, w * k, h * k);
      return canvas.toDataURL('image/jpeg', 0.8);
    };
    const moved = () => {
      x = Math.max(0, Math.min(w, x)); y = Math.max(0, Math.min(h, y));
      draw();
      clearTimeout(waiting);
      waiting = setTimeout(() => { if (el.isConnected && frame.isConnected) onTry(crop()); }, 180); // the record beside the cover follows once it rests
    };
    const resize = (next) => { r = Math.max(start / 8, Math.min(start * 2, next)); size.value = 50 - Math.log2(r / start) * 50 / 3; };

    size.addEventListener('input', () => { r = Math.min(start * 2, start * 2 ** ((50 - size.value) * 3 / 50)); moved(); });
    const fingers = new Map();
    frame.addEventListener('pointerdown', (e) => { frame.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
    frame.addEventListener('pointermove', (e) => {
      const last = fingers.get(e.pointerId);
      if (!last) return;
      const apart = () => { const [a, b] = [...fingers.values()]; return b && Math.hypot(a[0] - b[0], a[1] - b[1]); };
      const k = scale() * fingers.size, before = apart();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (before) resize(r * before / (apart() || before));
      x -= (e.clientX - last[0]) / k; y -= (e.clientY - last[1]) / k;
      moved();
    });
    for (const type of ['pointerup', 'pointercancel']) frame.addEventListener(type, (e) => fingers.delete(e.pointerId));
    frame.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!step) return;
      e.preventDefault(); e.stopPropagation();
      x += step[0] * r * 0.01; y += step[1] * r * 0.01;
      moved();
    });
    new ResizeObserver(draw).observe(frame);
    el.querySelector('[data-photo-use]').addEventListener('click', () => { clearTimeout(waiting); onUse(crop()); });
    el.querySelector('[data-photo-back]').addEventListener('click', () => { clearTimeout(waiting); onTry(null); pick(); });
    moved();
    el.scrollIntoView({ block: 'nearest' });
  }

  el.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if ('photoClose' in t.dataset) { forget(); onClose(); return; }
    if (!t.dataset.photo) return;
    say('Getting the photo…');
    try { await place(await downloadCover(photos[t.dataset.photo])); } catch { say('Couldn’t get that photo.'); }
  });
  el.addEventListener('change', (e) => { if (e.target.type === 'file' && e.target.files[0]) place(e.target.files[0]); });
  pick();
  return el;
}
