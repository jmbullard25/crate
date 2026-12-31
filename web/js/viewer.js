// Looks at pictures one by one, as large as the screen: swipe or use the arrows for the next, pinch, double-tap or click to zoom in.
import { icon } from './icons.js';

const MOST = 6; // times as large

/**
 * `pictures` are [{src() → address (a promise), alt}], `at` is the first one to show. `foot(n)` gives the HTML below picture n, and
 * `onFoot(event, n)` hears of clicks and choices there; it returns what to do next: 'redraw', 'gone' (that picture is removed) or nothing.
 */
export function openViewer({ pictures, at = 0, foot, onFoot, onClose }) {
  const el = Object.assign(document.createElement('dialog'), { className: 'viewer' });
  el.setAttribute('aria-label', 'Pictures');
  el.innerHTML = `<div class="viewer-head"><button class="btn" data-viewer="close">Done</button><output aria-live="polite"></output></div>
    <div class="viewer-track" tabindex="-1"></div>
    <button class="viewer-step back" data-viewer="-1" aria-label="Previous picture">${icon('back')}</button><button class="viewer-step next" data-viewer="1" aria-label="Next picture">${icon('back')}</button>
    <div class="viewer-foot"></div>`;
  const track = el.querySelector('.viewer-track');
  const pageHTML = (p) => `<div class="viewer-page"><img alt="${p.alt ?? ''}" draggable="false"><p role="status"></p></div>`;
  track.innerHTML = pictures.map(pageHTML).join('');
  let now = -1;

  async function load(n) {
    const page = track.children[n];
    if (!page || page.asked) return;
    page.asked = true;
    const [img, note] = page.children;
    const slow = setTimeout(() => { note.textContent = 'Loading…'; }, 300);
    try {
      img.src = await pictures[n].src();
      await img.decode();
      page.classList.add('ready');
      note.textContent = '';
    } catch { page.asked = false; note.textContent = 'Couldn’t load this picture.'; }
    clearTimeout(slow);
  }

  function arrive(n) {
    if (n === now) return;
    if (track.children[now]) zoom(track.children[now], 1);
    now = n;
    el.querySelector('output').textContent = pictures.length > 1 ? `${n + 1} of ${pictures.length}` : '';
    el.querySelector('.back').disabled = n === 0;
    el.querySelector('.next').disabled = n === pictures.length - 1;
    el.querySelector('.viewer-foot').innerHTML = foot(n);
    load(n).then(() => { load(n + 1); load(n - 1); });
  }
  const go = (n, smooth = true) => {
    const to = Math.max(0, Math.min(pictures.length - 1, n));
    const still = !smooth || matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: to * track.clientWidth, behavior: still ? 'instant' : 'smooth' });
    if (still) arrive(to);
  };
  track.addEventListener('scroll', () => { const n = Math.round(track.scrollLeft / track.clientWidth); if (pictures[n]) arrive(n); }, { passive: true });

  // ---------- Zooming ----------
  /** Makes a page's picture `k` times as large, keeping what's at (x, y) on screen there. */
  function zoom(page, k, x = innerWidth / 2, y = innerHeight / 2) {
    const img = page.firstElementChild, before = img.getBoundingClientRect();
    if (!img.naturalWidth || !before.width) return;
    k = Math.max(1, Math.min(MOST, k));
    page.k = k;
    const fit = Math.min(page.clientWidth / img.naturalWidth, page.clientHeight / img.naturalHeight);
    img.style.cssText = k === 1 ? '' : `width:${img.naturalWidth * fit * k}px;height:${img.naturalHeight * fit * k}px;max-width:none;max-height:none`;
    page.classList.toggle('zoomed', k > 1);
    track.classList.toggle('held', k > 1); // moving around in it doesn't go to the next one
    if (k === 1) return;
    const after = img.getBoundingClientRect();
    page.scrollLeft += after.left + (x - before.left) / before.width * after.width - x;
    page.scrollTop += after.top + (y - before.top) / before.height * after.height - y;
  }
  const toggle = (page, e) => zoom(page, page.k > 1 ? 1 : 2.5, e.clientX, e.clientY);
  let tapped = 0;
  track.addEventListener('click', (e) => {
    const page = e.target.closest('.viewer-page');
    if (!page || e.target.tagName !== 'IMG') return;
    if (e.pointerType !== 'touch') { toggle(page, e); return; }
    if (e.timeStamp - tapped < 320) { tapped = 0; toggle(page, e); } else tapped = e.timeStamp;
  });
  let pinch = null;
  const spread = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  track.addEventListener('touchstart', (e) => {
    pinch = e.touches.length === 2 ? { page: track.children[now], from: spread(e.touches), k: track.children[now].k ?? 1 } : null;
    if (pinch) e.preventDefault();
  }, { passive: false });
  track.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches;
    zoom(pinch.page, pinch.k * spread(e.touches) / pinch.from, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  }, { passive: false });
  track.addEventListener('touchend', () => { pinch = null; });

  // ---------- Buttons and keys ----------
  const heard = (e) => {
    const next = onFoot(e, now);
    if (next === 'redraw') el.querySelector('.viewer-foot').innerHTML = foot(now);
    if (next !== 'gone') return;
    pictures.splice(now, 1);
    track.children[now].remove();
    if (!pictures.length) { el.close(); return; }
    const n = Math.min(now, pictures.length - 1);
    now = -1;
    go(n, false);
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-viewer]')?.dataset.viewer;
    if (b === 'close') el.close(); else if (b) go(now + Number(b));
    else if (e.target.closest('.viewer-foot')) heard(e);
  });
  el.addEventListener('change', heard);
  el.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the page below has its own use for Esc and the arrows
    if (e.target.matches('select')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(now + (e.key === 'ArrowLeft' ? -1 : 1)); }
  });
  const resized = () => { const n = now; if (track.children[n]) zoom(track.children[n], 1); go(n, false); };
  addEventListener('resize', resized);
  el.addEventListener('close', () => { removeEventListener('resize', resized); el.remove(); onClose?.(); });
  document.body.append(el);
  el.showModal();
  track.focus({ preventScroll: true });
  go(at, false);
  return el;
}
