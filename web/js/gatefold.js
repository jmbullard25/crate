// A cover that opens like a book, to show what's printed inside. It belongs to the cover's kit (see media.js) and moves with it.

const half = (side, picture) => `<div class="fold-page ${side}">${picture ? `<img alt="" decoding="sync" class="${picture.whole ? `whole ${side}` : ''}" src="${picture.src}">` : ''}<i></i></div>`;

/**
 * `room` is the width there is for the open cover. pose(p) opens it: 0 is closed, 1 is flat. show({both, left, right}) takes the
 * addresses of the pictures inside. `spread` is where the open cover ends up, within the kit.
 */
export function makeFold(kit, room) {
  const { w, h } = kit, scale = Math.min(1, room / (2 * w));
  const spread = { x: kit.total / 2 - w * scale, y: (h - h * scale) / 2, w: 2 * w * scale, h: h * scale };
  const el = document.createElement('div');
  el.className = 'fold';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `width:${w}px;height:${h}px;visibility:hidden`;
  const cover = kit.el.firstElementChild;
  let pages, front = null;
  const show = ({ both, left, right } = {}) => {
    const of = (own) => (both ? { src: both, whole: true } : own && { src: own });
    const old = front;
    el.innerHTML = half('right', of(right)) + half('left', of(left));
    pages = [...el.children];
    if (old) el.append(old);
  };
  show();
  kit.el.append(el);

  let last = 0;
  const pose = (p) => {
    last = p;
    el.style.visibility = p > 0 ? '' : 'hidden';
    cover.style.visibility = p > 0 ? 'hidden' : '';
    if (!(p > 0)) { front?.remove(); front = null; return; }
    if (!front) { // the cover as it is now, with its picture loaded
      front = cover.cloneNode(true);
      front.className = 'fold-front';
      front.style.cssText = '';
      el.append(front);
    }
    const a = Math.min(180, 180 * p), mix = (from, to) => from + (to - from) * Math.min(1, p);
    el.style.transform = `translate(${mix(0, kit.total / 2)}px, ${mix(0, spread.y)}px) scale(${mix(1, scale)})`;
    // Two flat pieces that turn around the spine and take over from each other halfway, so nothing depends on 3D layers.
    const far = `perspective(${Math.round(w * 5)}px)`, [right, left] = pages;
    front.style.visibility = a < 90 ? '' : 'hidden';
    left.style.visibility = a < 90 ? 'hidden' : '';
    front.style.transform = `${far} rotateY(${-a}deg)`;
    left.style.transform = a < 180 ? `${far} rotateY(${180 - a}deg)` : '';
    right.style.setProperty('--shade', String(0.45 * (1 - p)));
    left.style.setProperty('--shade', String(0.45 * (1 - p)));
  };
  return { el, spread, pose, show: (pictures) => { show(pictures); pose(last); } };
}
