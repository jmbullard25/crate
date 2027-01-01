import { icon } from './icons.js';
import { amongCopies, arrangement, CONDITIONS, copiesOf, countIn, creatorLabel, displayTitle, divisionOf, dlcList, FORMAT_KEYS, formatOf, FORMATS, hasOriginality, hasTracks, hoursToMinutes, inSection, isDigital, isPlayed, kindOf, lastAdded, newID, newItem, ORIGINALITY, parseDivision, parseLibrary, playTime, quantity, sameName, SECTIONS, sectionName, SORTS, trackList, valueOf, withCopyChanged } from './model.js';
import { downscaleImage, download, exportCSV, makeBackup, parseCollectionCSV, readBackup } from './io.js';
import { project, reducedMotion, rubberband, Spring, VelocityTracker } from './spring.js';
import { store } from './store.js';
import { sync } from './sync.js';
import { defaultQuery, discogs, downloadCover, findCovers } from './covers.js';
import { findTracks, totalTime } from './tracks.js';
import { barcodeKey, consoleChoices, consoleNames, lookUpBarcode, ownConsole, tidyBarcode, validBarcode } from './barcode.js';
import { findBack, frontCover } from './boxes.js';
import { canSearch, formatsOf, ranked, readQuery, searchShelf, shelfOf, SHELVES, versionsOf } from './find.js';
import { backOf, canFold, canTurn, hasExtras, insideOf, isGatefold, isSpread, KINDS, kindName, kindsFor, ownPictures, picturesOf, readExtras, withFound, withGatefold, withKind, withoutPicture, withPictures, waitingFor, wantsBoxBack, withBoxBack } from './extras.js';
import { findSides, isSquare, RULES, SIZE } from './inside.js';
import { makeFold } from './gatefold.js';
import { openViewer } from './viewer.js';
import { alreadyHere, describe, findDuplicates, groupKey, nameKey, waysToMerge } from './duplicates.js';
import { planDLC, planGames, readOwned, steam } from './steam.js';
import { readPhoto, startCamera } from './scanner.js';
import { cartColor, cartColorName, hasShell, isCard, packCartColor } from './cart.js';
import { markOf } from './marks.js';
import { ease, kitKey, makeKit, mediumOf } from './media.js';
import { countOf, findGear, gearFor, likeIt, partOf } from './gear.js';
import { AS_PHOTO, drawingOf, drawnAs, hardwareColors, hardwarePicture, makeHardwareKit, packHardwareColor, swapsGames, turnsFor } from './hardware.js';
import { AMOUNTS, changeVinylColor, colorName, hasAmount, hasMoreColors, hexOf, isCounted, MOST_COLORS, MOST_RECORDS, pressingText, recordCount, VINYL_COLORS, VINYL_LOOKS, vinylColor, vinylColorName, vinylRecords, withRecordColor, withRecordCount } from './vinyl.js';
import { photoTool } from './vinylphoto.js';
import { askedKey, discogsEstimate, discogsPrices, estimateAll, hasValue, inventory, money, needsAttention, parseMoney, priceable, priceLinks, pricedInNotes, rangeOf, roughMoney, usePrices, usePricesInNotes, valuedText, worth } from './value.js';

// ============ State ============

const prefs = loadPrefs();
const state = {
  section: prefs.section ?? 'all',
  query: '',
  sort: SORTS[prefs.sort] ? prefs.sort : 'artist',
  view: prefs.view === 'list' ? 'list' : 'grid',
  inspector: prefs.summaryPanel === true, // collection summary beside the covers (large screens)
  expanded: new Set(Array.isArray(prefs.expanded) ? prefs.expanded : []), // formats opened up in the sidebar
  selection: new Set(),
  anchor: null,
  selecting: false, // phone/tablet multi-select mode
};

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem('crate.prefs')) ?? {}; } catch { return {}; }
}
function savePrefs() {
  try {
    localStorage.setItem('crate.prefs', JSON.stringify({
      section: state.section, sort: state.sort, view: state.view, summaryPanel: state.inspector, expanded: [...state.expanded],
    }));
  } catch { /* private mode — fine */ }
}

const $ = (id) => document.getElementById(id);
const wideMQ = matchMedia('(min-width: 1100px)');
const narrowMQ = matchMedia('(max-width: 759px)');
const isWide = () => wideMQ.matches;
const isNarrow = () => narrowMQ.matches;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

let visible = []; // items currently shown, in display order

// ============ Rendering ============

// The cover sits in a square slot; tall formats (tapes, VHS, DVD) keep their real shape inside it,
// bottom-aligned like cases on a shelf, so rows and titles still line up.
function artHTML(item, { small = false, full = false, extra = '' } = {}) {
  const f = FORMATS[item.format], drawn = drawingOf(item);
  if (drawn) return `<div class="slot${small ? ' small' : ''}"><div class="art drawn${small ? ' small' : ''}"><img class="drawing" src="${hardwarePicture(drawn)}" alt="">${extra}</div></div>`;
  let img = '';
  if (item.hasArtwork) {
    // Whichever size is at hand shows until the right one has loaded (see loadArt).
    const done = full ? store.cachedArtworkURL(item.id) : store.cachedThumbURL(item.id);
    const src = done ?? store.cachedThumbURL(item.id) ?? store.cachedArtworkURL(item.id);
    // Safari throws away decoded covers once they're off screen, and shows a gap while it decodes them again,
    // unless told to do that at once. The small ones take about a millisecond.
    img = `<img${full ? '' : ' decoding="sync"'}${src ? ` src="${src}" class="loaded"` : ''}${done ? '' : ` data-art="${item.id}"${full ? ' data-full' : ''}`} alt="">`;
  }
  return `<div class="slot${small ? ' small' : ''}"><div class="art${small ? ' small' : ''}${f.ar ? ' tall' : ''}" style="--tint:${f.tint};--ar:${f.ar ?? 1}">${icon(f.icon)}<span class="fmt">${f.name}</span>${img}${extra}</div></div>`;
}

/** Sorted by value, the lists say what that is. */
const byValue = () => state.sort === 'value' && currentSort() === 'value';

function subtitleFor(item) {
  const parts = [byValue() && money(valueOf(item)), item.artist, item.year].filter(Boolean);
  return parts.length ? parts.join(' · ') : FORMATS[item.format].name;
}

/** '×2' when you have more than one; nothing otherwise. */
function countHTML(item, cls) {
  const n = quantity(item);
  return n > 1 ? `<span class="${cls}"><span aria-hidden="true">×${n}</span><span class="visually-hidden">, ${n} copies</span></span>` : '';
}

/** 'Modified' or 'All Original', for hardware where that's noted. */
const originalityOf = (item) => (hasOriginality(item.format) ? amongCopies(item, (c) => c.originality && ORIGINALITY[c.originality].name) : '');
const conditionsOf = (item) => amongCopies(item, (c) => CONDITIONS[c.condition].short);

function renderSidebar() {
  const row = (section, name, iconName, tint) => `
    <button class="side-item" data-section="${esc(section)}" aria-current="${state.section === section}" style="${tint ? `--tint:${tint}` : ''}">
      ${icon(iconName)}<span class="name">${esc(name)}</span><span class="count">${store.count(section).toLocaleString()}</span>
    </button>`;
  // A row with more inside: its name opens all of it, the arrow shows or hides the parts.
  const parentRow = (section, name, iconName, tint, { key, what, parts }) => {
    if (!parts.length) return row(section, name, iconName, tint);
    const open = state.expanded.has(key);
    const label = esc(`${name}: ${what}`);
    return `<div class="side-parent" data-section="${section}" style="${tint ? `--tint:${tint}` : ''}">
        <button class="side-item" aria-current="${state.section === section}">${icon(iconName)}<span class="name">${esc(name)}</span></button>
        <button class="side-toggle" data-expand="${key}" aria-expanded="${open}" aria-controls="side-sub-${key}" aria-label="${label}">${icon('chevronDown')}</button>
        <span class="count">${store.count(section).toLocaleString()}</span>
      </div>
      <div class="side-sub${open ? ' open' : ''}" id="side-sub-${key}" role="group" aria-label="${label}"><div>${parts.map((p) =>
        `<button class="side-item" data-section="${esc(p.section)}" title="${esc(p.name)}" aria-current="${p.current}">
          <span class="name">${esc(p.name)}</span><span class="count">${p.count.toLocaleString()}</span></button>`).join('')}</div></div>`;
  };
  const libraryRow = (key, tint) => parentRow(key, SECTIONS[key].name, SECTIONS[key].icon, tint, {
    key, what: 'formats',
    parts: store.formatsIn(key).map(({ format, count }) => {
      const section = `lib:${key}:${format}`;
      return { section, name: FORMATS[format].name, count, current: state.section === section };
    }),
  });
  const here = parseDivision(state.section);
  const formatRow = (f) => parentRow(`format:${f}`, FORMATS[f].name, FORMATS[f].icon, FORMATS[f].tint, {
    key: f, what: kindOf(f) === 'game' ? 'consoles' : 'genres',
    parts: store.divisions(f).map(({ name, count }) => ({
      section: `in:${f}:${name}`, name: name || divisionOf(f).none, count, current: here?.format === f && sameName(here.name, name),
    })),
  });
  let html = `<div class="side-heading">Library</div>
    ${libraryRow('all')}
    ${libraryRow('recent')}
    ${libraryRow('favorites', 'var(--pink)')}
    ${libraryRow('wishlist', 'var(--orange)')}`;
  const formats = store.formatsInUse();
  if (formats.length) {
    html += `<div class="side-heading">Formats</div>` +
      formats.map(formatRow).join('');
  }
  const shelves = store.shelves();
  if (shelves.length) {
    html += `<div class="side-heading">Shelves</div>` + shelves.map((s) => row(`shelf:${s}`, s, 'shelf', 'var(--text-2)')).join('');
  }
  html += `<p class="side-footer" id="side-footer">${footerHTML()}</p>`;
  $('sidebar').innerHTML = html;
}

/** Shows or hides what's inside a row of the side menu. */
function toggleParts(key) {
  const open = !state.expanded.has(key);
  if (open) state.expanded.add(key); else state.expanded.delete(key);
  savePrefs();
  $('sidebar').querySelector(`[data-expand="${CSS.escape(key)}"]`).setAttribute('aria-expanded', open);
  $(`side-sub-${key}`).classList.toggle('open', open);
}

function footerHTML() {
  return ['off', 'available'].includes(sync.status)
    ? `Stored on this device. ${sync.status === 'available' ? '<button class="link-btn" data-action="sync">Sync with server</button>' : '<button class="link-btn" data-action="backup">Back up</button>'}`
    : `<button class="link-btn" data-action="sync">${esc(syncText())}</button>`;
}

function renderToolbar() {
  const n = visible.length;
  const selecting = state.selecting || (!isWide() && state.selection.size > 1);
  $('title').textContent = selecting ? `${state.selection.size} Selected` : sectionName(state.section);
  $('subtitle').textContent = state.selection.size > 1 && !selecting
    ? `${state.selection.size} of ${plural(n, 'item')} selected`
    : [FORMATS[parseDivision(state.section)?.format]?.name ?? SECTIONS[parseLibrary(state.section)?.base]?.name, plural(total(visible), 'item')].filter(Boolean).join(' · ');
  document.title = `${sectionName(state.section)} — Crate`;
  for (const b of document.querySelectorAll('.seg')) b.setAttribute('aria-checked', b.dataset.view === state.view);
  $('inspector-btn').setAttribute('aria-pressed', state.inspector);
  $('app').classList.toggle('inspector-hidden', !state.inspector);
}

function renderCollection() {
  const sort = currentSort();
  visible = store.query(state.section, state.query, sort);
  const groups = groupsOf(visible, sort);
  const el = $('collection');
  el.classList.toggle('selecting', state.selecting);

  if (!store.ready) { el.innerHTML = ''; return; }
  if (!visible.length) { el.innerHTML = emptyHTML(); return; }

  if (state.view === 'grid') {
    el.innerHTML = `<div class="grid" role="listbox" aria-multiselectable="true" aria-label="${esc(sectionName(state.section))}">${groupedHTML(groups, cardHTML)}</div>`;
  } else if (isNarrow()) {
    el.innerHTML = `<div class="rows" role="listbox" aria-multiselectable="true">${groupedHTML(groups, rowHTML)}</div>`;
  } else {
    el.innerHTML = tableHTML(groups);
  }
  observeArtwork(el);
  hideLiftSource();
}

/** How many things these are, counting every copy that belongs in the section on show. */
const total = (items) => items.reduce((n, i) => n + countIn(i, state.section), 0);

/** Splits sorted items where there are headers, such as one for each console. A lone group usually needs none. */
function groupsOf(items, sort) {
  const { group, always } = arrangement(state.section, sort);
  if (!group) return [{ items }];
  const groups = [];
  let last;
  for (const item of items) {
    const name = group(item), key = name.toLowerCase();
    if (key !== last) groups.push({ name, items: [] });
    last = key;
    groups.at(-1).items.push(item);
  }
  return groups.length > 1 || always ? groups : [{ items }];
}

const groupHeadHTML = (g) => `<span class="name">${esc(g.name)}</span><span class="count">${total(g.items).toLocaleString()}</span>`;

const groupedHTML = (groups, itemHTML) => groups.map((g) => (g.name == null ? g.items.map(itemHTML).join('')
  : `<div class="group" role="group" aria-label="${esc(g.name)}"><div class="group-head" aria-hidden="true">${groupHeadHTML(g)}</div>${g.items.map(itemHTML).join('')}</div>`)).join('');

function cardHTML(item) {
  return `<div class="card" role="option" data-id="${item.id}" aria-selected="${state.selection.has(item.id)}" tabindex="-1">
    ${artHTML(item, { extra: `${item.isFavorite ? `<span class="fav" aria-label="Favorite">${icon('heartFill')}</span>` : ''}${countHTML(item, 'qty')}<span class="check">${icon('check')}</span>` })}
    <div class="meta"><div class="t">${esc(displayTitle(item))}</div><div class="s">${esc(subtitleFor(item))}</div></div>
  </div>`;
}

function rowHTML(item) {
  const cond = conditionsOf(item);
  return `<div class="row" role="option" data-id="${item.id}" aria-selected="${state.selection.has(item.id)}">
    ${artHTML(item, { small: true })}
    <div class="txt"><div class="t">${esc(displayTitle(item))}${item.isFavorite ? `<span class="heart-inline">${icon('heartFill')}</span>` : ''}${countHTML(item, 'qty-inline')}</div>
    <div class="s">${esc([byValue() && money(valueOf(item)), item.artist, FORMATS[item.format].name, item.year, playTime(item), originalityOf(item)].filter(Boolean).join(' · '))}</div></div>
    ${cond ? `<span class="badge">${cond}</span>` : ''}
  </div>`;
}

/** Sorting by console only means something where there are games, and by artist where there's anything else. */
function sortsHere() {
  const here = store.items.filter((i) => inSection(i, state.section));
  const games = here.filter((i) => FORMATS[i.format].game).length;
  const played = here.some((i) => i.playMinutes && isPlayed(i.format));
  const value = here.some((i) => valueOf(i) != null);
  const music = parseDivision(state.section) ? 0 : here.filter((i) => kindOf(i.format) === 'music').length;
  return Object.keys(SORTS).filter((key) => (key === 'console' ? games > 0 : key === 'played' ? played : key === 'value' ? value : key === 'genre' ? music > 0 : key === 'artist' ? !games || games < here.length : true));
}

/** The chosen sort, or its counterpart where that one doesn't apply. The choice itself is kept for other sections. */
function currentSort(sorts = sortsHere()) {
  if (sorts.includes(state.sort)) return state.sort;
  return state.sort === 'artist' ? 'console' : 'artist';
}

const COLUMNS = [
  { key: 'title', label: 'Title', sort: 'title' },
  { key: 'artist', label: 'Artist', sort: 'artist' },
  { key: 'format', label: 'Format', sort: 'format', cls: 'c-format' },
  { key: 'year', label: 'Year', sort: 'year', cls: 'c-year' },
  { key: 'label', label: 'Label', cls: 'c-label' },
  { key: 'condition', label: 'Cond.', cls: 'c-condition' },
  { key: 'location', label: 'Shelf', cls: 'c-shelf' },
  { key: 'value', label: 'Value', sort: 'value', cls: 'c-value' },
  { key: 'dateAdded', label: 'Added', sort: 'dateAdded', cls: 'c-added' },
];

function tableHTML(groups) {
  const sorts = sortsHere(), sort = currentSort(sorts);
  const priced = sort === 'value', shown = COLUMNS.filter((c) => c.key !== (priced ? 'label' : 'value')); // there's no room for both
  const columns = sorts.includes('artist') ? shown : shown.map((c) => (c.key === 'artist' ? { ...c, label: 'Console', sort: 'console' } : c));
  const head = columns.map((c) => `<th class="${c.cls ?? ''}" ${c.sort ? `data-sort="${c.sort}"` : ''} ${sort === c.sort ? `aria-sort="${['dateAdded', 'value'].includes(c.sort) ? 'descending' : 'ascending'}"` : ''}>${c.label}</th>`).join('');
  const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const rowOf = (i) => {
    const f = FORMATS[i.format];
    return `<tr data-id="${i.id}" aria-selected="${state.selection.has(i.id)}">
      <td>${artHTML(i, { small: true })}</td>
      <td class="t">${esc(displayTitle(i))}${i.isFavorite ? `<span class="heart-inline">${icon('heartFill')}</span>` : ''}${countHTML(i, 'qty-inline')}${originalityOf(i) ? `<span class="orig-inline">${originalityOf(i)}</span>` : ''}</td>
      <td>${esc(i.artist)}</td>
      <td><span class="fmt-cell" style="--tint:${f.tint}">${icon(f.icon)}${f.name}</span></td>
      <td>${i.year ?? ''}</td>
      ${priced ? '' : `<td class="muted c-label">${esc(i.label)}</td>`}
      <td class="c-condition">${conditionsOf(i)}</td>
      <td class="muted c-shelf">${esc(amongCopies(i, (c) => c.location))}</td>
      ${priced ? `<td class="c-value">${money(valueOf(i))}</td>` : ''}
      <td class="muted c-added">${dateFmt.format(new Date(lastAdded(i)))}</td>
    </tr>`;
  };
  // Five columns are always there; the rest hide on smaller windows, and spanning those would leave a gap.
  const body = groups.map((g) => `<tbody>${g.name == null ? '' : `<tr class="group-row"><th scope="rowgroup" colspan="5"><span class="group-head">${groupHeadHTML(g)}</span></th></tr>`}${g.items.map(rowOf).join('')}</tbody>`).join('');
  return `<table class="table" role="grid" aria-multiselectable="true"><thead><tr><th aria-label="Artwork"></th>${head}</tr></thead>${body}</table>`;
}

function emptyHTML() {
  if (state.query) {
    return `<div class="empty"><div>${icon('search')}<h2>No Results for “${esc(state.query)}”</h2><p>Check the spelling or try a new search.</p></div></div>`;
  }
  if (!store.items.length) {
    return `<div class="empty"><div>${icon('vinyl')}<h2>Start Your Collection</h2>
      <p>Add the records, tapes, discs and videos you own — or want to own.</p>
      <div class="actions">
        <button class="btn primary large" data-action="add">${icon('plus')}Add First Item</button>
        <button class="btn large" data-action="import-discogs">${icon('import')}Import a Collection</button>
        <button class="btn large" data-action="restore">Restore Backup</button>
      </div></div></div>`;
  }
  const msg = {
    favorites: ['heart', 'No Favorites Yet', 'Tap the heart on any item to keep it here.'],
    wishlist: ['sparkle', 'Your Wishlist Is Empty', 'Keep track of things you’re hunting for.'],
    recent: ['clock', 'Nothing Added Recently', 'Items you add in the last 30 days appear here.'],
  }[parseLibrary(state.section)?.base ?? state.section] ?? ['box', 'Nothing Here', 'Nothing in your collection matches this section.'];
  return `<div class="empty"><div>${icon(msg[0])}<h2>${msg[1]}</h2><p>${msg[2]}</p></div></div>`;
}

// Artwork loads lazily, well before cards scroll into view. The margin only works with the scroller itself as root.
const onArtNear = (entries, observer) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    observer.unobserve(e.target);
    loadArt(e.target);
  }
};
const collectionArt = new IntersectionObserver(onArtNear, { root: $('collection'), rootMargin: '1500px 0px' });
const otherArt = new IntersectionObserver(onArtNear);

async function loadArt(img) {
  const item = store.get(img.dataset.art);
  if (!item) return;
  try {
    const url = await ('full' in img.dataset ? store.artworkURL(item) : store.thumbURL(item));
    if (!url) return;
    // Decode before showing it, so that it doesn't hold up a frame or blank out the small copy.
    const ready = new Image();
    ready.src = url;
    await ready.decode();
    if (img.dataset.art !== item.id || !img.isConnected) return;
    if ('full' in img.dataset) {
      img.src = url;
      img.removeAttribute('data-art');
      img.classList.add('loaded');
      return;
    }
    // Put the decoded image itself in: giving its address to the old one would load it all over again.
    ready.alt = '';
    ready.decoding = 'sync';
    const fade = !img.classList.contains('loaded');
    if (!fade) ready.className = 'loaded';
    img.replaceWith(ready);
    if (fade) requestAnimationFrame(() => requestAnimationFrame(() => ready.classList.add('loaded')));
  } catch { /* unreadable, or replaced meanwhile: the placeholder or small copy stays */ }
}

let lastScroll = 0, scrolling = 0, preparing;

/** Resolves when the browser is idle and nobody is scrolling. */
async function quiet() {
  do {
    await new Promise((resolve) => { setTimeout(resolve, 100); });
    if (window.requestIdleCallback) await new Promise((resolve) => { requestIdleCallback(resolve, { timeout: 1000 }); });
  } while (performance.now() - lastScroll < 500);
}

/** Makes the small covers that are missing, and swaps them in for the full ones on show. */
function prepareThumbs() {
  clearTimeout(preparing);
  preparing = setTimeout(() => store.prepareThumbs(quiet, (id) => {
    const img = $('collection').querySelector(`[data-id="${CSS.escape(id)}"] .art img.loaded`);
    if (img) { img.dataset.art = id; loadArt(img); }
  }), 1000);
}

function observeArtwork(root) {
  const observer = root === $('collection') ? collectionArt : otherArt;
  for (const img of root.querySelectorAll('img[data-art]')) observer.observe(img);
}

/** Re-render a single item in place (keeps scroll position and avoids re-sorting while editing). */
function refreshItem(id) {
  const item = store.get(id);
  const el = $('collection').querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!item || !el) return;
  const html = el.classList.contains('card') ? cardHTML(item) : el.classList.contains('row') ? rowHTML(item) : null;
  if (html) {
    el.outerHTML = html;
  } else {
    // table row: re-render whole table is cheap enough but loses nothing important
    renderCollection();
    return;
  }
  observeArtwork($('collection'));
  hideLiftSource();
}

function renderSelection() {
  for (const el of $('collection').querySelectorAll('[data-id]')) {
    el.setAttribute('aria-selected', state.selection.has(el.dataset.id));
  }
  renderToolbar();
  renderSelectBar();
  if (isWide()) renderInspector();
}

function renderAll() {
  renderSidebar();
  renderCollection();
  renderToolbar();
  renderSelectBar();
  renderInspector();
}

// ============ Summary panel & detail ============

function renderInspector() {
  const el = $('inspector');
  if (!isWide()) { el.innerHTML = ''; return; }
  const ids = [...state.selection];
  el.innerHTML = ids.length > 1 ? batchHTML(ids) : summaryHTML();
  if (ids.length > 1) bindBatch(el, new Set(ids));
  observeArtwork(el);
}

const options = (map, selected) => Object.entries(map)
  .map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(v.name)}</option>`).join('');

/** Genres are shared by all music, whatever the format, but not with films. */
const genresFor = (format) => (i) => kindOf(i.format) === kindOf(format);

function datalist(id, field, among) {
  return `<datalist id="${id}">${store.suggestions(field, among).slice(0, 400).map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;
}

const addedHTML = (copy) => `<div class="field"><span>Added</span><span class="value" data-added>${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(copy.dateAdded))}</span></div>`;

/** What can differ between copies. */
function copyFieldsHTML(item, copy, n) {
  return `<label class="field"><span>Condition</span><select data-field="condition">${options(CONDITIONS, copy.condition)}</select></label>
      <label class="field"><span>Sleeve / Case</span><select data-field="sleeveCondition">${options(CONDITIONS, copy.sleeveCondition)}</select></label>
      ${hasOriginality(item.format) ? originalityHTML(copy, n) : ''}
      <label class="field"><span>Shelf</span><input data-field="location" list="dl-location" value="${esc(copy.location)}" placeholder="e.g. Living room"></label>
      ${addedHTML(copy)}
      ${moneyHTML(item, copy)}
      ${n && hasLooks(item) ? `<button class="field copy-color" data-color-copy="${esc(copy.id)}">${colorRowHTML(item, copy, n)}</button>` : ''}
      ${n ? notesHTML(copy, `Notes on copy ${n}`, 'Where you found it…') : ''}`;
}

/** What was changed only shows for something that's modified, but is kept when that's switched off and on. */
const originalityHTML = (copy, n) => `<label class="field"><span>Originality</span><select data-field="originality">${options(ORIGINALITY, copy.originality)}</select></label>
      <label class="field notes mods" data-mods ${copy.originality === 'modified' ? '' : 'hidden'}><span>Changed</span><textarea data-field="mods" rows="2" aria-label="What was changed${n ? ` on copy ${n}` : ''}" placeholder="One per line, e.g. LCD screen">${esc(copy.mods)}</textarea></label>`;
function refreshMods(detail) {
  for (const el of detail.querySelectorAll('[data-mods]')) el.hidden = el.closest('[data-copy]').querySelector('[data-field="originality"]').value !== 'modified';
}

const moneyField = (label, field, cents) => `<label class="field"><span>${label}</span><input data-money="${field}" inputmode="decimal" autocomplete="off" value="${esc(money(cents))}" placeholder="—"></label>`;

/** Something on the wishlist has no price paid yet, and a digital game can't be sold on. */
function moneyHTML(item, copy) {
  return `${item.isWishlist ? '' : moneyField('Price Paid', 'pricePaid', copy.pricePaid)}
      ${hasValue(item) ? moneyField('Value', 'value', copy.value) : ''}
      ${hasValue(item) && item.discogsID && sync.connected ? `<div class="field"><span data-valued>${esc(valuedText(copy))}</span><button class="btn link-btn suggest" data-action="suggest-value">Suggest from Discogs</button></div>`
        : hasValue(item) ? `<div class="field"><span>Check Prices</span><span class="value price-links" data-price-links>${priceLinksHTML(item)}</span></div>
      <p class="valued-from" data-valued>${esc(valuedText(copy))}</p>` : ''}`;
}
const priceLinksHTML = (item) => priceLinks(item).map((l) => `<a class="link-btn" href="${esc(l.url)}" target="_blank" rel="noopener">${l.name}</a>`).join('');

/** Prices follow the item everywhere but in the field being typed in. */
function refreshMoney() {
  for (const d of document.querySelectorAll('[data-detail]')) {
    const item = store.get(d.dataset.detail);
    if (!item) continue;
    const copies = new Map(copiesOf(item).map((c) => [c.id, c]));
    for (const el of d.querySelectorAll('[data-money], [data-valued]')) {
      const copy = copies.get(el.closest('[data-copy]').dataset.copy);
      if (!copy) continue;
      if (!el.dataset.money) el.textContent = valuedText(copy);
      else if (el !== document.activeElement) el.value = money(copy[el.dataset.money]);
    }
    const links = priceLinksHTML(item); // the title may have changed
    for (const el of d.querySelectorAll('[data-price-links]')) if (el.dataset.now !== links) { el.innerHTML = links; el.dataset.now = links; }
  }
}

async function suggestValue(id, copyID, button) {
  const copy = copiesOf(store.get(id)).find((c) => c.id === copyID);
  if (copy.condition === 'unknown') { toast('Set its condition first. Discogs has a price for each grade.'); return; }
  button.disabled = true;
  try {
    const prices = await discogsPrices(store.get(id).discogsID);
    noteAsked(store.get(id), prices);
    const { condition } = copiesOf(store.get(id) ?? {}).find((c) => c.id === copyID) ?? {};
    if (prices[condition] == null) { toast(NO_PRICE); return; }
    const said = `${money(prices[condition])} for ${CONDITIONS[condition].short}`;
    await store.changeMany(new Set([id]), (i) => usePrices(i, prices, copyID), `Set the value to ${said}`);
    toast(`Discogs suggests ${said}`, 'Undo', undo);
  } catch (e) {
    toast(e.reason ?? 'Can’t reach the server.');
  } finally { button.disabled = false; }
}
const NO_PRICE = 'Discogs has no price suggestion for this pressing.';

const notesHTML = (copy, label, placeholder) => `<label class="field notes"><textarea data-field="notes" aria-label="${label}" placeholder="${placeholder}">${esc(copy.notes)}</textarea></label>`;

/** One copy is shown as part of the item; several each get a block of their own. */
function copiesHTML(item) {
  const copies = copiesOf(item), n = copies.length, many = n > 1;
  const digital = isDigital(item.format) && !many; // nothing to grade, shelve or count
  const shared = `${item.isWishlist || digital ? '' : `<div class="field"><span>Quantity</span><div class="stepper" role="group" aria-label="Quantity">
        <button data-action="fewer" aria-label="Remove the last copy" ${many ? '' : 'disabled'}>${icon('minus')}</button>
        <output aria-live="polite">${n}</output>
        <button data-action="more-copies" aria-label="Add a copy">${icon('plus')}</button></div></div>`}
      <div class="field"><span>Rating</span><div class="stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((s) =>
        `<button data-star="${s}" class="${s <= item.rating ? 'on' : ''}" role="radio" aria-checked="${s === item.rating}" aria-label="${s} star${s > 1 ? 's' : ''}">${icon(s <= item.rating ? 'starFill' : 'star')}</button>`).join('')}</div></div>`;
  if (!many) {
    return `<div class="group-title">Your ${digital ? 'Game' : 'Copy'}</div>
    <div class="group" data-copy="">${shared}${digital ? addedHTML(copies[0]) + moneyHTML(item, copies[0]) : copyFieldsHTML(item, copies[0])}</div>
    <div class="group-title">Notes</div>
    <div class="group" data-copy="">${notesHTML(copies[0], 'Notes', isDigital(item.format) ? 'Which store it’s from, memories…' : 'Pressing details, where you found it, memories…')}</div>`;
  }
  return `<div class="group-title">Your Copies</div>
    <div class="group">${shared}</div>
    ${copies.map((c, i) => `<div class="group-title copy-title"><span>Copy ${i + 1}</span><button class="btn link-btn" data-action="remove-copy" aria-label="Remove copy ${i + 1}" data-id-of-copy="${esc(c.id)}">Remove</button></div>
    <div class="group" role="group" aria-label="Copy ${i + 1}" data-copy="${esc(c.id)}">${copyFieldsHTML(item, c, i + 1)}</div>`).join('')}`;
}

/** Redraws the open item's copies when there are more or fewer; edits to them leave the form alone. */
function refreshCopies(force = false) {
  const section = document.querySelector('[data-detail] [data-copies]');
  const item = section && store.get(section.closest('[data-detail]').dataset.detail);
  if (!item) return;
  refreshLooks();
  const now = copiesKey(item);
  if (!force && section.dataset.copies === now) return;
  const focused = section.contains(document.activeElement) ? document.activeElement.dataset.action : null;
  section.dataset.copies = now;
  section.innerHTML = copiesHTML(item);
  if (focused) (section.querySelector(`[data-action="${focused}"]:not(:disabled)`) ?? section.querySelector('[data-action="more-copies"]'))?.focus({ preventScroll: true });
}
const copiesKey = (item) => `${isDigital(item.format) ? 'digital ' : hasOriginality(item.format) ? 'hardware ' : ''}${hasLooks(item) ? 'colors ' : ''}${item.isWishlist ? 'wanted' : 'owned'} ${copiesOf(item).map((c) => c.id).join()}`;

/** Hours played and DLC. Steam's own hours are only shown: the next update from Steam would replace an edit. */
function playHTML(item) {
  if (!isPlayed(item.format)) return '';
  const n = dlcList(item).length;
  return `<div class="group-title">Playing</div>
    <div class="group">
      ${item.steamID ? `<div class="field"><span>Played</span><span class="value" data-played>${esc(playTime(item) || 'Not yet')}</span></div>`
        : `<label class="field"><span>Hours Played</span><input data-hours inputmode="decimal" autocomplete="off" value="${hoursValue(item)}" placeholder="—"></label>`}
      ${item.steamID ? `<div class="field"><span>Steam</span><span class="value"><a class="link-btn" href="https://store.steampowered.com/app/${item.steamID}" target="_blank" rel="noopener">View in Store</a></span></div>` : ''}
    </div>
    <div class="group-title tracks-title"><span>DLC You Own</span><span class="tracks-total" data-dlc-count>${n || ''}</span></div>
    <div class="group"><label class="field notes"><textarea data-field="dlc" aria-label="DLC you own" placeholder="One per line" rows="${Math.max(3, Math.min(n + 1, 12))}">${esc(item.dlc)}</textarea></label></div>`;
}
const hoursValue = (item) => (item.playMinutes ? String(Math.round(item.playMinutes / 0.6) / 100) : '');

/** `whole` redraws it, for another format; otherwise only what isn't being typed in follows the item. */
function refreshPlay(id, whole = false) {
  const section = document.querySelector(`[data-detail="${CSS.escape(id)}"] [data-play]`);
  const item = store.get(id);
  if (!section || !item) return;
  if (whole || !section.innerHTML !== !isPlayed(item.format) || !!section.querySelector('[data-played]') !== !!(item.steamID && isPlayed(item.format))) section.innerHTML = playHTML(item);
  const hours = section.querySelector('[data-hours]'), played = section.querySelector('[data-played]'), count = section.querySelector('[data-dlc-count]');
  if (hours && hours !== document.activeElement) hours.value = hoursValue(item);
  if (played) played.textContent = playTime(item) || 'Not yet';
  if (count) count.textContent = dlcList(item).length || '';
}

/** What goes with the cover, which moves in by itself (see lift). Without a picture, the cover is where you add one. */
function stageHTML(item) {
  if (swapsGames(item)) return '<button class="stage-hit" data-action="swap" aria-label="Put in another game"></button>';
  if (drawingOf(item)) return '<button class="stage-hit" data-action="slide" aria-label="Play it again or put it away" aria-pressed="true"></button>';
  if (item.hasArtwork) return `<button class="stage-hit" data-action="slide" aria-label="What’s inside" aria-pressed="true"></button>
    <button class="fold-hit" data-action="fold" aria-expanded="false" aria-label="Open the gatefold" hidden><span class="fold-tip">${icon('gatefold')}Open</span></button>
    <button class="btn primary fold-add" data-action="add-inside" hidden>${icon('photo')}Add a Photo of the Inside</button>
    <button class="btn primary back-add" data-action="add-back" aria-label="Add a photo of the back" hidden>${icon('photo')}Add Photo</button>`;
  return `<button class="stage-hit" data-action="artwork" aria-label="Choose your own image"></button>
    <span class="cover-hint">${matchMedia('(hover: hover)').matches ? 'Drop cover art here' : 'Tap to add your own photo'}</span>
    <button class="btn primary cover-find" data-action="find-cover">${icon('search')}Find Cover Art</button>`;
}

// Several copies can each have a color of their own. One of them is on show, and that's the one whose color the choices change.

/** Whether its copies can look different from each other. */
function hasLooks(item) {
  if (quantity(item) < 2) return false;
  if (item.format === 'gameHardware') { const drawn = drawnAs(item); return !!drawn && hardwareColors(drawn).length > 1; }
  return item.format === 'vinyl' || !!shellOf(item);
}
const copyOnShow = (item, all = copiesOf(item)) => all.find((c) => c.id === lift.copy) ?? all[0];
const placeOnShow = (item, all = copiesOf(item)) => all.indexOf(copyOnShow(item, all));
/** The item as the copy on show looks. */
const seen = (item) => ({ ...item, vinylColor: copyOnShow(item).vinylColor });
const setColor = (item, vinylColor) => store.updateCopy(item.id, copyOnShow(item).id, { vinylColor });

/** What one copy looks like: {name, chips, picture}. */
function lookOf(item, copy) {
  const one = { ...item, vinylColor: copy.vinylColor };
  if (item.format === 'vinyl') {
    const records = vinylRecords(one), names = [...new Set(records.map(vinylColorName))];
    const colors = names.length > 1 ? records.slice(0, 3).flatMap((r) => vinylColors(r).slice(0, 1)) : vinylColors(records[0]).slice(0, 3);
    return { name: names.length > 1 ? `${records.length} Records` : names[0], chips: colors.map(swatch).join('') };
  }
  if (shellOf(item)) { const now = cartColor(one, shellOf(item)); return { name: cartColorName(now), chips: swatch(now.color) }; }
  const drawn = drawingOf(one), color = drawn && hardwareColors(drawn)[drawn.color];
  return color ? { name: color.name, chips: `<i class="swatch" style="--c:${color.css}"></i>`, picture: hardwarePicture(drawn) } : { name: 'Your Photo', chips: '' };
}
const colorRowHTML = (item, copy, n) => { const { name, chips } = lookOf(item, copy); return `<span>Color<span class="visually-hidden"> of copy ${n}</span></span><span class="value">${chips}${esc(name)}</span>${icon('chevronDown')}`; };

/** All copies in a row under the cover, to pick the one on show. */
function looksHTML(item) {
  if (!hasLooks(item)) return '';
  const all = copiesOf(item), on = copyOnShow(item, all);
  return `<div class="copy-row" role="group" aria-label="Your copies">${all.map((c, i) => {
    const { name, chips, picture } = lookOf(item, c);
    return `<button data-show-copy="${esc(c.id)}" aria-pressed="${c === on}" aria-label="Copy ${i + 1}: ${esc(name)}" title="Copy ${i + 1}: ${esc(name)}">${picture ? `<img src="${picture}" alt="">` : chips ? `<span class="chips">${chips}</span>` : i + 1}</button>`;
  }).join('')}</div><p aria-live="polite">Copy ${all.indexOf(on) + 1} of ${all.length} · ${esc(lookOf(item, on).name)}</p>`;
}

function refreshLooks() {
  const at = document.querySelector('[data-detail] [data-looks]'), item = at && store.get(at.closest('[data-detail]').dataset.detail);
  if (!item) return;
  const html = looksHTML(item), hit = stage().querySelector('.stage-hit');
  if (hasLooks(item) && ['swap', 'slide'].includes(hit?.dataset.action) && !turned()) { hit.setAttribute('aria-label', 'Show the next copy'); hit.removeAttribute('aria-pressed'); }
  copiesOf(item).forEach((c, i) => {
    const row = document.querySelector(`[data-detail] [data-color-copy="${CSS.escape(c.id)}"]`);
    if (row) row.innerHTML = colorRowHTML(item, c, i + 1);
  });
  if (at.shown === html) return;
  const focused = at.contains(document.activeElement) ? document.activeElement.dataset.showCopy : null;
  at.shown = html;
  at.innerHTML = html;
  if (focused != null) at.querySelector(`[data-show-copy="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

/** Above the choices of a color: which copy they're for. */
const colorTitle = (item, text) => `<div class="group-title">${text}${hasLooks(item) ? ` · Copy ${placeOnShow(item) + 1}` : ''}</div>`;

const swatch = (color) => `<i class="swatch" style="--c:${hexOf(color)}"></i>`;
let vinylPart = 0; // which of the open record's colors the swatches change
let vinylDisc = null; // and which record in the sleeve; null for all
const openVinyl = (item) => vinylColor(item, vinylDisc ?? 0);
const vinylColors = ({ look, colors }) => (['Picture Disc', 'Photo'].includes(look) ? [] : hasMoreColors(look) ? colors : colors.slice(0, 1));

function vinylNow(item) {
  const all = vinylRecords(item), names = new Set(all.map(vinylColorName));
  if (names.size > 1) return `${all.slice(0, 5).map((r) => vinylColors(r).slice(0, 1).map(swatch).join('')).join('')}${all.length} Records`;
  return `${vinylColors(all[0]).map(swatch).join('')}${all.length > 1 ? `${all.length} × ` : ''}${vinylColorName(all[0])}`;
}
function vinylParts(now) {
  const colors = vinylColors(now), at = Math.min(vinylPart, colors.length - 1);
  if (!hasMoreColors(now.look)) return '';
  return `${colors.map((c, i) => `<button data-vinyl-part="${i}" aria-pressed="${i === at}" aria-label="Color ${i + 1}: ${colorName(c)}">${swatch(c)}</button>`).join('')}
    ${colors.length < MOST_COLORS ? `<button data-vinyl-add aria-label="Add a color" title="Add a color">${icon('plus')}</button>` : ''}
    ${colors.length > 2 ? '<button class="btn link-btn" data-vinyl-remove>Remove Color</button>' : ''}`;
}
/** The palette, and any other color. */
const swatchesHTML = (chosen, from = chosen) => `<div class="swatches" role="group" aria-label="Color">${Object.keys(VINYL_COLORS).map((c) => `<button data-vinyl-color="${c}" aria-label="${c}" title="${c}" aria-pressed="${c === chosen}">${swatch(c)}</button>`).join('')}
            <label class="any-color${!chosen || VINYL_COLORS[chosen] ? '' : ' on'}" title="Any color" style="--c:${!chosen || VINYL_COLORS[chosen] ? 'transparent' : chosen}"><input type="color" data-vinyl-any value="${hexOf(from)}" aria-label="Any color"></label></div>`;

/** The medium of a game whose cartridge or card can have a color, or null. */
const shellOf = (item) => { const medium = item.format === 'videoGame' && mediumOf(item); return medium && hasShell(medium) ? medium : null; };
const cartNow = (item) => { const now = cartColor(item, shellOf(item)); return `${swatch(now.color)}${cartColorName(now)}`; };
function cartHTML(item) {
  const medium = shellOf(item), now = cartColor(item, medium), usual = cartColor({ ...item, vinylColor: '' }, medium);
  return `${colorTitle(item, `${isCard(medium) ? 'Game Card' : 'Cartridge'} Color`)}
    <div class="group">
      <details class="vinyl-pick"><summary class="field"><span>Color</span><span class="value">${cartNow(item)}</span>${icon('chevronDown')}</summary>
        <div class="pick">${swatchesHTML(now.by ? now.color : null, now.color)}</div>
        <div class="pick looks-row"><button class="btn toggle" data-vinyl-clear aria-pressed="${now.clear}" ${now.color === 'Clear' ? 'disabled' : ''}>See-through</button></div>
        ${now.by === 'you' ? `<div class="pick"><button class="btn link-btn" data-vinyl-reset>${usual.by ? `Back to ${cartColorName(usual)}` : 'Back to the Usual Color'}</button></div>` : ''}
      </details>
    </div>`;
}

/** What hardware looks like: its color, and the drawing or your photo. */
function hardwareHTML(item) {
  const drawn = drawnAs(item);
  if (!drawn) return '';
  const shown = !!drawingOf(item), colors = shown ? hardwareColors(drawn) : [], now = colors[drawn.color];
  const chip = ({ css }) => `<i class="swatch" style="--c:${css}"></i>`;
  const color = now ? `<details class="vinyl-pick"><summary class="field"><span>Color</span><span class="value">${chip(now)}${esc(now.name)}</span>${icon('chevronDown')}</summary>
        <div class="pick"><div class="swatches" role="group" aria-label="Color">${colors.map((c) => `<button data-vinyl-color="${esc(c.name)}" aria-label="${esc(c.name)}" title="${esc(c.name)}" aria-pressed="${c === now}">${chip(c)}</button>`).join('')}</div></div>
        ${drawn.by === 'you' ? '<div class="pick"><button class="btn link-btn" data-vinyl-reset>Use the Color from the Title</button></div>' : ''}
      </details>` : '';
  if (!item.hasArtwork) return color && `${colorTitle(item, 'Look')}<div class="group">${color}</div>`;
  const src = store.cachedThumbURL(item.id) ?? store.cachedArtworkURL(item.id);
  return `${colorTitle(item, 'Look')}
    <div class="group">${color}
      <div class="field look"><span class="look-photo"><img alt="Your photo" ${src ? `class="loaded" src="${src}"` : `data-art="${item.id}"`}></span>
        <span class="looks" role="group" aria-label="What to show">${[['drawing', 'Drawing', shown], ['photo', 'Your Photo', !shown]].map(([key, name, on]) => `<button class="btn toggle" data-hardware="${key}" aria-pressed="${on}">${name}</button>`).join('')}</span></div>
    </div>`;
}

function vinylHTML(item) {
  item = seen(item);
  if (item.format === 'gameHardware') return hardwareHTML(item);
  if (shellOf(item)) return cartHTML(item);
  if (item.format !== 'vinyl') return '';
  const count = recordCount(item);
  if (vinylDisc >= count || count === 1) vinylDisc = null;
  const now = openVinyl(item), colors = vinylColors(now), chosen = colors[Math.min(vinylPart, colors.length - 1)];
  const choice = (key, value, on) => `<button class="btn toggle" data-vinyl-${key}="${value}" aria-pressed="${on}">${value}</button>`;
  return `${colorTitle(item, 'Vinyl Color')}
    <div class="group">
      <details class="vinyl-pick"><summary class="field"><span>Color</span><span class="value">${vinylNow(item)}</span>${icon('chevronDown')}</summary>
        <div class="pick vinyl-count"><span>Records in the Sleeve</span><div class="stepper" role="group" aria-label="Records in the sleeve">
          <button data-vinyl-count="-1" aria-label="One record less" ${count > 1 ? '' : 'disabled'}>${icon('minus')}</button><output aria-live="polite">${count}</output>
          <button data-vinyl-count="1" aria-label="One record more" ${count < MOST_RECORDS ? '' : 'disabled'}>${icon('plus')}</button></div>
          ${count > 1 ? `<div class="looks" role="group" aria-label="Which record to color">${['All', ...Array(count).keys()].map((n) => `<button class="btn toggle" data-vinyl-disc="${n}" aria-pressed="${n === (vinylDisc ?? 'All')}">${n === 'All' ? n : n + 1}</button>`).join('')}</div>` : ''}</div>
        <div class="pick"><span>Pattern</span><div class="looks" role="group" aria-label="Pattern">${VINYL_LOOKS.map((l) => choice('look', l, l === now.look)).join('')}</div></div>
        ${colors.length ? `<div class="pick"><span>${hasMoreColors(now.look) ? 'Colors' : 'Color'}</span>
          <div class="vinyl-parts" role="group" aria-label="Colors of the record">${vinylParts(now)}</div>
          ${swatchesHTML(chosen)}</div>
        <div class="pick looks-row"><button class="btn toggle" data-vinyl-clear aria-pressed="${now.clear}">See-through</button>
          ${hasAmount(now.look) ? `<div class="looks" role="group" aria-label="How much of the other colors">${AMOUNTS.map((a) => choice('amount', a, a === now.amount)).join('')}</div>` : ''}</div>` : ''}
        <div class="pick" data-vinyl-photo><button class="btn" data-vinyl-photos>${icon('photo')}${now.look === 'Photo' ? 'Use Another Photo' : 'Use a Photo of the Record'}</button></div>
        ${now.by === 'you' ? `<div class="pick"><button class="btn link-btn" data-vinyl-reset>${item.pressing ? 'Use the Color from Discogs' : 'Back to Black'}</button></div>` : ''}
      </details>
      ${item.pressing ? `<div class="field"><span>Discogs</span><span class="value pressing">${esc(pressingText(item.pressing))}</span></div>` : ''}
    </div>`;
}

/** Redraws the open record and its color when that changed, keeping the choices open and the focus where it was. */
function refreshVinyl() {
  const section = document.querySelector('[data-detail] [data-vinyl]');
  const own = section && store.get(section.closest('[data-detail]').dataset.detail);
  if (!own) return;
  refreshLooks();
  const item = seen(own), html = vinylHTML(own);
  const key = `${html}${item.vinylColor}`; // another photo reads the same
  if (section.shown === key) return;
  section.shown = key;
  if (section.mixing) { // drawing the color picker anew would close it
    section.querySelector('.vinyl-pick .value').innerHTML = item.format === 'vinyl' ? vinylNow(item) : cartNow(item);
    if (item.format === 'vinyl') section.querySelector('.vinyl-parts').innerHTML = vinylParts(openVinyl(item));
    section.querySelector('.swatches [aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    section.querySelector('.any-color').classList.add('on');
    section.querySelector('.any-color').style.setProperty('--c', section.querySelector('[data-vinyl-any]').value);
  } else {
    const open = !!section.querySelector('details')?.open, tool = section.querySelector('.vinyl-photo');
    const had = section.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null;
    section.innerHTML = html;
    if (open) section.querySelector('details')?.setAttribute('open', '');
    if (tool) section.querySelector('[data-vinyl-photo]')?.replaceWith(tool);
    observeArtwork(section);
    if (had) ([...section.querySelectorAll('button')].find((b) => b.dataset[had[0]] === had[1]) ?? section.querySelector('summary'))?.focus({ preventScroll: true });
  }
  if ((item.format === 'vinyl' || shellOf(item)) && lift.id === item.id && !lift.changing) lift.kit?.paint();
}

/** Does what a click on one of the choices says. Returns false for a click on something else. */
function changeVinyl(item, data) {
  item = seen(item);
  if (item.format === 'gameHardware') {
    if (!data.vinylColor && !data.hardware) return false;
    setColor(item, packHardwareColor(item, data.vinylColor ?? (data.hardware === 'photo' ? AS_PHOTO : '')));
    if (data.hardware) refreshDetailCover(item.id);
    return true;
  }
  if (shellOf(item)) {
    const { color, clear } = cartColor(item, shellOf(item));
    if (!data.vinylColor && !('vinylClear' in data)) return false;
    setColor(item, packCartColor(data.vinylColor ? { color: data.vinylColor, clear } : { color, clear: !clear }));
    return true;
  }
  if (data.vinylCount) { setColor(item, withRecordCount(item, recordCount(item) + Number(data.vinylCount))); return true; }
  let now = openVinyl(item);
  if (now.look === 'Photo') now = openVinyl({ ...item, vinylColor: '' }); // back to what Discogs says, to go on from there
  const colors = [...now.colors], at = Math.min(vinylPart, vinylColors(now).length - 1);
  let change;
  if (data.vinylLook) change = { look: data.vinylLook };
  else if (data.vinylAmount) change = { amount: data.vinylAmount };
  else if ('vinylClear' in data) change = { clear: !now.clear };
  else if (data.vinylColor) { colors[at] = data.vinylColor; change = { colors }; }
  else if ('vinylRemove' in data) { colors.splice(at, 1); vinylPart = Math.max(0, at - 1); change = { colors }; }
  else if ('vinylAdd' in data) { vinylPart = colors.push(['White', 'Black', 'Red', 'Blue', 'Yellow'].find((c) => !colors.includes(c))) - 1; change = { colors }; }
  else return false;
  setColor(item, withRecordColor(item, vinylDisc, changeVinylColor(now, change)));
  return true;
}

/** Lets you draw the record from a photo. The one beside the cover shows how it will look. */
function openVinylPhoto(id, place) {
  const before = place.cloneNode(true), disc = vinylDisc;
  const done = () => { tool.replaceWith(before); lift.kit?.paint(); before.querySelector('button').focus({ preventScroll: true }); };
  const tool = photoTool(store.get(id), {
    onTry: (photo) => { if (lift.id === id) lift.kit?.paint(photo && { look: 'Photo', photo, colors: ['Black'] }, disc); },
    onUse: (photo) => {
      tool.replaceWith(before);
      const item = seen(store.get(id));
      setColor(item, withRecordColor(item, disc, changeVinylColor(vinylColor(item), { look: 'Photo', photo })));
      const summary = document.querySelector('.vinyl-pick summary');
      summary.focus({ preventScroll: true });
      summary.style.scrollMarginTop = `${stage().getBoundingClientRect().bottom - $('sheet-body').getBoundingClientRect().top + 12}px`; // the record stays above it
      summary.scrollIntoView({ block: 'start' });
    },
    onClose: done,
  });
  place.replaceWith(tool);
}

const pressingLookups = new Set(); // ids asked about since Crate was opened
/** Asks Discogs once what a record is pressed on, and keeps the answer with the item. */
async function lookUpPressing(id) {
  const { format, discogsID, pressing } = store.get(id) ?? {};
  if (format !== 'vinyl' || !discogsID || isCounted(pressing) || pressingLookups.has(id) || !await discogs.connected()) return;
  pressingLookups.add(id);
  try {
    const found = await discogs.pressing(discogsID);
    await settled();
    if (store.get(id)?.discogsID === discogsID && found !== store.get(id).pressing) await store.update(id, { pressing: found });
  } catch { pressingLookups.delete(id); } // next time it's opened
}

/** Asks about the other records too, one now and then while nothing else is going on, so they have their color before they're opened. */
async function lookUpPressings() {
  const pause = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });
  for (;;) {
    await pause(4); // Discogs allows 60 questions a minute, for everything in Crate together
    if (document.hidden || !$('layer').hidden) continue;
    const next = store.items.find((i) => i.format === 'vinyl' && i.discogsID && !isCounted(i.pressing) && !pressingLookups.has(i.id));
    if (!next || !await discogs.connected()) { await pause(60); continue; }
    await lookUpPressing(next.id);
    pressingLookups.add(next.id); // not again until Crate is opened anew
    if (!store.get(next.id)?.pressing) await pause(30); // Discogs is busy or doesn't know it
  }
}

/** Artists and directors are typed; a console is picked, because its exact name decides the cartridge and the section it's in. */
function creatorHTML(item) {
  const f = FORMATS[item.format];
  const label = `<span>${creatorLabel(item.format)}</span>`;
  if (!f.game) return `${label}<input data-field="artist" list="dl-artist" value="${esc(item.artist)}" placeholder="${f.video ? 'Director / Studio' : creatorLabel(item.format)}">`;
  const option = (name) => `<option value="${esc(name)}" ${name === item.artist ? 'selected' : ''}>${esc(name)}</option>`;
  const groups = consoleChoices(store.suggestions('artist', (i) => kindOf(i.format) === 'game'), item.artist);
  return `${label}<select data-field="artist"><option value="">No Console</option>
    ${groups.map(([name, consoles]) => `<optgroup label="${name}">${consoles.map(option).join('')}</optgroup>`).join('')}
    <hr><option data-type-console>Type Another…</option></select>`;
}

/** Leaves the field alone while it's in use. */
function refreshCreator(detail, item) {
  const field = detail.querySelector('[data-creator]');
  if (!field.contains(document.activeElement)) field.innerHTML = creatorHTML(item);
}

/** For a console that isn't in the list. Once you're done typing, it is. */
function typeConsole(select, id) {
  const field = select.closest('[data-creator]');
  select.outerHTML = '<input data-field="artist" placeholder="Console" autocomplete="off" enterkeyhint="done">';
  const input = field.querySelector('input');
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) input.blur(); });
  input.addEventListener('blur', () => {
    if (document.activeElement === input) return; // only switched to another window
    const item = store.get(id);
    if (!item) return;
    if (item.artist !== item.artist.trim()) store.update(id, { artist: item.artist.trim() });
    field.innerHTML = creatorHTML(store.get(id));
  });
  input.focus();
}

/** The title under the cover, with a drawing of what it's on and who made it when. */
function nameHTML(item) {
  const title = displayTitle(item), game = FORMATS[item.format].game;
  const line = [item.artist.trim(), game ? item.label.trim() : '', item.year].filter((part) => part && part !== title);
  return `${markOf(item)}<div><h2${title.length > 30 ? ' class="long"' : ''}>${esc(title)}</h2>${line.length ? `<p>${line.map(esc).join(' · ')}</p>` : ''}</div>`;
}

/** Keeps the open item's title up to date, also while you type it. */
function refreshName() {
  const name = document.querySelector('[data-detail] [data-name]');
  const item = name && store.get(name.closest('[data-detail]').dataset.detail);
  if (!item) return;
  const html = nameHTML(item);
  if (name.shown === html) return;
  name.innerHTML = name.shown = html;
  $('sheet-body').querySelector('.bar-title').textContent = displayTitle(item);
  $('sheet').setAttribute('aria-label', displayTitle(item));
}

/** Once the title has scrolled out of sight, the bar shows it. */
let nameWatcher = null;
function watchName(root) {
  nameWatcher?.disconnect();
  const bar = root.querySelector('.bar-title');
  nameWatcher = new IntersectionObserver((seen) => {
    const { isIntersecting, boundingClientRect, rootBounds } = seen.at(-1);
    bar.classList.toggle('on', !isIntersecting && !!rootBounds && boundingClientRect.top < rootBounds.top);
  }, { root, rootMargin: `-${root.querySelector('.sheet-head').offsetHeight}px 0px 0px` });
  nameWatcher.observe(root.querySelector('[data-name]'));
}

function detailHTML(item) {
  return `<div class="detail" data-detail="${item.id}">
    <div class="stage" data-cover>${stageHTML(item)}</div>
    <div class="copy-looks" data-looks>${looksHTML(item)}</div>
    <div class="open-name" data-name>${nameHTML(item)}</div>
    <div class="quick">
      ${item.isWishlist ? `<button class="btn primary own" data-action="own">${ownHTML(item)}</button>` : ''}
      <button class="btn toggle fav" data-toggle="isFavorite" aria-pressed="${item.isFavorite}">${icon(item.isFavorite ? 'heartFill' : 'heart')}Favorite</button>
      ${item.isWishlist ? '' : `<button class="btn toggle wish" data-toggle="isWishlist" aria-pressed="false">${icon('sparkle')}Wishlist</button>`}
      <span class="spacer"></span>
      <button class="btn" data-action="find-cover" title="Find cover art online" aria-label="Find cover art online">${icon('search')}</button>
      <button class="btn" data-action="artwork" title="Choose your own image" aria-label="Choose your own image">${icon('photo')}</button>
    </div>

    <section data-extras aria-label="Inserts and extras">${extrasHTML(item)}</section>

    <div class="detail-columns"><div>
    <div class="group-title">Details</div>
    <div class="group">
      <label class="field"><span>Title</span><input data-field="title" value="${esc(item.title)}" placeholder="Title"></label>
      <label class="field" data-creator>${creatorHTML(item)}</label>
      <label class="field"><span>Format</span><select data-field="format">${options(FORMATS, item.format)}</select></label>
      <label class="field"><span>Year</span><input data-field="year" inputmode="numeric" maxlength="4" value="${item.year ?? ''}" placeholder="—"></label>
    </div>

    <section data-vinyl aria-label="Color">${vinylHTML(item)}</section>

    <section data-tracks aria-label="Tracks">${tracksHTML(item)}</section>

    <section data-play aria-label="Playing">${playHTML(item)}</section>

    </div><div>
    <div class="group-title">Release</div>
    <div class="group">
      <label class="field"><span>Label</span><input data-field="label" list="dl-label" value="${esc(item.label)}" placeholder="—"></label>
      <label class="field" data-physical ${isDigital(item.format) ? 'hidden' : ''}><span>Catalog #</span><input data-field="catalogNumber" value="${esc(item.catalogNumber)}" placeholder="—"></label>
      <label class="field" data-physical ${isDigital(item.format) ? 'hidden' : ''}><span>Barcode</span><input data-field="barcode" inputmode="numeric" value="${esc(item.barcode)}" placeholder="—"></label>
      <label class="field"><span>Genre</span><input data-field="genre" list="dl-genre" value="${esc(item.genre)}" placeholder="—"></label>
      ${item.discogsID ? `<div class="field"><span>Discogs</span><span class="value"><a class="link-btn" href="https://www.discogs.com/release/${item.discogsID}" target="_blank" rel="noopener">View Release</a></span></div>` : ''}
    </div>

    <section data-copies="${copiesKey(item)}">${copiesHTML(item)}</section>

    <div class="danger-zone">
      <button class="btn" data-action="duplicate">Duplicate</button>
      <span class="spacer" style="flex:1"></span>
      <button class="btn danger" data-action="delete-one">${icon('trash')}Delete</button>
    </div>
    </div></div>
    ${datalist('dl-artist', 'artist')}${datalist('dl-label', 'label')}${datalist('dl-genre', 'genre', genresFor(item.format))}${datalist('dl-location', 'location')}
  </div>`;
}

const ownHTML = (item) => (item.isWishlist ? `${icon('stack')}Move to Collection` : `${icon('check')}In Your Collection`);

/** After moving, the button stays put as a confirmation, so nothing shifts under your finger. Undo brings it back. */
function refreshOwn() {
  const button = document.querySelector('[data-detail] [data-action="own"]');
  const item = button && store.get(button.closest('[data-detail]').dataset.detail);
  if (!item) return;
  const done = String(!item.isWishlist);
  if ((button.getAttribute('aria-disabled') ?? 'false') === done) return;
  button.setAttribute('aria-disabled', done);
  button.innerHTML = ownHTML(item);
  button.closest('[data-detail]').querySelector('[data-added]').textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.dateAdded));
}

// Looked up the first time an album is opened, then kept with the item.
const trackLookups = new Map(); // id -> 'busy' | 'none' | 'failed'

function tracksHTML(item) {
  if (!hasTracks(item)) return '';
  const found = trackList(item);
  const looking = trackLookups.get(item.id);
  const again = (text) => `<button class="btn link-btn" data-action="find-tracks" ${looking === 'busy' ? 'disabled' : ''}>${looking === 'busy' ? 'Looking Up…' : text}</button>`;
  if (!found) {
    if (looking === 'busy') {
      return `<div class="group-title">Tracks</div><div class="group tracks-loading"><span class="visually-hidden" role="status">Looking up the track list…</span>${'<div aria-hidden="true"><i></i><i></i></div>'.repeat(8)}</div>`;
    }
    const why = looking === 'failed' ? 'Couldn’t look up the track list.' : item.title ? 'No track list found.' : 'Add a title to look up the track list.';
    return `<div class="group-title">Tracks</div><div class="group"><div class="field tracks-none"><p>${why}</p>${item.title ? again('Try Again') : ''}</div></div>`;
  }
  const total = totalTime(found.list);
  const songs = found.list.filter((t) => t.n).length;
  const source = found.url ? `<a class="link-btn" href="${esc(found.url)}" target="_blank" rel="noopener">${esc(found.from)}</a>` : esc(found.from);
  return `<div class="group-title tracks-title"><span>Tracks</span><span class="tracks-total">${[plural(songs, 'track'), total].filter(Boolean).join(' · ')}</span></div>
    <ol class="group tracks">${found.list.map((t) => (t.n || t.time
      ? `<li><span class="n">${esc(t.n)}</span><span class="name">${esc(t.title)}${t.artist ? `<small>${esc(t.artist)}</small>` : ''}</span><span class="time">${esc(t.time)}</span></li>`
      : `<li class="heading">${esc(t.title)}</li>`)).join('')}</ol>
    <div class="tracks-foot"><p>${found.from === 'Discogs' ? `Data provided by ${source}.` : `From ${source}${found.exact ? '' : ', so it may differ from your copy'}.`}${found.times ? ` Times from ${esc(found.times)}.` : ''}</p>${again('Look Up Again')}</div>`;
}

function refreshTracks(id) {
  const section = document.querySelector(`[data-detail="${CSS.escape(id)}"] [data-tracks]`);
  const item = store.get(id);
  if (!section || !item) return;
  const html = tracksHTML(item);
  if (section.shown === html) return;
  const hadFocus = section.contains(document.activeElement);
  section.innerHTML = section.shown = html;
  if (hadFocus) section.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

async function lookUpTracks(id) {
  const item = store.get(id);
  if (!item?.title || !hasTracks(item) || trackLookups.get(id) === 'busy') return;
  const before = item.tracks;
  trackLookups.set(id, 'busy');
  refreshTracks(id);
  let outcome = 'none';
  try {
    const found = await findTracks({ ...item });
    await settled();
    // Another device may have been quicker.
    if (found && store.get(id)?.tracks === before) await store.update(id, { tracks: JSON.stringify(found) });
    if (!found && before) toast('No track list found, so this one was kept');
  } catch {
    await settled();
    outcome = 'failed';
    if (before) toast('Couldn’t look up the track list');
  }
  trackLookups.set(id, outcome);
  refreshTracks(id);
}

const showPhysical = (detail, item) => { for (const el of detail.querySelectorAll('[data-physical]')) el.hidden = isDigital(item.format); };

function bindDetail(root, id) {
  const detail = root.querySelector('[data-detail]');
  watchName(root);
  if (!trackList(store.get(id)) && trackLookups.get(id) !== 'none') lookUpTracks(id);
  lookUpPressing(id);
  lookUpPhotos(id);
  lookUpBox(id);
  refreshExtras(); // your own pictures need no looking up
  detail.addEventListener('toggle', (e) => { if (e.target.matches('.vinyl-pick')) stage()?.classList.toggle('stay', e.target.open); }, true); // the record stays in sight while you color it

  vinylPart = 0;
  vinylDisc = null;
  let mixing = null;
  detail.addEventListener('input', (e) => {
    if ('vinylAny' in e.target.dataset) {
      const color = e.target.value, section = e.target.closest('[data-vinyl]');
      section.mixing = true;
      clearTimeout(mixing);
      mixing = setTimeout(() => changeVinyl(store.get(id), { vinylColor: color }), 80);
      return;
    }
    if ('hours' in e.target.dataset) {
      const playMinutes = hoursToMinutes(e.target.value);
      if (playMinutes != null) store.update(id, { playMinutes });
      return;
    }
    if (e.target.dataset.money) {
      const cents = parseMoney(e.target.value), field = e.target.dataset.money;
      if (cents !== undefined) store.updateCopy(id, e.target.closest('[data-copy]').dataset.copy, { [field]: cents, ...(field === 'value' && { valued: '' }) });
      return;
    }
    const field = e.target.dataset.field;
    if (!field) return;
    if (e.target.selectedOptions?.[0]?.hasAttribute('data-type-console')) { typeConsole(e.target, id); return; }
    let value = e.target.value;
    if (field === 'year') {
      value = value.replace(/\D/g, '').slice(0, 4);
      e.target.value = value;
      value = parseInt(value, 10) || null;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) store.updateCopy(id, copy.dataset.copy, { [field]: value }); else store.update(id, { [field]: value });
    if (field === 'title' || field === 'artist') lookUpBox(id);
    if (field === 'format') { // label "Artist" vs "Director" and the placeholder art change
      const item = store.get(id);
      refreshCreator(detail, item);
      if (!item.hasArtwork) refreshKit(true); // the placeholder has the format's shape
      lookUpPressing(id);
      lookUpPhotos(id);
      lookUpBox(id);
      refreshExtras();
      refreshTracks(id);
      refreshPlay(id, true);
      showPhysical(detail, item);
    }
    if (field === 'originality') refreshMods(detail);
    if (field === 'dlc') refreshPlay(id);
  });
  detail.addEventListener('change', (e) => { // back to the last time that made sense, written the usual way
    if ('hours' in e.target.dataset) e.target.value = hoursValue(store.get(id));
    if (e.target.dataset.money) e.target.value = money(copiesOf(store.get(id)).find((c) => c.id === e.target.closest('[data-copy]').dataset.copy)?.[e.target.dataset.money]);
  });

  detail.addEventListener('click', async (e) => {
    const t = e.target.closest('button, [data-cover]');
    if (!t) return;
    const item = store.get(id);
    const vinyl = t.closest('[data-vinyl]');
    if (vinyl) vinyl.mixing = false;
    if (t.dataset.toggle) {
      const key = t.dataset.toggle;
      const on = !item[key];
      store.update(id, { [key]: on });
      t.setAttribute('aria-pressed', on);
      if (key === 'isFavorite') t.innerHTML = `${icon(on ? 'heartFill' : 'heart')}Favorite`;
      haptic();
    } else if (t.dataset.star) {
      const n = Number(t.dataset.star);
      const rating = item.rating === n ? 0 : n; // tapping the current rating clears it
      store.update(id, { rating });
      for (const b of detail.querySelectorAll('[data-star]')) {
        const on = Number(b.dataset.star) <= rating;
        b.classList.toggle('on', on);
        b.innerHTML = icon(on ? 'starFill' : 'star');
        b.setAttribute('aria-checked', Number(b.dataset.star) === rating);
      }
    } else if (t.dataset.vinylPart) {
      vinylPart = Number(t.dataset.vinylPart);
      refreshVinyl();
    } else if (t.dataset.vinylDisc) {
      vinylDisc = t.dataset.vinylDisc === 'All' ? null : Number(t.dataset.vinylDisc);
      vinylPart = 0;
      refreshVinyl();
    } else if (changeVinyl(item, t.dataset)) {
      haptic();
    } else if ('vinylPhotos' in t.dataset) {
      openVinylPhoto(id, t.closest('.pick'));
    } else if ('vinylReset' in t.dataset) {
      const one = seen(item);
      setColor(one, item.format === 'vinyl' ? withRecordColor(one, vinylDisc, '') : item.format === 'gameHardware' ? packHardwareColor(one) : '');
    } else if (t.dataset.showCopy != null) {
      showCopy(t.dataset.showCopy);
      haptic();
    } else if (t.dataset.colorCopy != null) {
      showCopy(t.dataset.colorCopy);
      const pick = detail.querySelector('.vinyl-pick'), section = detail.querySelector('[data-vinyl]');
      if (pick) pick.open = true;
      stage().classList.toggle('stay', !!pick); // now, so that it's measured where it will be
      section.style.scrollMarginTop = `${stage().offsetHeight + $('sheet-body').querySelector('.sheet-head').offsetHeight}px`;
      section.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      section.querySelector('summary, button')?.focus({ preventScroll: true });
    } else if (['swap', 'slide'].includes(t.dataset.action) && hasLooks(item) && !turned() && !lift.opened) {
      if (sheet.spring.value < 900) return; // the second click of a double click that opened it
      const all = copiesOf(item);
      showCopy(all[(placeOnShow(item, all) + 1) % all.length].id);
      haptic();
    } else if (t.dataset.action === 'swap') {
      swapGame();
      haptic();
    } else if (t.dataset.action === 'slide' && turned()) {
      turnOver(1);
    } else if (t.dataset.action === 'slide') {
      if (lift.opened) openFold(false); else slideOut(!lift.wanted);
      t.setAttribute('aria-pressed', lift.wanted);
    } else if (t.dataset.action === 'fold') {
      openFold(!lift.opened);
      haptic();
    } else if (['add-inside', 'add-back', 'add-extras'].includes(t.dataset.action)) {
      pickExtras(id, { 'add-inside': 'both', 'add-back': 'back' }[t.dataset.action]);
    } else if (t.dataset.picture) {
      showPictures(id, Number(t.dataset.picture));
    } else if (t.dataset.action === 'gatefold') {
      const on = !isGatefold(item);
      if (!on && lift.opened) openFold(false);
      store.update(id, withGatefold(item, on)).then(() => {
        const now = store.get(id);
        if (on && now && photosOf(now).length && !readExtras(now).list.some((e) => KINDS[e.kind]?.inside)) findInside(id);
      });
      haptic();
    } else if (t.dataset.action === 'own') {
      moveItems(new Set([id]), false, id);
    } else if (t.dataset.action === 'more-copies') {
      store.addCopy(id, { open: true });
      haptic();
    } else if (t.dataset.action === 'fewer' || t.dataset.action === 'remove-copy') {
      const copies = copiesOf(item);
      const n = t.dataset.action === 'fewer' ? copies.length - 1 : copies.findIndex((c) => c.id === t.dataset.idOfCopy);
      if (await store.removeCopy(id, copies[n]?.id)) toast(`Removed copy ${n + 1}`, 'Undo', undo);
    } else if (t.dataset.action === 'suggest-value') {
      suggestValue(id, t.closest('[data-copy]').dataset.copy, t);
    } else if (t.dataset.action === 'find-tracks') {
      lookUpTracks(id);
    } else if (t.dataset.action === 'find-cover') {
      openCoverPicker(new Set([id]), null, { returnTo: id });
    } else if (t.dataset.action === 'artwork' || t.hasAttribute('data-cover')) {
      pickImage(id);
    } else if (t.dataset.action === 'duplicate') {
      const copy = await store.duplicate(id);
      closeSheet();
      select(copy);
      toast('Duplicated');
    } else if (t.dataset.action === 'delete-one') {
      closeSheet({ flyBack: false });
      deleteItems(new Set([id]));
    }
  });

  // Drag-and-drop cover art onto the cover.
  const cover = detail.querySelector('[data-cover]');
  cover.addEventListener('dragover', (e) => { e.preventDefault(); cover.classList.add('drop'); });
  cover.addEventListener('dragleave', () => cover.classList.remove('drop'));
  cover.addEventListener('drop', async (e) => {
    e.preventDefault();
    cover.classList.remove('drop');
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    if (file) await setArtworkFromFile(id, file);
  });
}

let imageTarget = null;
function pickImage(id) {
  imageTarget = id;
  $('file-image').value = '';
  $('file-image').click();
}
$('file-image').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (file && imageTarget) await setArtworkFromFile(imageTarget, file);
});

async function setArtworkFromFile(id, file) {
  try {
    const blob = await downscaleImage(file);
    await store.setArtwork(id, blob);
    refreshDetailCover(id);
    refreshItem(id);
    if (drawingOf(store.get(id))) toast('Photo saved. The drawing stays on the shelf.');
  } catch {
    toast('That image couldn’t be read.');
  }
}

function refreshDetailCover(id) {
  for (const d of document.querySelectorAll(`[data-detail="${CSS.escape(id)}"]`)) {
    for (const el of d.querySelectorAll('.stage > :not(.kit)')) el.remove();
    d.querySelector('.stage').insertAdjacentHTML('beforeend', stageHTML(store.get(id)));
    if (lift.id === id) refreshKit(true);
  }
  refreshVinyl();
}

// ============ Inserts & extras ============

const photoLookups = new Map(); // Discogs id -> 'busy' | 'failed' | 'off' without a token | what discogs.pictures says, for as long as Crate is open
const photosOf = (item) => photoLookups.get(item.discogsID)?.photos ?? [];
const pictureURLs = new Map(); // id or path -> promise of an address

/** The address of a picture at full size, asked for once. */
function pictureURL(p) {
  const key = p.id ?? p.path;
  if (!pictureURLs.has(key)) {
    pictureURLs.set(key, (async () => {
      const blob = p.id ? await store.getPicture(p.id) : await (await sync.request(p.path)).blob();
      if (!blob) throw new Error('not here yet');
      return URL.createObjectURL(blob);
    })().catch((e) => { pictureURLs.delete(key); throw e; }));
    for (const [old, url] of pictureURLs) { // the ones looked at last are kept
      if (pictureURLs.size <= 60) break;
      pictureURLs.delete(old);
      url.then(URL.revokeObjectURL, () => {});
    }
  }
  return pictureURLs.get(key);
}

function extrasHTML(item) {
  if (!hasExtras(item)) return '';
  const pictures = picturesOf(item, photosOf(item));
  // Everything below stays where it is while Discogs is asked: the strip is there from the start, and stays if nothing is found.
  const looking = item.discogsID && sync.connected && [undefined, 'busy'].includes(photoLookups.get(item.discogsID));
  const box = boxLookups.get(item.id); // likewise for the back of a game's box
  const wait = looking || box?.busy ? (looking ? waitingFor(item) : [1]).map((ar) => `<i class="extra-wait" style="--ar:${ar}" aria-hidden="true"></i>`).join('') : '';
  const add = (inside) => `<button class="${inside}" data-action="add-extras">${icon('plus')}Add Photos</button>`;
  const tiles = pictures.map((p, n) => `<button class="extra" data-picture="${n}" style="--ar:${Math.max(0.6, Math.min(2.1, p.w / p.h || 1)).toFixed(3)}" aria-label="${esc(kindName(p.kind) || `Picture ${n + 1}`)}">
    <span><img alt="" loading="lazy" referrerpolicy="no-referrer" ${p.id ? `data-own="${p.id}"` : p.from ? `data-path="${p.path}"` : `src="${esc(p.thumb)}"`}></span>${p.kind ? `<small>${kindName(p.kind)}</small>` : ''}</button>`).join('');
  const folds = canFold(item) && item.hasArtwork ? `<button class="btn toggle" data-action="gatefold" aria-pressed="${isGatefold(item)}">${icon('gatefold')}Gatefold</button>${readExtras(item).maybe && !isGatefold(item) ? '<small>Other pressings are. Is yours?</small>' : ''}` : '';
  const strip = pictures.length || item.discogsID || box ? `<div class="extras">${tiles}${wait}${add('extra-add')}</div>` : '';
  return `<div class="group-title">Inserts & Extras</div>${strip}
    <div class="extras-foot">${strip ? '' : `<button class="btn" data-action="add-extras">${icon('plus')}Add Photos</button>`}${folds}
      ${item.discogsID ? `<a class="link-btn" href="https://www.discogs.com/release/${item.discogsID}" target="_blank" rel="noopener">Data provided by Discogs.</a>` : ''}
      ${box || readExtras(item).list.some((e) => e.by === 'LaunchBox') ? '<a class="link-btn" href="https://gamesdb.launchbox-app.com" target="_blank" rel="noopener">Box backs from LaunchBox.</a>' : ''}</div>`;
}

const pictureKey = (img) => img.dataset.own ?? img.dataset.path ?? img.getAttribute('src');

/** Redraws the open item's pictures and its gatefold when they changed. */
function refreshExtras() {
  const section = document.querySelector('[data-detail] [data-extras]');
  const item = section && store.get(section.closest('[data-detail]').dataset.detail);
  if (!item) return;
  const html = extrasHTML(item);
  if (section.shown !== html) {
    const left = section.querySelector('.extras')?.scrollLeft, had = section.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null;
    const loaded = new Map([...section.querySelectorAll('.extra img')].map((img) => [pictureKey(img), img]));
    section.innerHTML = section.shown = html;
    for (const img of section.querySelectorAll('.extra img')) if (loaded.has(pictureKey(img))) img.replaceWith(loaded.get(pictureKey(img))); // so they don't flash
    if (left) section.querySelector('.extras')?.scrollTo(left, 0);
    if (had) [...section.querySelectorAll('button')].find((b) => b.dataset[had[0]] === had[1])?.focus({ preventScroll: true });
  }
  for (const img of section.querySelectorAll('img:not([src])')) pictureURL({ id: img.dataset.own, path: img.dataset.path }).then((url) => { img.src = url; }, () => {});
  refreshFold();
  refreshBack();
}

/** Asks Discogs which photos it has of this pressing, and works out what they show if that wasn't done yet. */
async function lookUpPhotos(id) {
  const { discogsID } = store.get(id) ?? {};
  if (!discogsID || !hasExtras(store.get(id))) return;
  if (!photoLookups.get(discogsID)?.photos && photoLookups.get(discogsID) !== 'busy') {
    if (!await discogs.connected()) { photoLookups.set(discogsID, 'off'); refreshExtras(); return; }
    photoLookups.set(discogsID, 'busy');
    refreshExtras();
    const found = await discogs.pictures(discogsID).catch(() => 'failed');
    await settled();
    photoLookups.set(discogsID, found);
  }
  refreshExtras();
  const item = store.get(id), known = photoLookups.get(discogsID);
  if (!item || !known.photos) return;
  // Kept with the item, so that it opens right away the next time.
  if (known.gatefold && canFold(item) && !isGatefold(item) && readExtras(item).gatefold == null) await store.update(id, withGatefold(item, true));
  if ((readExtras(item).looked ?? 0) < RULES) await findInside(id);
}

const boxLookups = new Map(); // id -> the title and console that were looked up, and whether that's still going on
/** Looks for a scan of the back of a game's box, and keeps it with the item like a picture of your own. */
async function lookUpBox(id) {
  const asked = () => { const i = store.get(id); return i && sync.connected && wantsBoxBack(i) ? JSON.stringify([i.title, i.artist]) : null; };
  const key = asked();
  if (!key || boxLookups.get(id)?.key === key) return;
  const mine = { key, busy: true };
  boxLookups.set(id, mine);
  refreshExtras();
  const current = () => boxLookups.get(id) === mine && asked() === key;
  try {
    let found;
    // The first time ever, the server needs a minute to get the list of games.
    while ((found = await findBack(store.get(id))) === 'later') {
      await new Promise((r) => setTimeout(r, 5000));
      if (!current() || lift.id !== id || !sheet.open) throw new Error('not open anymore');
    }
    if (!found) return;
    const blob = await downscaleImage(found.blob, 1200), bitmap = await createImageBitmap(blob), picture = { id: newID(), w: bitmap.width, h: bitmap.height };
    bitmap.close();
    await settled();
    if (!current()) return;
    await store.putPicture(picture.id, blob);
    if (current()) await store.update(id, withBoxBack(store.get(id), picture));
  } catch { // offline or busy: the next time it's opened
    if (boxLookups.get(id) === mine) boxLookups.delete(id);
  } finally {
    mine.busy = false;
    if (lift.id === id) refreshExtras();
  }
}

/** A photo as the few pixels that inside.js compares. */
async function smallPixels(blob, wide = false) {
  const bitmap = await createImageBitmap(blob), width = wide ? SIZE * 2 : SIZE;
  const context = Object.assign(document.createElement('canvas'), { width, height: SIZE }).getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, SIZE);
  bitmap.close();
  return context.getImageData(0, 0, width, SIZE);
}

/** Loads the photos that are worth comparing, a few at a time. */
async function withPixels(photos, wanted) {
  const queue = photos.filter((p, n) => !p.main && (isSpread(p) || isSquare(p)) && wanted(p, n)), pixels = new Map();
  await Promise.all([1, 2, 3].map(async () => {
    for (let p; (p = queue.shift());) pixels.set(p, await sync.request(p.path).then((r) => r.blob()).then((b) => smallPixels(b, isSpread(p))).catch(() => null));
  }));
  return photos.map((p) => ({ ...p, pixels: pixels.get(p) }));
}

const finding = new Set(); // ids of the items whose photos are being compared
/** Works out which photos show the back and the inside, also by those of other pressings, and keeps that with the item. */
async function findInside(id) {
  const item = store.get(id);
  if (!item || finding.has(id)) return;
  finding.add(id);
  try {
    const known = photoLookups.get(item.discogsID), main = known.photos.find((p) => p.main);
    const cover = main ? await (await sync.request(main.path)).blob() : await store.getArtworkBlob(id);
    const front = cover && await smallPixels(cover), photos = await withPixels(known.photos, (_, n) => n < 14);
    const state = () => (canFold(store.get(id)) ? readExtras(store.get(id)).gatefold ?? (known.gatefold || null) : false);
    const keep = async (found, more) => {
      await settled();
      const now = store.get(id);
      if (now && now.discogsID === item.discogsID) await store.update(id, withFound(now, found, more));
    };
    if (item.format !== 'vinyl') { await keep(findSides({ photos, front, gatefold: state() }), { looked: RULES }); return; }
    // What your own pressing's photos say can be shown while the others are looked up, which takes a while.
    await keep(findSides({ photos, front, gatefold: state() }));
    const others = [];
    for (const other of await discogs.pressings(item.discogsID)) {
      if (!store.get(id)) return;
      const { gatefold, photos: theirs } = await discogs.pictures(other);
      let squares = 0;
      others.push({ id: other, gatefold, photos: await withPixels(theirs, (p, n) => (isSpread(p) ? n < 12 : n < 5 && squares++ < 3)) });
    }
    if (!store.get(id)) return;
    const near = others.filter((o) => o.gatefold).length;
    await keep(findSides({ photos, others, front, gatefold: state() }), { looked: RULES, maybe: state() == null && near > 0 && near >= others.length / 3 });
  } catch { /* offline or busy: the next time it's opened */ } finally {
    finding.delete(id);
    if (lift.id === id) refreshExtras();
  }
}

function pickExtras(id, kind) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: !kind });
  input.addEventListener('change', () => addPictures(id, [...input.files], kind));
  input.click();
}

/** Keeps your own pictures with an item. `kind` is what they show, when that's known. */
async function addPictures(id, files, kind = '') {
  const added = [];
  let failed = 0;
  for (const file of files) {
    try {
      const blob = await downscaleImage(file, 1800), bitmap = await createImageBitmap(blob), picture = { id: newID(), w: bitmap.width, h: bitmap.height, kind: '' };
      bitmap.close();
      await store.putPicture(picture.id, blob);
      added.push(picture);
    } catch { failed++; }
  }
  if (failed) toast(failed === 1 ? 'That image couldn’t be read.' : `${failed} images couldn’t be read.`);
  const item = store.get(id);
  if (!added.length || !item) return;
  const games = kindOf(item.format) === 'game';
  let next = { ...item, ...withPictures(item, added) };
  for (const p of added) {
    const opens = !kind && (isSpread(p) && isGatefold(next) && !readExtras(next).list.some((e) => KINDS[e.kind]?.inside));
    next = { ...next, ...withKind(next, p, kind || (opens ? 'both' : games ? 'manual' : 'insert')) };
  }
  await store.update(id, { extras: next.extras });
}

function showPictures(id, at) {
  const list = picturesOf(store.get(id), photosOf(store.get(id)));
  const kindOfNow = (p) => picturesOf(store.get(id) ?? { extras: '' }, [p]).find((e) => (p.id ? e.id === p.id : e.key === p.key))?.kind ?? '';
  openViewer({
    at,
    pictures: list.map((p) => ({ src: () => pictureURL(p), alt: '', of: p })),
    foot: (n) => {
      const p = list[n], item = store.get(id), kind = kindOfNow(p);
      return `<label><span>Shows</span><select data-kind><option value="">Not Labeled</option>${kindsFor(item).map((k) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${KINDS[k].name}</option>`).join('')}</select></label>
        ${p.id ? `<button class="btn" data-remove aria-label="Remove this picture">${icon('trash')}</button>` : `<a class="btn" href="https://www.discogs.com/release/${p.from ?? item.discogsID}" target="_blank" rel="noopener">${p.from ? 'Another Pressing' : 'Discogs'}</a>`}`;
    },
    onFoot: (e, n) => {
      const item = store.get(id), p = list[n];
      if (!item) return 'gone';
      if (e.type === 'change' && e.target.matches('[data-kind]')) { store.update(id, withKind(item, p, e.target.value)); return null; }
      if (e.type !== 'click' || !e.target.closest('[data-remove]')) return null;
      const before = item.extras, after = withoutPicture(item, p);
      store.update(id, after);
      toast('Removed picture', 'Undo', () => { if (store.get(id)?.extras === after.extras) store.update(id, { extras: before }); });
      list.splice(n, 1);
      return 'gone';
    },
  });
}

// ============ Find cover art (open sources) ============

function openCoverPicker(ids, origin, { returnTo } = {}) {
  const order = (i) => [FORMATS[i.format]?.name ?? '', sortKey(i.artist), sortKey(i.title)].join('\u0000');
  const queue = store.items.filter((i) => ids.has(i.id)).sort((a, b) => order(a).localeCompare(order(b))).map((i) => i.id);
  if (!queue.length) return;
  let index = 0, applied = 0, candidates = [], selected = null, loading = false, busy = false, token = 0, query = '';
  let busySites = [], filling = null, fillable = 0, gone = new Set(), pickedByHand = () => {};
  const prefetched = new Map();
  const lookup = (item) => {
    let entry = prefetched.get(item.id);
    if (!entry) {
      entry = { latest: null, onUpdate: null };
      entry.done = findCovers(item, undefined, (r) => { entry.latest = r; entry.onUpdate?.(r); });
      prefetched.set(item.id, entry);
    }
    return entry;
  };
  let root;

  const current = () => {
    while (index < queue.length && !store.get(queue[index])) index++; // deleted meanwhile
    return store.get(queue[index]);
  };

  function tilesHTML() {
    if (loading) return `<span class="visually-hidden" role="status">Searching for covers…</span>${'<div class="cp-skeleton" aria-hidden="true"><span></span><i></i><i></i></div>'.repeat(4)}`;
    if (!candidates.length && busySites.length) return `<div class="cp-status"><strong>${esc(busySites.join(' and '))} didn’t answer</strong>There may still be a cover for this one.<button class="btn" data-cp="retry">Try Again</button></div>`;
    if (!candidates.length) return '<div class="cp-status"><strong>No covers found</strong>Try a shorter search, or a different spelling.</div>';
    return candidates.map((c, n) => `<button class="cp-tile" role="option" data-n="${n}" aria-selected="${c.id === selected}">
      <span class="cp-img"><img src="${esc(c.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>
      <span class="cp-src">${esc(c.source)}</span><span class="cp-detail">${esc(c.detail)}</span></button>`).join('');
  }

  function render() {
    if (filling) {
      const count = root.querySelector('.cp-progress'); // updated in place, so Stop keeps its focus
      if (count) {
        count.textContent = `${filling.done} of ${filling.total}`;
        root.querySelector('progress').value = filling.done;
        return;
      }
      root.innerHTML = `<div class="cp-done"><h3 class="cp-progress">${filling.done} of ${filling.total}</h3>
        <progress max="${filling.total}" value="${filling.done}" aria-label="Covers looked up"></progress>
        <p class="sync-text">Adding covers of your own pressings from Discogs…</p><button class="btn large" data-cp="stop">Stop</button></div>`;
      return;
    }
    const item = current();
    if (!item) {
      root.innerHTML = `<div class="cp-done">${icon('check')}<h3>${applied === 1 ? 'Added 1 cover' : `Added ${applied.toLocaleString()} covers`}</h3>
        <button class="btn primary large" data-close>Done</button></div>`;
      return;
    }
    const sub = [item.artist, FORMATS[item.format]?.name, item.year].filter(Boolean).join(' · ');
    root.innerHTML = `
      <div class="cp-head">
        <div class="cp-item">${artHTML(item, { small: true })}<div><strong>${esc(displayTitle(item))}</strong><span>${esc(sub)}</span></div>
          ${queue.length > 1 ? `<span class="cp-count">${index + 1} of ${queue.length.toLocaleString()}</span>` : ''}</div>
        <form class="cp-search"><input type="search" name="q" value="${esc(query)}" aria-label="Search for a cover" enterkeyhint="search"><button class="btn">Search</button></form>
        <p class="cp-web">Not here? Copy a picture from <a class="link-btn" href="${esc(webSearch(item))}" target="_blank" rel="noopener">Google Images</a>, then <button class="link-btn" data-cp="paste">paste it</button>.</p>
        <div class="cp-fill">${fillButton()}</div>
      </div>
      <div class="cp-grid" role="listbox" tabindex="0" aria-label="Covers">${tilesHTML()}</div>
      <div class="cp-foot">
        <span class="cp-credit">${creditHTML()}</span>
        ${queue.length > 1 ? '<button class="btn" data-cp="skip">Skip</button>' : ''}
        <button class="btn primary" data-cp="use" ${selected && !busy ? '' : 'disabled'}>${busy ? 'Saving…' : 'Use Cover'}</button>
      </div>`;
    observeArtwork(root);
  }

  const webSearch = (item) => `https://www.google.com/search?${new URLSearchParams({ udm: '2', q: query || defaultQuery(item) })}`;

  /** A picture copied from anywhere joins the choices, already picked. */
  function addPasted(blob) {
    if (!current() || filling || busy) return;
    const c = { id: `pasted-${Date.now()}`, thumb: URL.createObjectURL(blob), blob, source: 'Pasted', detail: 'Your picture' };
    candidates.unshift(c);
    selected = c.id;
    pickedByHand();
    loading = false;
    renderTiles();
    $('sheet-body').scrollTop = 0;
  }
  async function paste() {
    try {
      for (const entry of await navigator.clipboard.read()) {
        const type = entry.types.find((t) => t.startsWith('image/') && t !== 'image/svg+xml');
        if (type) { addPasted(await entry.getType(type)); return; }
      }
      toast('Copy the picture itself, not its link');
    } catch {
      toast(matchMedia('(hover: hover)').matches ? 'Press ⌘V or Ctrl+V to paste it' : 'Paste wasn’t allowed. Try again.');
    }
  }
  function onPaste(e) {
    if (!root?.isConnected) { document.removeEventListener('paste', onPaste); return; }
    const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); addPasted(file); }
  }

  function creditHTML() {
    const link = candidates.find((c) => c.link)?.link;
    return link ? `<a class="link-btn" href="${esc(link)}" target="_blank" rel="noopener">Data provided by Discogs.</a>`
      : 'Covers from Steam, MusicBrainz, Apple Music, Wikipedia, Wikimedia Commons and libretro';
  }

  function renderTiles() {
    const grid = root.querySelector('.cp-grid');
    if (!grid) return;
    grid.innerHTML = tilesHTML();
    root.querySelector('.cp-credit').innerHTML = creditHTML();
    syncUse();
  }
  function syncUse() {
    const use = root.querySelector('[data-cp="use"]');
    if (use) { use.disabled = !selected || busy; use.textContent = busy ? 'Saving…' : 'Use Cover'; }
    for (const t of root.querySelectorAll('.cp-tile')) t.setAttribute('aria-selected', candidates[t.dataset.n]?.id === selected);
  }

  async function load(custom) {
    const item = current();
    const my = ++token;
    for (const c of candidates) if (c.blob) URL.revokeObjectURL(c.thumb);
    candidates = []; selected = null; loading = true; busySites = [];
    if (custom == null) query = item ? defaultQuery(item) : '';
    fillable = item && queue.length > 1 && fillOn ? forDiscogs().length : 0;
    render();
    $('sheet-body').scrollTop = 0;
    if (!item) return;
    let chosen = false; // until you pick one yourself, the best cover so far is selected
    pickedByHand = () => { chosen = true; };
    const show = (found) => {
      if (my !== token || !found.covers.length) return;
      // New ones go at the end, so nothing moves under your finger.
      const known = new Map(found.covers.map((c) => [c.id, c]));
      const shown = candidates.filter((c) => c.blob || known.has(c.id));
      const ids = new Set(shown.map((c) => c.id));
      candidates = [...shown, ...found.covers.filter((c) => !ids.has(c.id) && !gone.has(c.id))];
      if (!chosen) selected = found.covers.find((c) => !gone.has(c.id))?.id ?? null;
      loading = false;
      renderTiles();
    };
    gone = new Set();
    const entry = custom == null ? lookup(item) : null;
    if (entry) { entry.onUpdate = show; if (entry.latest) show(entry.latest); }
    for (const id of custom == null ? queue.slice(index + 1, index + 3) : []) { // get the next ones ready while you choose
      const next = store.get(id);
      if (next && !next.hasArtwork) lookup(next);
    }
    const found = await (entry ? entry.done : findCovers(item, custom, show));
    if (found.busy.length) prefetched.delete(item.id); // ask again next time
    if (my !== token) return;
    busySites = found.busy;
    show(found);
    loading = false;
    renderTiles();
    root.querySelector('.cp-grid')?.focus({ preventScroll: true });
  }

  function advance() { index++; skipDone(); load(); }

  // Records imported from Discogs name their exact pressing, so those covers need no choosing.
  const forDiscogs = () => queue.slice(index).map((id) => store.get(id)).filter((i) => i && !i.hasArtwork && i.discogsID && !FORMATS[i.format]?.video);
  let fillOn = false;
  discogs.connected().then((on) => {
    fillOn = on;
    if (!on || !root?.isConnected || filling || busy || !current()) return;
    fillable = queue.length > 1 ? forDiscogs().length : 0;
    const slot = root.querySelector('.cp-fill');
    if (slot) slot.innerHTML = fillButton();
  });
  const fillButton = () => (fillable > 1 ? `<button class="btn" data-cp="fill" >Add ${fillable} Covers from Discogs</button>` : '');

  async function fill() {
    const items = forDiscogs();
    const mine = filling = { done: 0, total: items.length };
    token++; loading = false;
    render();
    let failure = null, misses = 0;
    for (const { id, discogsID } of items) {
      if (filling !== mine) break;
      try {
        const [first] = await discogs.covers(discogsID);
        if (first) {
          const blob = await downscaleImage(await downloadCover(first));
          // Left alone if it was deleted or given a cover meanwhile, or if you stopped.
          if (filling === mine && store.get(id) && !store.get(id).hasArtwork) {
            await store.setArtwork(id, blob);
            refreshItem(id);
            filled.add(id);
            applied++;
          }
        }
        misses = 0;
      } catch (e) {
        if (e.status === 403 || (e.status !== 404 && ++misses >= 3)) { failure = e; break; } // the rest would fail too
      }
      mine.done++;
      if (filling === mine) render();
    }
    if (filling !== mine) return;
    filling = null;
    if (failure) toast(failure.reason ?? 'Couldn’t reach Discogs.');
    skipDone();
    load();
  }
  const filled = new Set();
  function skipDone() { while (filled.has(queue[index])) index++; }

  async function use(id = selected) {
    const c = candidates.find((x) => x.id === id);
    const item = current();
    if (!c || !item || busy) return;
    busy = true; syncUse();
    try {
      const blob = await downscaleImage(await downloadCover(c));
      await store.setArtwork(item.id, blob);
      refreshDetailCover(item.id);
      refreshItem(item.id);
      applied++;
      busy = false;
      haptic();
      if (queue.length === 1) { closeSheet(); toast(`Added cover for “${displayTitle(item)}”`); return; }
      advance();
    } catch {
      busy = false; syncUse();
      toast('Couldn’t download that cover — try another.');
    }
  }

  function move(key) {
    const tiles = [...root.querySelectorAll('.cp-tile')];
    if (!tiles.length) return;
    let i = Math.max(0, tiles.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
    const cols = Math.max(1, tiles.filter((t) => t.offsetTop === tiles[0].offsetTop).length);
    i += { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[key];
    i = Math.min(Math.max(i, 0), tiles.length - 1);
    selected = candidates[tiles[i].dataset.n].id;
    pickedByHand();
    syncUse();
    tiles[i].scrollIntoView({ block: 'nearest' });
  }

  openSheet({
    tall: true,
    wide: true,
    origin,
    html: `<div class="sheet-head"><button class="btn link-btn" data-close style="justify-content:flex-start;background:none">Done</button><h2>Find Cover Art</h2><span class="spacer"></span></div><div class="cp" data-cp-root></div>`,
    bind: (body) => {
      root = body.querySelector('[data-cp-root]');
      document.addEventListener('paste', onPaste);
      root.addEventListener('submit', (e) => {
        e.preventDefault();
        query = e.target.elements.q.value;
        e.target.elements.q.blur();
        load(query);
      });
      root.addEventListener('click', (e) => {
        const tile = e.target.closest('.cp-tile');
        if (tile) {
          const id = candidates[tile.dataset.n].id;
          if (selected === id && e.detail >= 2) { use(id); return; } // double-click / double-tap
          selected = id; pickedByHand(); syncUse(); return;
        }
        const a = e.target.closest('[data-cp]')?.dataset.cp;
        if (a === 'skip') advance();
        if (a === 'retry') load(query === defaultQuery(current()) ? undefined : query);
        if (a === 'paste') paste();
        if (a === 'fill') fill();
        if (a === 'stop') { filling = null; skipDone(); load(); }
        if (a === 'use') use();
      });
      // A thumbnail that doesn't exist (e.g. an album with no front cover) is dropped from the choices.
      root.addEventListener('error', (e) => {
        const tile = e.target.closest?.('.cp-tile');
        if (!tile) return;
        const c = candidates[tile.dataset.n];
        tile.remove();
        if (c) gone.add(c.id);
        if (c && c.id === selected) {
          const first = root.querySelector('.cp-tile');
          selected = first ? candidates[first.dataset.n].id : null;
          syncUse();
        }
        if (!root.querySelector('.cp-tile') && !loading) { candidates = []; renderTiles(); }
      }, true);
      root.addEventListener('load', (e) => e.target.closest?.('.cp-img')?.classList.add('loaded'), true);
      root.addEventListener('keydown', (e) => {
        if (e.target.closest('input')) return;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); move(e.key); }
        else if (e.key === 'Enter') { e.preventDefault(); use(); }
      });
      load();
    },
    onClose: ({ replaced }) => {
      token++;
      filling = null;
      if (applied) { renderCollection(); renderInspector(); }
      if (returnTo && !replaced && store.get(returnTo)) openDetail(returnTo, { fly: false }); // back to the album it was opened from
    },
  });
}

const sortKey = (s) => String(s ?? '').toLowerCase().replace(/^(the|a|an)\s+/, '');

function summaryHTML() {
  const owned = store.items.filter((i) => !i.isWishlist);
  const every = (items) => items.reduce((n, i) => n + quantity(i), 0);
  const all = every(owned), sums = worth(owned);
  const bars = store.formatsInUse().map((f) => {
    const n = every(owned.filter((i) => i.format === f));
    const F = FORMATS[f];
    return `<div class="bar-row" style="--tint:${F.tint}">
      <div class="top">${icon(F.icon)}${F.name}<span class="n">${n.toLocaleString()}</span></div>
      <div class="bar"><i style="width:${Math.max(2, (n / Math.max(all, 1)) * 100)}%"></i></div></div>`;
  }).join('');
  return `<div class="detail">
    <div class="summary-big"><div class="n">${all.toLocaleString()}</div><div class="l">${all === 1 ? 'item' : 'items'} in your collection${all > owned.length ? ` (${owned.length.toLocaleString()} different)` : ''}</div></div>
    ${all ? `<div class="group-title">Value</div><div class="group">
      ${sums.valued ? `<div class="field"><span>Worth</span><span class="value">${roughMoney(sums.value)}</span></div>` : ''}
      ${sums.paid ? `<div class="field"><span>Paid</span><span class="value">${roughMoney(sums.paid)}</span></div>` : ''}
      <button class="field value-open" data-open-value>${sums.valued ? 'Values and Insurance List' : 'Add Up What It’s Worth'}</button></div>` : ''}
    ${bars ? `<div class="group-title">By Format</div><div class="group">${bars}</div>` : ''}
    ${isWide() ? '<p class="hint">Click an item to see and edit its details.</p>' : ''}</div>`;
}

function batchHTML(ids) {
  const items = ids.map((id) => store.get(id)).filter(Boolean);
  const fanned = items.slice(0, 3).map((it, i) =>
    `<div style="position:absolute;transform:translateX(${(i - 1) * 22}px) rotate(${(i - 1) * 6}deg)"><div style="width:120px">${artHTML(it)}</div></div>`).join('');
  const allFav = items.every((i) => i.isFavorite);
  const wanted = items.filter((i) => i.isWishlist).length;
  const formats = new Set(items.map((i) => i.format));
  const kinds = new Set(items.map((i) => kindOf(i.format)));
  return `<div class="detail" data-batch>
    <div class="fan">${fanned}</div>
    <p style="text-align:center;font-weight:700;font-size:17px;margin:8px 0 0">${items.length} Items Selected</p>
    <div class="group-title">Change All</div>
    <div class="group">
      <label class="field"><span>Format</span><select data-batch-field="format">
        ${formats.size > 1 ? '<option value="" selected disabled>Mixed</option>' : ''}${options(FORMATS, formats.size === 1 ? [...formats][0] : '')}</select></label>
      ${kinds.has('game') ? '' : '<label class="field"><span>Genre</span><input data-batch-field="genre" list="dl-genre-b" placeholder="Set genre for all…" enterkeyhint="done"></label>'}
      <label class="field"><span>Shelf</span><input data-batch-field="location" list="dl-location-b" placeholder="Set shelf for all…" enterkeyhint="done"></label>
    </div>
    ${datalist('dl-location-b', 'location')}${datalist('dl-genre-b', 'genre', (i) => kinds.has(kindOf(i.format)))}
    <div class="quick" style="margin-top:14px">
      ${wanted ? `<button class="btn primary own" data-batch-action="own">${icon('stack')}Move ${wanted < items.length ? `${wanted.toLocaleString()} ` : ''}to Collection</button>` : ''}
      <button class="btn" data-batch-action="covers">${icon('search')}Find Cover Art</button>
      <button class="btn" data-batch-action="fav">${icon('heart')}${allFav ? 'Unfavorite' : 'Favorite'} All</button>
      ${wanted < items.length ? `<button class="btn" data-batch-action="wish">${icon('sparkle')}To Wishlist</button>` : ''}
    </div>
    <div class="danger-zone"><button class="btn danger" data-batch-action="delete">${icon('trash')}Delete ${items.length} Items</button></div>
  </div>`;
}

function bindBatch(root, ids) {
  const panel = root.querySelector('[data-batch]');
  const changeAll = (change, message) => {
    store.changeMany(ids, change, message).then((n) => { if (n) toast(message, 'Undo', undo); });
  };
  panel.querySelector('[data-batch-field="format"]').addEventListener('change', (e) => {
    const format = e.target.value; // now: updating redraws the panel
    changeAll((i) => { i.format = format; }, `Changed format of ${plural(ids.size, 'item')}`);
  });
  const setsAll = (field, message) => {
    const input = panel.querySelector(`[data-batch-field="${field}"]`);
    const apply = () => {
      const v = input.value.trim();
      if (!v) return;
      input.value = ''; // first: updating redraws the panel
      changeAll((i) => { Object.assign(i, field === 'location' ? withCopyChanged(i, null, { location: v }) : { [field]: v }); }, message(plural(ids.size, 'item'), v));
    };
    input?.addEventListener('change', apply);
    input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(); });
  };
  setsAll('location', (n, v) => `Moved ${n} to “${v}”`);
  setsAll('genre', (n, v) => `Set the genre of ${n} to “${v}”`);
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('[data-batch-action]')?.dataset.batchAction;
    if (!a) return;
    const items = [...ids].map((id) => store.get(id)).filter(Boolean);
    if (a === 'fav') { const on = !items.every((i) => i.isFavorite); changeAll((i) => { i.isFavorite = on; }, `${on ? 'Added' : 'Removed'} ${plural(ids.size, 'item')} ${on ? 'to' : 'from'} your favorites`); }
    if (a === 'own' || a === 'wish') { closeSheet(); moveItems(ids, a === 'wish'); if (state.selecting) exitSelecting(); }
    if (a === 'delete') { closeSheet(); deleteItems(ids); }
    if (a === 'covers') openCoverPicker(ids, e.target.closest('button'));
  });
}

// ============ Selection & opening ============

function select(id, { additive = false, range = false } = {}) {
  if (range && state.anchor) {
    const a = visible.findIndex((i) => i.id === state.anchor);
    const b = visible.findIndex((i) => i.id === id);
    if (a >= 0 && b >= 0) {
      state.selection = new Set(visible.slice(Math.min(a, b), Math.max(a, b) + 1).map((i) => i.id));
    }
  } else if (additive) {
    state.selection.has(id) ? state.selection.delete(id) : state.selection.add(id);
    state.anchor = id;
  } else {
    state.selection = new Set(id ? [id] : []);
    state.anchor = id;
  }
  renderSelection();
}

/** The cover lifts off the shelf, what's inside slides out of it, and the details are underneath. `then` runs once they're closed. */
function openDetail(id, { fly = true, then } = {}) {
  const item = store.get(id);
  if (!item) return;
  const before = JSON.stringify(item);
  state.anchor = id;
  closeSheet({ immediate: true, replaced: true }); // the copy on show is the open item's
  lift.copy = '';
  openSheet({
    html: `<div class="sheet-head"><span class="spacer"></span><span class="bar-title" aria-hidden="true">${esc(displayTitle(item))}</span><button class="btn link-btn" data-close title="Done (Esc)">Done</button></div>${detailHTML(item)}`,
    bind: (body) => bindDetail(body, id),
    lift: { id, fly },
    onClose: ({ replaced }) => {
      const now = store.get(id);
      if (now && JSON.stringify(now) !== before) {
        // Re-sort/filter now that editing is finished.
        renderCollection();
        renderSidebar();
        renderToolbar();
        renderInspector();
      }
      if (!replaced) then?.();
    },
  });
}

function onItemActivate(e) {
  const el = e.target.closest('[data-id]');
  if (!el) {
    if (e.target === $('collection') || e.target.classList.contains('grid')) { select(null); }
    return;
  }
  const id = el.dataset.id;
  const additive = e.metaKey || e.ctrlKey;
  const range = e.shiftKey;
  if (state.selecting) { select(id, { additive: true }); haptic(); return; }
  if (additive || range) { select(id, { additive, range }); return; }
  if (state.selection.size) select(null);
  openDetail(id);
}

function setSection(section) {
  state.section = section;
  state.selection.clear();
  state.anchor = null;
  savePrefs();
  $('collection').scrollTop = 0;
  renderAll();
}

async function deleteItems(ids) {
  const n = ids.size;
  const title = n === 1 ? displayTitle(store.get([...ids][0])) : null;
  state.selection = new Set([...state.selection].filter((id) => !ids.has(id)));
  await store.remove(ids);
  toast(n === 1 ? `Deleted “${title}”` : `Deleted ${plural(n, 'item')}`, 'Undo', undo);
}

/** Off the wishlist and into the collection, or the other way. `open` is the item whose details are showing. */
async function moveItems(ids, toWishlist, open) {
  const moving = [...ids].map((id) => store.get(id)).filter((i) => i && i.isWishlist !== toWishlist);
  if (!moving.length) return;
  // Whatever leaves the list on show can't stay selected.
  const gone = (i) => !inSection({ ...i, isWishlist: toWishlist }, state.section);
  for (const i of moving) if (gone(i)) state.selection.delete(i.id);
  const saved = store.setWishlist(ids, toWishlist, { id: open });
  haptic();
  const what = moving.length === 1 ? `“${displayTitle(moving[0])}”` : plural(moving.length, 'item');
  await saved;
  toast(`Moved ${what} to your ${toWishlist ? 'wishlist' : 'collection'}`, 'Undo', undo);
}

async function undo() {
  const label = await store.undo();
  if (label) toast(`Undid: ${label.charAt(0).toLowerCase()}${label.slice(1)}`);
}

// ============ Library drawer (phones) ============

const navOpen = () => $('app').classList.contains('nav-open');

function setNav(open) {
  if (open === navOpen()) return;
  $('app').classList.toggle('nav-open', open);
  $('main').inert = open;
  $('nav-btn').setAttribute('aria-expanded', open);
  (open ? $('sidebar') : $('nav-btn')).focus({ preventScroll: true });
}
const closeNav = () => setNav(false);

function bindNav() {
  $('nav-btn').addEventListener('click', () => { closeMenu(); setNav(true); });
  $('nav-scrim').addEventListener('click', closeNav);

  // Swipe it back to the left: follows the finger, then a flick or a third of the way closes it.
  const el = $('sidebar');
  const tracker = new VelocityTracker();
  let start = null, dragging = false, x = 0;
  el.addEventListener('pointerdown', (e) => {
    if (!navOpen() || !e.isPrimary) return;
    start = { x: e.clientX, id: e.pointerId };
    x = 0;
    tracker.reset();
    tracker.add(e.clientX);
  });
  el.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    if (!dragging) {
      if (dx > -8) return;
      dragging = true;
      el.classList.add('dragging');
      el.setPointerCapture(e.pointerId); // also keeps the row underneath from being tapped
    }
    tracker.add(e.clientX);
    x = Math.min(0, dx);
    el.style.transform = `translateX(${x}px)`;
    $('nav-scrim').style.opacity = String(1 + x / el.offsetWidth);
  });
  // Otherwise the browser may treat the flick as a scroll and swallow the next tap.
  el.addEventListener('touchmove', (e) => { if (dragging && e.cancelable) e.preventDefault(); }, { passive: false });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    start = null;
    if (!dragging) return;
    dragging = false;
    el.classList.remove('dragging');
    el.style.transform = $('nav-scrim').style.opacity = '';
    if (e.type === 'pointerup' && x + project(tracker.velocity()) < -el.offsetWidth / 3) closeNav();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

// ============ Pull to refresh (touch) ============

const PULL_AT = 60; // how far down the collection has to be when let go

function bindPull() {
  const el = $('collection'), ring = $('pull');
  const spring = new Spring(0, { damping: 1, response: 0.32 });
  let start = null, pulling = false, armed = false, busy = false, listening = false;

  spring.onUpdate = (y) => {
    el.style.transform = y ? `translateY(${y}px)` : '';
    ring.hidden = !y;
    ring.style.transform = `translateY(${y / 2 - 8}px)`; // stays in the middle of the gap
    ring.style.opacity = String(Math.max(0, Math.min(1, y / 30)));
    if (!busy) ring.style.setProperty('--fill', Math.max(0, Math.min(100, (y / PULL_AT) * 100)));
  };

  const move = (e) => {
    if (menuTrigger && !pulling) start = null; // the finger is still down from a long press
    if (!start || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
    if (!pulling) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      // Anything but a downward pull from the very top is ordinary scrolling.
      if (dy <= Math.abs(dx) || el.scrollTop > 0 || !e.cancelable) { start = null; return; }
      pulling = true;
      start.y = e.touches[0].clientY; // no jump by the few px it took to tell
    }
    e.preventDefault();
    spring.set(Math.max(0, rubberband(Math.max(0, e.touches[0].clientY - start.y), 400)));
    const now = spring.value >= PULL_AT;
    if (now !== armed) { armed = now; ring.classList.toggle('armed', now); if (now) haptic(); }
  };
  const end = (e) => {
    const go = pulling && armed && e.type === 'touchend';
    if (pulling && !go) spring.to(0);
    start = null;
    pulling = false;
    if (go) refresh();
  };
  const refresh = async () => {
    busy = true;
    ring.classList.add('busy');
    ring.style.setProperty('--fill', 70);
    el.setAttribute('aria-busy', 'true');
    spring.to(PULL_AT);
    await Promise.all([refreshAll(), new Promise((r) => setTimeout(r, 600))]); // long enough to be seen
    el.removeAttribute('aria-busy');
    spring.onRest = () => { spring.onRest = null; busy = armed = false; ring.classList.remove('busy', 'armed'); };
    spring.to(0);
  };

  el.addEventListener('touchstart', (e) => {
    start = !busy && e.touches.length === 1 && el.scrollTop <= 0 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
  // A listener that may cancel touches makes the browser wait for it, so it's only there at the top of the list.
  const listen = () => {
    const top = el.scrollTop <= 0;
    if (top === listening) return;
    listening = top;
    if (top) el.addEventListener('touchmove', move, { passive: false }); else el.removeEventListener('touchmove', move);
  };
  el.addEventListener('scroll', listen, { passive: true });
  listen();
}

/** Syncs with the server, then switches to a newer version of Crate if there is one. */
async function refreshAll() {
  const limit = (ms) => new Promise((r) => setTimeout(r, ms, 'late'));
  if (sync.connected && await Promise.race([sync.now(), limit(10_000)]) === 'late') { toast('Still syncing…'); return; }
  if (sync.status === 'password') { openSync(); return; }
  if (['offline', 'error'].includes(sync.status)) { toast(syncText()); return; }
  await Promise.race([updateApp(), limit(10_000)]).catch(() => {});
}

let appVersion = null;

/** Finds the version of Crate that's open. Read once, at the start: a newer one may arrive later, but isn't used until Crate reloads. */
async function readVersion() {
  try {
    const res = await fetch('sw.js');
    if (res.ok) appVersion = /^const VERSION = 'crate-v(\d+)'/m.exec(await res.text())?.[1] ?? null;
  } catch { /* offline, and not kept on this device */ }
}

async function updateApp() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update();
  const next = reg.installing ?? reg.waiting;
  if (!next) return;
  await new Promise((resolve) => {
    const check = () => { if (['activated', 'redundant'].includes(next.state)) resolve(); };
    next.addEventListener('statechange', check);
    check();
  });
  if (next.state === 'activated' && !sheet.open) location.reload();
}

// ============ Phone/tablet selection bar ============

function renderSelectBar() {
  const show = state.selecting || (state.selection.size > 1 && !(isWide() && state.inspector)); // the panel has these too
  const bar = $('select-bar');
  bar.hidden = !show;
  if (!show) return;
  const none = state.selection.size === 0;
  // Always there in the wishlist, so the other buttons don't move once something is selected.
  const wanted = (parseLibrary(state.section)?.base ?? state.section) === 'wishlist' || [...state.selection].some((id) => store.get(id)?.isWishlist);
  bar.innerHTML = `
    ${wanted ? `<button data-sel="own" ${none ? 'disabled' : ''}>${icon('stack')}To Collection</button>` : ''}
    <button data-sel="fav" ${none ? 'disabled' : ''}>${icon('heart')}Favorite</button>
    <button data-sel="edit" ${none ? 'disabled' : ''}>${icon('more')}Edit</button>
    <button data-sel="delete" class="danger" ${none ? 'disabled' : ''}>${icon('trash')}Delete</button>
    <button data-sel="done">${icon('check')}Done</button>`;
}

$('select-bar').addEventListener('click', (e) => {
  const a = e.target.closest('[data-sel]')?.dataset.sel;
  const ids = new Set(state.selection);
  if (a === 'fav') {
    const on = ![...ids].every((id) => store.get(id)?.isFavorite);
    store.updateMany(ids, (i) => { i.isFavorite = on; });
    toast(on ? `Added ${plural(ids.size, 'item')} to Favorites` : 'Removed from Favorites');
  } else if (a === 'edit') {
    openBatch(ids);
  } else if (a === 'own') {
    moveItems(ids, false);
    exitSelecting();
  } else if (a === 'delete') {
    deleteItems(ids);
    exitSelecting();
  } else if (a === 'done') {
    exitSelecting();
  }
});

function openBatch(ids) {
  openSheet({
    html: `<div class="sheet-head"><span class="spacer"></span><h2>Edit ${ids.size} Items</h2><button class="btn link-btn" data-close>Done</button></div>${batchHTML([...ids])}`,
    bind: (body) => bindBatch(body, ids),
  });
}

function exitSelecting() {
  state.selecting = false;
  state.selection.clear();
  renderCollection();
  renderSelection();
}

// ============ Sheet (bottom sheet on phones, dialog on larger screens) ============

const sheet = {
  spring: new Spring(0, { damping: 1, response: 0.38 }),
  open: false,
  onClose: null,
  returnFocus: null,
  height: 0,
  mode: 'sheet', // 'sheet' | 'dialog' | 'lift'
};

// The lift: an item's cover flies from its shelf to the top of the sheet, then what's inside slides out of it. While they
// move they're in #lift, above the sheet; at rest they're part of the sheet, so they scroll with the details.
// Both springs run 0…1000 and can be reversed part-way.
const lift = {
  id: null, // item whose cover is off the shelf
  kit: null, // the cover and its medium, see media.js
  key: '',
  copy: '', // which of several copies is on show
  changing: false, // whether what's inside is on its way in to come out as another copy
  game: null, // which of your games goes into a console; null until it's picked
  shown: false, // whether a console's show has played
  held: 0, // where a console's show was when it began to leave; it stays there while the console goes, see leave in hardware.js
  swapping: false, // whether its game is on the way out for the next one
  from: null, // where that cover sits on screen; null = fade instead of flying
  to: null,
  ar: 1, // the cover's real width ÷ height
  out: new Spring(0), // how far the medium is out
  wanted: true, // whether it should be
  drag: new Spring(0, { damping: 1, response: 0.35 }), // phones: pulled down by the header
  fold: null, // the cover as something that opens, see gatefold.js; only for a gatefold
  open: new Spring(0, { damping: 1, response: 0.55 }), // how far it's open
  opened: false, // whether it should be
  turn: new Spring(0, { damping: 0.9, response: 0.5 }), // turned over: 1000 for every half turn, so even ones show the front
  moving: false,
  waiting: [], // work held back until it stops, see settled
};

const CLOSE_AT = 0.45; // how far down a sheet has to be when let go to close, as a part of its height

/** How much of the medium the finger has pushed back in: all of it by the point where letting go closes the item. */
const tucked = () => (sheet.open && lift.drag.value > 0 ? Math.min(1, lift.drag.value / ($('sheet').offsetHeight * CLOSE_AT)) : 0);
const facing = () => Math.round(lift.turn.value / 2000) * 2000; // the front that's nearest
const turnShown = () => facing() + (lift.turn.value - facing()) * (1 - tucked());
const poseKit = () => {
  lift.kit?.turn(turnShown() / 1000);
  stage()?.classList.toggle('turning', turnShown() % 2000 !== 0);
  const { kit, held } = lift, out = lift.out.value, back = tucked();
  if (kit?.leave) {
    kit.pose((held || out) / 1000, sheet.spring.value / 1000);
    kit.leave(out ? 1 - (held ? out / held : 1) * (1 - back) : held ? 1 : 0);
  } else kit?.pose((out / 1000) * (1 - back), sheet.spring.value / 1000);
  lift.fold?.pose((lift.open.value / 1000) * (1 - tucked()));
};

lift.drag.onUpdate = () => { if (sheet.mode === 'lift') applySheet(sheet.spring.value); };
lift.out.onUpdate = (v) => {
  poseKit();
  if (!sheet.open) putBack();
  if (sheet.open && lift.opened && v < 200 && lift.open.target !== 1000) lift.open.to(1000, { damping: 1, response: 0.6 });
};
lift.open.onUpdate = (v) => {
  poseKit();
  if (!sheet.open) { putBack(); return; }
  if (!lift.opened && v < 150 && lift.open.target === 0 && lift.out.target !== 1000) slideOut(true);
};
lift.open.onRest = () => { if (lift.fold && lift.opened) placeFoldHit(); };
lift.out.onRest = (v) => {
  if (lift.held && v === (lift.wanted ? lift.held : 0)) { // gone, or back where it was
    lift.held = 0;
    poseKit();
    if (lift.wanted && sheet.open && v < 1000) { slideOut(true); return; }
  }
  if (lift.swapping && !v && sheet.open) { if (lift.changing) bringOut(); else slideOut(true); } else arrived();
};
lift.turn.onUpdate = () => { poseKit(); if (!sheet.open) putBack(); };
lift.turn.onRest = (v) => { lift.turn.value = lift.turn.target = v - facing(); };

/** Resolves once nothing is moving. Redrawing the page part-way would drop frames. */
const settled = () => (lift.moving ? new Promise((resolve) => { lift.waiting.push(resolve); }) : Promise.resolve());

function liftStopped() {
  lift.moving = false;
  for (const resolve of lift.waiting.splice(0)) resolve();
}

const liftSource = () => lift.id && $('collection').querySelector(`[data-id="${CSS.escape(lift.id)}"]`);

/** Leaves a gap where the lifted cover was, also after the collection re-renders. */
function hideLiftSource() {
  for (const el of $('collection').querySelectorAll('.lifted')) el.classList.remove('lifted');
  if (lift.from) liftSource()?.classList.add('lifted');
}

const stage = () => $('sheet-body').querySelector('.stage');

/** Where the cover rests, measured from the stage's corner. */
const restingPlace = () => ({ x: (stage().clientWidth - lift.kit.total) / 2, y: (stage().clientHeight - lift.kit.h) / 2 });

function measureLift() {
  const art = liftSource()?.querySelector('.art'), r = art?.getBoundingClientRect();
  const view = $('collection').getBoundingClientRect();
  const onScreen = r && r.width && r.bottom > view.top && r.top < view.bottom;
  lift.from = onScreen ? { x: r.left, y: r.top, w: r.width, h: r.height, corner: parseFloat(getComputedStyle(art).borderTopLeftRadius) || 0 } : null;
}

/** The cover's shape: from its picture on the shelf, which is there already, or else its format's until it has loaded. */
function coverShape(item) {
  const img = item.hasArtwork && liftSource()?.querySelector('.art img:not(.drawing)');
  return img?.naturalWidth ? img.naturalWidth / img.naturalHeight : FORMATS[item.format].ar ?? 1;
}

// The shelf crops covers to fit their slot. An opened item shows the whole cover in its own shape.
document.addEventListener('load', (e) => {
  if (!e.target.naturalWidth || !e.target.closest?.('.kit-cover')) return;
  const ar = e.target.naturalWidth / e.target.naturalHeight;
  if (Math.abs(ar / lift.ar - 1) > 0.01) { lift.ar = ar; buildKit(); }
}, true);

/** Makes the cover and its medium, in the place and position of the ones that were there. */
function buildKit() {
  const own = store.get(lift.id), item = own && seen(own), at = stage();
  if (!item || !at) return;
  const box = getComputedStyle(at);
  const before = lift.kit, drawn = drawingOf(item);
  const room = {
    width: Math.min(at.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight), 600),
    height: at.clientHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom),
  };
  // Decode straight away: a blank first frame would show as a flicker.
  lift.kit = drawn ? makeHardwareKit(item, drawn, { ...room, tile: lift.from ? lift.from.w / lift.from.h : 1 }) : makeKit(item, {
    cover: artHTML(item, { full: true }).replace('<img ', '<img decoding="sync" '),
    src: item.hasArtwork ? store.cachedThumbURL(item.id) ?? store.cachedArtworkURL(item.id) : null,
    ar: lift.ar,
    ...room,
  });
  if (drawn) insertGame();
  lift.key = kitKey(item);
  lift.fold = null;
  refreshFold();
  refreshBack();
  if (lift.from) lift.kit.el.style.setProperty('--grow', Math.max(1, lift.kit.h / lift.from.h));
  before?.forget();
  if (before) before.el.replaceWith(lift.kit.el); else at.prepend(lift.kit.el);
  observeArtwork(lift.kit.el);
  if (lift.kit.el.parentElement === at) land();
  applySheet(sheet.spring.value);
  if (item.hasArtwork && !lift.kit.src) store.thumbURL(item).then((url) => { if (url && lift.kit?.item === item) { lift.kit.src = url; lift.kit.paint(); } }).catch(() => {});
}

/** Which of your own games is in the console, or goes in `later` turns from now. */
function nextGame(later = 0) {
  const { games, first } = turnsFor(lift.kit.item, store.items);
  lift.game ??= Math.floor(Math.random() * first);
  return games[(lift.game + later) % games.length];
}

/** Puts it in, with its cover as soon as that's there. */
async function insertGame() {
  const { kit } = lift, game = nextGame(), shell = game && shellOf(game), look = shell && cartColor(game, shell);
  kit.insert(game, game && store.cachedThumbURL(game.id), look);
  if (!game?.hasArtwork || store.cachedThumbURL(game.id)) return;
  const url = await store.thumbURL(game).catch(() => null);
  if (url && lift.kit === kit && nextGame() === game) kit.insert(game, url, look);
}

/** Redraws them when the open item changed in a way that shows. `whole`: its picture did. */
function refreshKit(whole = false) {
  const item = sheet.open && sheet.mode === 'lift' && store.get(lift.id);
  if (!item || !lift.kit || (lift.changing && !whole)) return;
  Object.assign(lift.kit.item, seen(item)); // that one is a copy, which it draws from
  if (whole || kitKey(lift.kit.item) !== lift.key) { lift.ar = whole || !item.hasArtwork ? coverShape(item) : lift.ar; buildKit(); }
}

/** Makes the cover one that opens, or not anymore, and puts the right pictures inside. */
function refreshFold() {
  const item = sheet.mode === 'lift' && lift.kit && store.get(lift.id), at = stage();
  if (!item || !at) return;
  if (!item.hasArtwork || !isGatefold(item)) {
    if (lift.fold) { lift.fold.pose(0); lift.fold.el.remove(); lift.fold = null; lift.opened = false; lift.open.set(0); }
    placeFoldHit();
    return;
  }
  if (!lift.fold) {
    const box = getComputedStyle(at);
    lift.fold = makeFold(lift.kit, at.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight));
    poseKit();
  }
  const fold = lift.fold, inside = insideOf(picturesOf(item, photosOf(item))), key = JSON.stringify(Object.values(inside).map((p) => p?.id ?? p?.path));
  fold.empty = !Object.values(inside).some(Boolean) && !readExtras(item).list.some((e) => KINDS[e.kind]?.inside); // that one is on its way
  if (fold.key !== key) {
    fold.key = key;
    // Loaded ahead of time, so that they're there when it opens.
    Promise.all(Object.entries(inside).map(async ([side, p]) => [side, p && await pictureURL(p).catch(() => null)])).then(async (urls) => {
      await Promise.all(urls.map(async ([, src]) => { if (src) await Object.assign(new Image(), { src }).decode().catch(() => {}); }));
      if (lift.fold === fold && fold.key === key) fold.show(Object.fromEntries(urls));
    });
  }
  placeFoldHit();
}

/** The part of the stage that opens and closes it: the cover, or all of it once open. */
function placeFoldHit() {
  const at = stage(), hit = at?.querySelector('.fold-hit');
  if (!hit || !lift.kit) return;
  const { fold, kit, opened } = lift;
  hit.hidden = !fold || turned();
  at.querySelector('.fold-add').hidden = !(fold?.empty && opened);
  if (!fold) return;
  const { x, y } = restingPlace(), r = opened ? fold.spread : { x: 0, y: 0, w: kit.w, h: kit.h };
  hit.style.cssText = `left:${x + r.x}px;top:${y + r.y}px;width:${r.w}px;height:${r.h}px`;
  hit.classList.toggle('open', opened);
  hit.setAttribute('aria-expanded', opened);
  hit.setAttribute('aria-label', opened ? 'Close the gatefold' : 'Open the gatefold');
}

const turned = () => Math.round(lift.turn.target / 1000) % 2 !== 0;

/** Turns it over, to the left (-1) or the right (1). */
function turnOver(way, velocity) {
  lift.turn.to((Math.round(lift.turn.target / 1000) + way) * 1000, { velocity, damping: 0.84, response: 0.62 });
  placeTurn();
}

/** Puts the right picture on the back. */
function refreshBack() {
  const { kit } = lift, item = sheet.mode === 'lift' && kit && store.get(lift.id);
  if (!item || !canTurn(item)) return;
  const p = backOf(picturesOf(item, photosOf(item))), key = p?.id ?? p?.path ?? '';
  if (kit.back !== key) {
    kit.back = key;
    if (!p) kit.showBack(null);
    else pictureURL(p).then(async (src) => { // ahead of time, like the inside
      await Object.assign(new Image(), { src }).decode();
      if (kit.back === key) kit.showBack(src);
    }).catch(() => {});
  }
  placeTurn();
}

/** What the stage offers on this side. */
function placeTurn() {
  const at = stage(), add = at?.querySelector('.back-add'), { kit } = lift;
  if (!add || !kit) return;
  add.hidden = !turned() || !!kit.back || finding.has(lift.id) || boxLookups.get(lift.id)?.busy || photoLookups.get(store.get(lift.id)?.discogsID) === 'busy';
  add.style.left = `${restingPlace().x + kit.total - kit.w / 2}px`;
  at.querySelector('.stage-hit').setAttribute('aria-label', turned() ? 'Turn to the front' : hasLooks(kit.item) ? 'Show the next copy' : 'What’s inside');
  placeFoldHit();
}

/** What's inside goes in first, then the cover opens; and the other way around. */
function openFold(open) {
  if (!lift.fold || lift.opened === open) return;
  lift.opened = open;
  if (open) {
    if (lift.out.value > 200) slideOut(false); else { slideOut(false); lift.open.to(1000, { damping: 1, response: 0.6 }); }
  } else if (lift.open.value) lift.open.to(0, { damping: 1, response: 0.42 });
  else slideOut(true);
  placeFoldHit();
}

/** Hands the cover to the sheet. */
function land() {
  const { el } = lift.kit, at = stage(), { x, y } = restingPlace();
  if (el.parentElement !== at) at.prepend(el);
  el.style.transform = `translate(${x}px, ${y}px)`;
  at.classList.add('landed');
  placeFoldHit();
}

/** Hands it back, to fly on its own. */
function takeOff() {
  const { el } = lift.kit;
  if (el.parentElement === $('lift')) return;
  const { transform } = $('sheet').style;
  $('sheet').style.transform = '';
  const r = stage().getBoundingClientRect(), { x, y } = restingPlace();
  $('sheet').style.transform = transform;
  lift.to = { x: r.left + x, y: r.top + y };
  stage().classList.remove('landed');
  $('lift').append(el);
  applySheet(sheet.spring.value); // where it was is measured from the page now, not from the stage
}

/** Runs when either spring comes to rest. */
function arrived() {
  if (!sheet.open || sheet.mode !== 'lift' || sheet.spring.value !== 1000 || (lift.out.value !== lift.out.target && !lift.kit.seconds)) return; // a show plays on in its place
  land();
  liftStopped();
}

/** The power goes off, the game comes out, and the next one goes in and plays. */
function swapGame() {
  const { kit, out } = lift, off = kit.swap * 1000;
  if (lift.swapping) return;
  lift.swapping = true;
  const game = nextGame(1);
  if (game?.hasArtwork) store.thumbURL(game).catch(() => {}); // so its cover is there in time
  if (out.value > off) out.set(off);
  out.drive(0, 0.75 * out.value / off);
}

/** Shows another copy, in its own color. A console makes way for the next one; from a cover, what's inside goes in and comes out as the other. */
function showCopy(id) {
  const item = store.get(lift.id);
  if (!item || !lift.kit || copyOnShow(item).id === id) return;
  const all = copiesOf(item), was = placeOnShow(item, all), to = all.findIndex((c) => c.id === id);
  const back = to < was && !(to === 0 && was === all.length - 1); // after the last comes the first
  lift.copy = id;
  vinylPart = 0;
  vinylDisc = null;
  const section = document.querySelector('[data-detail] [data-vinyl]');
  section.querySelector('.vinyl-photo')?.remove(); // a photo being cut out was for the other one
  section.mixing = false;
  section.shown = null;
  if (item.format === 'gameHardware') {
    const old = lift.kit.el;
    lift.out.stop();
    lift.out.value = lift.out.velocity = lift.held = 0;
    lift.swapping = false;
    buildKit();
    refreshVinyl();
    passBy(old, lift.kit.el, back ? -1 : 1);
    slideOut(true);
    return;
  }
  lift.changing = lift.swapping = true;
  refreshVinyl();
  if (lift.out.value) lift.out.to(0, { damping: 1, response: 0.24 }); else bringOut();
}

/** One moves off to the side while the next comes in from the other. */
function passBy(old, next, way) {
  if (reducedMotion.matches) return;
  for (const gone of stage().querySelectorAll('.kit.gone')) gone.remove();
  old.classList.add('gone');
  next.before(old);
  const timing = { duration: 280, easing: 'cubic-bezier(.2,0,0,1)' };
  next.animate({ translate: [`${way * 90}px 0`, '0 0'], opacity: [0, 1] }, timing);
  old.animate({ translate: ['0 0', `${way * -90}px 0`], opacity: [1, 0] }, { ...timing, duration: 200, fill: 'forwards' }).finished.then(() => old.remove(), () => {});
}

/** What's inside is out of sight: gives it the look of the copy on show. */
function changeInside() {
  const { kit } = lift;
  lift.changing = false;
  refreshKit();
  return lift.kit === kit ? kit.paint() : lift.kit.painted;
}
async function bringOut() {
  const painted = changeInside(), { kit } = lift;
  await Promise.race([painted, new Promise((resolve) => { setTimeout(resolve, 500); })]);
  if (lift.kit !== kit || !lift.swapping || lift.changing || !sheet.open) return;
  for (const fade of kit.el.getAnimations({ subtree: true })) fade.finish(); // that was out of sight
  slideOut(true);
}

const LEAVING = 0.38; // seconds

/** A console goes back to how it sits on its shelf. */
function leave() {
  const { out } = lift;
  if (!out.value) return;
  lift.held ||= out.value;
  out.drive(0, LEAVING * out.value / lift.held);
}

function slideOut(out) {
  lift.wanted = out;
  lift.swapping = false;
  if (lift.changing) changeInside();
  const seconds = lift.kit?.seconds;
  if (seconds) {
    if (out && !lift.out.value && lift.shown) { lift.game++; insertGame(); }
    lift.shown = true;
    if (!out) leave();
    else if (lift.held && lift.out.value) lift.out.drive(lift.held, LEAVING * (1 - lift.out.value / lift.held) || 0.01);
    else lift.out.drive(1000, seconds * (1 - lift.out.value / 1000));
    return;
  }
  lift.out.to(out ? 1000 : 0, out ? { damping: 0.86, response: lift.kit?.pieces > 1 ? 0.64 : 0.5 } : { damping: 1, response: 0.3 });
}

/** The way back, once the medium is nearly inside and the cover nearly closed and facing you. */
function putBack() {
  if (lift.out.value >= (lift.held ? lift.held * 0.55 : lift.kit?.seconds ? 1 : 500) || lift.open.value >= 300 || Math.abs(lift.turn.value - facing()) >= 300) return;
  if (sheet.spring.target !== 0) sheet.spring.to(0, { damping: 1, response: lift.from ? 0.36 : 0.22 });
}

function applyLift(v) {
  const el = $('sheet'), { kit, from, to } = lift;
  const p = v / 1000, shown = Math.max(0, Math.min(1, p));
  const pull = lift.drag.value * p;
  $('scrim').style.opacity = String(shown);
  // On the way back the details are gone by halfway, so the cover flies over the shelf and not through a ghost of them.
  el.style.opacity = p === 1 ? '' : String(sheet.open || !from ? Math.min(1, shown * 1.5) : ease((shown - 0.45) / 0.5));
  // At rest no scale, so text is crisp.
  el.style.transform = p !== 1 ? `translateY(${(1 - p) * 22 + pull}px) scale(${0.96 + 0.04 * p})` : pull ? `translateY(${pull}px)` : '';
  if (kit && from && kit.el.parentElement === $('lift')) {
    const mix = (a, b) => a + (b - a) * p;
    const arc = -26 * Math.sin(Math.PI * shown), scale = mix(from.h / kit.h, 1);
    kit.el.style.transform = `translate(${mix(from.x, to.x)}px, ${mix(from.y, to.y) + arc + pull}px) scale(${scale})`;
    // It opens out from the shelf's crop to the whole cover along the way.
    const uncrop = ease(shown / 0.8);
    const width = `${Math.round(kit.h * ((from.w / from.h) * (1 - uncrop) + kit.ar * uncrop))}px`;
    const { cover } = kit;
    if (cover.style.width !== width) cover.style.width = width;
    // Its corners are as round as on the shelf when it leaves, and square like the real thing by then too.
    kit.el.style.setProperty('--corner', `${(from.corner * (1 - uncrop) / scale).toFixed(1)}px`);
  }
  poseKit();
  if (!sheet.open && v < 3 && sheet.spring.target === 0 && sheet.spring.raf) { sheet.spring.set(0); sheet.spring.onRest?.(0); return; } // less than a pixel to go
  if (sheet.open && lift.wanted && !lift.swapping && p > 0.74 && lift.out.target !== 1000) slideOut(true);
}

function endLift() {
  lift.id = lift.from = null;
  lift.kit?.el.remove();
  lift.kit?.forget();
  lift.kit = null;
  lift.out.stop();
  lift.out.value = lift.out.target = lift.out.velocity = 0;
  lift.drag.stop();
  lift.drag.value = 0;
  lift.open.stop();
  lift.open.value = lift.open.target = lift.open.velocity = 0;
  lift.turn.stop();
  lift.turn.value = lift.turn.target = lift.turn.velocity = 0;
  lift.fold = null;
  lift.opened = lift.shown = lift.swapping = lift.changing = false;
  lift.held = 0;
  hideLiftSource();
  $('sheet').style.opacity = '';
  liftStopped();
}

// A new width changes what fits.
addEventListener('resize', () => { if (sheet.open && sheet.mode === 'lift' && lift.kit && !lift.moving) buildKit(); });

sheet.spring.onUpdate = (v) => applySheet(v);

function applySheet(v) {
  const el = $('sheet');
  if (sheet.mode === 'lift') {
    applyLift(v);
  } else if (sheet.mode === 'sheet') {
    // v = translateY in px; 0 = fully open
    el.style.transform = `translateY(${v}px)`;
    $('scrim').style.opacity = String(Math.max(0, Math.min(1, 1 - v / sheet.height)));
  } else {
    // v = progress 0…100
    const p = v / 100, spot = el.classList.contains('spot');
    el.style.transform = `translate(-50%, ${spot ? 0 : -50}%) scale(${spot ? 0.9 + 0.1 * p : 0.94 + 0.06 * p})`;
    el.style.opacity = String(Math.max(0, Math.min(1, p)));
    $('scrim').style.opacity = String(Math.max(0, Math.min(1, p)));
  }
}

function openSheet({ html, bind, tall = false, wide = false, lift: liftOf = null, spot = false, origin, onClose, focus, still = false }) {
  still &&= sheet.open; // takes over from the sheet that's showing, without moving
  turnPage?.();
  if (!$('layer').hidden) closeSheet({ immediate: true, replaced: true }); // also one that's still on its way out
  closeMenu();
  sheet.mode = liftOf ? 'lift' : isNarrow() ? 'sheet' : 'dialog';
  sheet.onClose = onClose ?? null;
  sheet.returnFocus = document.activeElement;
  const el = $('sheet');
  el.classList.toggle('tall', tall);
  el.classList.toggle('wide', wide);
  el.classList.toggle('lift', !!liftOf);
  el.classList.toggle('spot', spot); // hangs from the top of the window instead of in the middle
  el.classList.remove('finding');
  if (liftOf) el.style.setProperty('--tint', FORMATS[store.get(liftOf.id).format].tint);
  $('sheet-body').innerHTML = html;
  el.setAttribute('aria-label', $('sheet-body').querySelector('h2')?.textContent ?? '');
  $('layer').hidden = false;
  $('sheet-body').scrollTop = 0; // only works once it's showing
  bind?.($('sheet-body'));
  observeArtwork($('sheet-body'));
  sheet.open = true;

  if (sheet.mode === 'lift') {
    el.style.transformOrigin = el.style.transform = '';
    lift.id = liftOf.id;
    lift.wanted = true;
    lift.moving = true;
    measureLift();
    if (!liftOf.fly) lift.from = null;
    lift.ar = coverShape(store.get(lift.id));
    lift.game = null;
    buildKit();
    const { kit } = lift;
    if (lift.from) takeOff();
    sheet.spring.set(0);
    hideLiftSource();
    sheet.spring.onRest = arrived;
    // Everything is drawn in the first frame. Setting off after it keeps that from eating the start of the flight.
    const start = async () => {
      await Promise.race([kit.painted, new Promise((resolve) => { setTimeout(resolve, 120); })]);
      await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
      if (!sheet.open || sheet.mode !== 'lift' || sheet.spring.target !== 0 || lift.id !== liftOf.id) return;
      sheet.spring.to(1000, lift.from ? { damping: 0.9, response: 0.44 } : { damping: 1, response: 0.3 });
    };
    if (reducedMotion.matches) sheet.spring.to(1000); else start();
  } else if (sheet.mode === 'sheet') {
    el.style.opacity = '';
    el.style.transformOrigin = '';
    sheet.height = el.getBoundingClientRect().height;
    sheet.spring.set(sheet.height);
    sheet.spring.onRest = null;
    if (still) sheet.spring.set(0); else sheet.spring.to(0, { damping: 1, response: 0.38 });
  } else {
    // Grow out of the element that opened it; the search pops up where it is, also when a key opened it.
    if (origin && !spot) {
      const o = origin.getBoundingClientRect();
      const r = { left: innerWidth / 2 - el.offsetWidth / 2, top: innerHeight / 2 - el.offsetHeight / 2 };
      el.style.transformOrigin = `${o.left + o.width / 2 - r.left}px ${o.top + o.height / 2 - r.top}px`;
    } else el.style.transformOrigin = 'center';
    sheet.spring.set(0);
    sheet.spring.onRest = null;
    if (still) sheet.spring.set(100); else sheet.spring.to(100, spot ? { damping: 0.75, response: 0.28 } : { damping: 1, response: 0.3 });
  }
  const target = focus ? $('sheet-body').querySelector(focus) : null;
  (target ?? el).focus?.({ preventScroll: true });
  if (!target) el.setAttribute('tabindex', '-1');
}

function closeSheet({ immediate = false, velocity = 0, flyBack = true, replaced = false } = {}) {
  if (!sheet.open && !(immediate && !$('layer').hidden)) return;
  if (sheet.mode === 'lift') { // from here on the medium goes in by itself, from where the finger left it and as fast
    const speed = lift.drag.value > 0 && velocity > 0 ? velocity / ($('sheet').offsetHeight * CLOSE_AT) : 0;
    const out = lift.out.value * (1 - tucked());
    if (lift.kit?.leave) lift.held ||= lift.out.value;
    if (speed) lift.out.velocity = -Math.min(speed * lift.out.value, out * 20); // no faster than it can stop
    lift.turn.value = turnShown();
    lift.out.value = out;
    lift.open.value *= 1 - tucked();
  }
  sheet.open = false;
  const finish = () => {
    sheet.spring.onRest = null;
    $('layer').hidden = true;
    if (sheet.mode === 'lift') endLift();
    $('sheet-body').innerHTML = '';
    const cb = sheet.onClose;
    sheet.onClose = null;
    sheet.returnFocus?.focus?.({ preventScroll: true });
    cb?.({ replaced });
  };
  if (immediate || reducedMotion.matches) { sheet.spring.set(sheet.mode === 'sheet' ? sheet.height : 0); finish(); return; }
  sheet.spring.onRest = () => { if (!sheet.open) finish(); };
  if (sheet.mode === 'lift') {
    lift.moving = true;
    // The shelf may have moved or scrolled away since it was opened.
    lift.drag.stop();
    measureLift();
    if (!flyBack) lift.from = null;
    if (lift.from) takeOff(); else land();
    hideLiftSource();
    lift.wanted = lift.opened = lift.swapping = false;
    if (lift.open.value) lift.open.to(0, { damping: 1, response: 0.26 });
    if (lift.turn.value !== facing()) lift.turn.to(facing(), { damping: 1, response: 0.3 });
    if (lift.kit.seconds && lift.out.value) leave();
    else if (lift.out.value > 500) lift.out.to(0, { damping: 1, response: 0.26 });
    else { lift.out.to(0, { damping: 1, response: 0.2 }); putBack(); }
  } else if (sheet.mode === 'sheet') sheet.spring.to(sheet.height, { velocity, damping: 1, response: 0.32 });
  else sheet.spring.to(0, { damping: 1, response: 0.22 });
}

$('scrim').addEventListener('click', (e) => { if (e.detail < 2) closeSheet(); }); // a double-click on a cover shouldn't open and close it
$('sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

// Drag the sheet by its grabber/header, or an opened item by its page once that's scrolled to the top: 1:1 tracking,
// rubber-band above the top, and a velocity-projected decision to dismiss or settle back.
(() => {
  const tracker = new VelocityTracker();
  let start = null;
  let dragging = false;
  // What the finger moves: the sheet itself, or an opened item's offset.
  const pulled = () => (sheet.mode === 'lift' ? lift.drag : sheet.spring);
  const height = () => (sheet.mode === 'lift' ? $('sheet').offsetHeight : sheet.height);

  $('sheet').addEventListener('pointerdown', (e) => {
    if (!(sheet.mode === 'sheet' || (sheet.mode === 'lift' && isNarrow())) || !sheet.open) return;
    const handle = e.target.closest('.grabber, .sheet-head');
    if (!handle || e.target.closest('button, input, select, textarea')) return;
    start = { y: e.clientY, value: pulled().value, id: e.pointerId };
    pulled().stop(); // grab it mid-flight
    tracker.reset();
    tracker.add(e.clientY);
  });

  $('sheet').addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dy = e.clientY - start.y;
    if (!dragging && Math.abs(dy) > 6) {
      dragging = true;
      $('sheet').setPointerCapture(e.pointerId);
    }
    if (!dragging) return;
    tracker.add(e.clientY);
    follow(start.value + dy);
  });

  const follow = (v) => pulled().set(v < 0 ? rubberband(v, height()) : v);

  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const wasDragging = dragging;
    start = null;
    dragging = false;
    if (!wasDragging) { if (pulled().value !== 0 && sheet.open) pulled().to(0); return; }
    release();
  };
  const release = () => {
    const velocity = tracker.velocity();
    const projected = pulled().value + project(velocity);
    if (projected > height() * CLOSE_AT && velocity > -100) {
      closeSheet({ velocity });
      haptic();
    } else {
      // A flick back up carries a little bounce; a slow release settles calmly.
      pulled().to(0, { velocity, damping: Math.abs(velocity) > 300 ? 0.82 : 1, response: 0.35 });
    }
  };
  $('sheet').addEventListener('pointerup', end);
  $('sheet').addEventListener('pointercancel', end);

  // By the page. Touch events, because only those can keep the browser from scrolling once it's clear which way the finger goes.
  const body = $('sheet-body');
  let touch = null, pulling = false, listening = false;

  const move = (e) => {
    if (!touch || (!pulling && e.touches.length !== 1)) return;
    const at = [...e.touches].find((t) => t.identifier === touch.id);
    if (!at) return;
    if (!pulling) {
      const dx = at.clientX - touch.x, dy = at.clientY - touch.y;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      // Anything but a downward pull from the very top is ordinary scrolling.
      if (dy <= Math.abs(dx) || body.scrollTop > 0 || !e.cancelable || !sheet.open) { touch = null; return; }
      pulling = true;
      touch.y = at.clientY; // no jump by the few px it took to tell
      touch.value = lift.drag.value;
      lift.drag.stop();
      tracker.reset();
      if (body.contains(document.activeElement)) document.activeElement.blur(); // puts the keyboard away, and keeps what was typed
    }
    e.preventDefault();
    tracker.add(at.clientY);
    follow(touch.value + at.clientY - touch.y);
  };
  const letGo = (e) => {
    if (!touch || [...e.touches].some((t) => t.identifier === touch.id)) return;
    const was = pulling;
    touch = null;
    pulling = false;
    if (!was || !sheet.open) return;
    if (e.type === 'touchcancel') { lift.drag.to(0, { velocity: 0, damping: 1, response: 0.35 }); return; }
    tracker.add(e.changedTouches[0].clientY); // a finger that stopped before letting go isn't a flick
    release();
  };
  body.addEventListener('touchstart', (e) => {
    if (pulling) return; // a second finger
    const t = e.touches[0];
    const can = e.touches.length === 1 && sheet.open && sheet.mode === 'lift' && isNarrow() && body.scrollTop <= 0
      && !e.target.closest('.sheet-head, .photo-frame, input[type="range"]') // these are dragged themselves
      && !(e.target === document.activeElement && e.target.matches('input, textarea, select')) && !(e.target.scrollTop > 0); // a field you're typing in, or notes that scroll
    touch = can ? { id: t.identifier, x: t.clientX, y: t.clientY } : null;
    // If the page is redrawn meanwhile, what was touched is gone from it and only hears of the end itself.
    if (can) for (const type of ['touchend', 'touchcancel']) e.target.addEventListener(type, letGo, { once: true });
  }, { passive: true });
  body.addEventListener('touchend', letGo);
  body.addEventListener('touchcancel', letGo);
  // Only there at the top, as in bindPull, so scrolling the rest of the page never waits for it.
  const listen = () => {
    const top = body.scrollTop <= 0;
    if (top === listening) return;
    listening = top;
    if (top) body.addEventListener('touchmove', move, { passive: false }); else body.removeEventListener('touchmove', move);
  };
  body.addEventListener('scroll', listen, { passive: true });
  listen();
})();

// Swipe an opened cover left or right, or drag it with the mouse, to turn it over.
(() => {
  const body = $('sheet-body'), tracker = new VelocityTracker();
  let start = null, turning = false, ended = 0;
  const perPixel = () => 1000 / (lift.kit.total * 0.85);
  const able = () => sheet.open && sheet.mode === 'lift' && lift.kit && !lift.moving && !lift.opened && !lift.open.value && canTurn(store.get(lift.id) ?? {});

  body.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) { if (turning) end(e, true); start = null; return; }
    if (e.button || !e.target.closest('.stage') || e.target.closest('.photo-frame, input, select, .btn') || !able()) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  body.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    if (!turning) {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) >= Math.abs(dx) || !able()) { start = null; return; } // that's scrolling, or pulling the page down
      turning = true;
      start = { ...start, x: e.clientX, value: lift.turn.value, side: Math.round(lift.turn.target / 1000) };
      lift.turn.stop(); // grab it mid-turn
      tracker.reset();
      body.setPointerCapture(e.pointerId);
    }
    tracker.add(e.clientX);
    // One turn at a time.
    lift.turn.set(Math.max((start.side - 1) * 1000, Math.min((start.side + 1) * 1000, start.value + (e.clientX - start.x) * perPixel())));
  });
  const end = (e, cancelled) => {
    if (!start || (!cancelled && e.pointerId !== start.id)) return;
    const { side, value } = start, was = turning;
    start = null;
    turning = false;
    if (!was || !lift.kit || !sheet.open) return;
    ended = performance.now();
    if (!cancelled) tracker.add(e.clientX);
    const velocity = cancelled ? 0 : tracker.velocity() * perPixel();
    // How far the finger took it, and would have; so quick swipes each count, also while it's still turning.
    const gone = (lift.turn.value - value) / 1000, going = gone + project(velocity) * 0.0005;
    const way = cancelled || Math.abs(going) < 0.25 || going * gone < 0 ? 0 : Math.sign(going);
    lift.turn.target = side * 1000;
    turnOver(way, Math.max(-6000, Math.min(6000, velocity)));
    if (way) haptic();
  };
  body.addEventListener('pointerup', (e) => end(e, false));
  body.addEventListener('pointercancel', (e) => end(e, true));
  // Letting go of the mouse isn't a click.
  body.addEventListener('click', (e) => { if (performance.now() - ended < 60 && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);
  body.addEventListener('keydown', (e) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!way || !e.target.closest('.stage-hit, .fold-hit') || !able()) return;
    e.preventDefault();
    e.stopPropagation();
    turnOver(way);
    stage().querySelector('.stage-hit').focus({ preventScroll: true }); // the gatefold's button isn't there on the back
  });
})();

// ============ Add item ============

const PARTS = { console: 'Console', accessory: 'Accessory' }; // what Hardware is when adding it
const chosenGear = (title, artist, color) => drawnAs({ format: 'gameHardware', title, artist, vinylColor: color, hasArtwork: false });

/** `scan` is what a scanned barcode turned up: {code, match, trouble}, see openScan. */
function openAdd(origin, scan) {
  const found = scan?.match;
  const here = parseDivision(state.section); // adding from a genre or console starts with it filled in
  const defaultFormat = formatOf(state.section) ?? 'vinyl';
  const toWishlist = (parseLibrary(state.section)?.base ?? state.section) === 'wishlist';
  let format = found?.fields.format ?? defaultFormat;
  const start = found?.fields ?? { artist: here?.field === 'artist' ? here.name : '', genre: here?.field === 'genre' ? here.name : '' };
  const listFor = (f) => (kindOf(f) === 'game' ? 'dl-add-console' : 'dl-add-artist');
  const consolesHere = [...new Set([...store.suggestions('artist', (i) => kindOf(i.format) === 'game'), ...consoleNames.map((c) => ownConsole(c, store.items)), 'PC'])];
  let part = found?.fields.title ? partOf(found.fields) : 'console', color = ''; // of hardware: which of its two tiles, and a color picked by hand
  const tile = (k, name, look, of = '') => `<button type="button" class="fmt-tile" role="radio" data-format="${k}" ${of && `data-part="${of}"`} aria-checked="${k === format && (!of || of === part)}" style="--tint:${FORMATS[k].tint}">${icon(look)}${name}</button>`;
  const tiles = FORMAT_KEYS.map((k) => (k === 'gameHardware' ? tile(k, PARTS.console, 'console', 'console') + tile(k, PARTS.accessory, 'joystick', 'accessory') : tile(k, FORMATS[k].name, FORMATS[k].icon))).join('');
  const formatName = () => (format === 'gameHardware' ? PARTS[part] : FORMATS[format].name);

  openSheet({
    origin,
    spot: true,
    still: !!scan,
    focus: found ? undefined : scan ? '[data-find]' : '[data-spot] input',
    html: `<div data-adding ${scan ? '' : 'hidden'}><div class="sheet-head"><button type="button" class="btn link-btn" ${scan ? 'data-close' : 'data-gear-back'} style="justify-content:flex-start;background:none">${scan ? 'Cancel' : 'Back'}</button><h2>Add to Collection</h2><span class="spacer"></span></div>
      <form class="add" autocomplete="off">
        ${found || !scan ? '' : `<button type="button" class="find-open" data-find>${icon('search')}<span>Search music, films, games…</span></button>`}
        ${scan ? scannedHTML(scan) : ''}
        <details class="scan-format" ${found?.fields.format ? '' : 'open'}><summary><span>Format</span><span data-format-name>${formatName()}</span>${icon('chevronDown')}</summary>
        <div class="formats" role="radiogroup" aria-label="Format">${tiles}</div>
        </details>
        <div class="gear-now" data-gear-now></div>
        <div class="group-title">Details</div>
        <div class="group">
          <label class="field"><span>Title</span><input name="title" value="${esc(start.title)}" placeholder="Required" required enterkeyhint="done"></label>
          <div class="have" role="status" data-have></div>
          <label class="field"><span data-artist-label>${creatorLabel(format)}</span><input name="artist" list="${listFor(format)}" value="${esc(start.artist)}" placeholder="Optional"></label>
          <label class="field" data-add-genre ${kindOf(format) === 'game' ? 'hidden' : ''}><span>Genre</span><input name="genre" list="dl-add-genre" value="${esc(start.genre)}" placeholder="Optional"></label>
          <label class="field"><span>Year</span><input name="year" inputmode="numeric" maxlength="4" value="${start.year ?? ''}" placeholder="Optional"></label>
        </div>
        ${datalist('dl-add-artist', 'artist', (i) => kindOf(i.format) !== 'game')}<datalist id="dl-add-console">${consolesHere.map((v) => `<option value="${esc(v)}">`).join('')}</datalist><div data-add-genres>${datalist('dl-add-genre', 'genre', genresFor(format))}</div>
        <label class="check-row"><input type="checkbox" name="wishlist" ${toWishlist ? 'checked' : ''}> Wishlist — I don’t own this yet</label>
        <div class="add-actions">
          <span class="added" aria-live="polite"></span>
          <button type="button" class="btn" data-another ${start.title ? '' : 'disabled'}>${scan ? 'Add & Scan Next' : 'Add Another'}</button>
          <button type="submit" class="btn primary" ${start.title ? '' : 'disabled'}>Add</button>
        </div>
      </form></div>
      <div class="gear" data-gear hidden></div>
      <div class="spot" data-spot ${scan ? 'hidden' : ''}></div>`,
    bind: (body) => {
      const page = body.querySelector('[data-adding]'), search = body.querySelector('[data-spot]');
      const form = body.querySelector('form');
      const title = form.elements.title;
      const buttons = form.querySelectorAll('[data-another], [type="submit"]');
      const have = form.querySelector('[data-have]');
      const scanned = !!form.querySelector('.scan-have'); // the barcode already told
      const now = form.querySelector('[data-gear-now]');
      const showTiles = () => {
        for (const b of form.querySelectorAll('[data-format]')) b.setAttribute('aria-checked', b.dataset.format === format && (!b.dataset.part || b.dataset.part === part));
        form.querySelector('[data-format-name]').textContent = formatName();
      };
      /** Under the formats: how the console or accessory will look, or the way to pick one. */
      const showGear = () => {
        let html = '';
        const one = pickedMatch();
        if (one) {
          const several = one.versions?.length > 1 && one.fields.format === format;
          html = `<div class="group"><button type="button" class="gear-picked" data-find>${foundPicture(one)}<span class="txt"><strong>${esc(one.fields.title)}</strong><span>${esc(aboutFound(one, { format: false }))}</span></span><span class="gear-change">Change</span></button>
            ${several ? `<button type="button" class="find-pressing" data-pressing><span>Which one is yours?</span><span>Several versions</span>${icon('chevronDown')}</button>` : ''}</div>`;
        } else if (isPlayed(format)) {
          const game = pickedGame();
          html = game ? `<div class="group"><button type="button" class="gear-picked" data-find>${boxHTML(game)}<span class="txt"><strong>${esc(game.title)}</strong><span>${esc(aboutGame(game))}</span></span><span class="gear-change">Change</span></button></div>` : '';
        } else if (format === 'gameHardware') {
          const drawn = title.value.trim() || any ? chosenGear(title.value, form.elements.artist.value, gearColor()) : null;
          if (drawn && drawn.kind !== 'other') {
            const is = partOf({ title: title.value, vinylColor: any });
            if (is !== part) { part = is; showTiles(); }
            const colors = hardwareColors(drawn);
            html = `<div class="group"><button type="button" class="gear-picked" data-pick-gear><span class="gear-pic"><img src="${hardwarePicture(drawn)}" alt=""></span><span class="txt"><strong>${esc(gearFor(drawn.kind, form.elements.artist.value)?.title)}</strong>${colors.length > 1 ? `<span>${esc(colors[drawn.color].name)}</span>` : ''}</span><span class="gear-change">Change</span></button>
              ${colors.length > 1 ? `<div class="swatches" role="group" aria-label="Color">${colors.map((c, i) => `<button type="button" data-gear-color="${esc(c.name)}" aria-label="${esc(c.name)}" title="${esc(c.name)}" aria-pressed="${i === drawn.color}"><i class="swatch" style="--c:${c.css}"></i></button>`).join('')}</div>` : ''}</div>`;
          } else html = `<button type="button" class="btn large gear-open" data-pick-gear>${part === 'accessory' ? 'Choose an Accessory…' : 'Choose a Console…'}</button>`;
        }
        if (now.html === html) return;
        const at = now.contains(document.activeElement) ? document.activeElement.dataset.gearColor : undefined;
        now.innerHTML = now.html = html;
        loadBoxes(now);
        watchPictures(now);
        if (at) now.querySelector(`[data-gear-color="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
      };
      let any = ''; // set when it's one without a drawing of its own, see GENERIC in hardware.js
      const gearColor = () => packHardwareColor({ vinylColor: any }, color);
      let filled = ''; // the console that came with a pick
      const details = form.querySelector('.scan-format');
      const showForm = () => { if (page.hidden) goToPage(body, page, true); };
      let filledIn = false; // by a pick
      /** What a pick filled in says nothing about the next one. */
      const clean = () => {
        if (!filledIn) return;
        filledIn = false;
        game = match = null;
        color = any = filled = filledGenre = '';
        for (const k of ['title', 'artist', 'year', 'genre']) form.elements[k].value = start[k] ?? '';
        setFormat(defaultFormat, 'console');
        sync();
      };
      const showPicked = () => {
        filledIn = true;
        showForm();
        sync();
        haptic();
        form.querySelector('[type="submit"]').focus({ preventScroll: true });
        body.scrollTop += now.getBoundingClientRect().top - body.getBoundingClientRect().top - 12; // past the formats, down to what was picked
      };
      const gearPicked = (entry) => {
        game = match = null;
        any = entry.any ?? '';
        title.value = any ? '' : entry.title; // its name is for you to say
        const { artist } = form.elements;
        if (entry.console) artist.value = filled = ownConsole(entry.console, store.items);
        else if (artist.value === filled) artist.value = ''; // the last one's console says nothing about this one
        part = entry.part;
        color = '';
        showTiles();
        showPicked();
        if (any) title.focus();
      };
      /** From the form, or right from the search. */
      const pickGear = (which = part) => openGear(body, which, {
        named: (name) => { setFormat('gameHardware', which); title.value = name; color = any = ''; game = match = null; sync(); title.focus(); },
        picked: (entry) => { setFormat('gameHardware', which); gearPicked(entry); },
        back: () => (page.hidden ? find.focus() : body.querySelector(`[data-part="${which}"]`)?.focus({ preventScroll: true })),
      });
      let game = null; // the one picked from the list of games
      /** That one, as long as the form still says so: a shorter or longer title is fine, another console isn't. */
      const pickedGame = () => {
        if (!game || !isPlayed(format) || form.elements.artist.value.trim() !== game.artist) return null;
        return stillCalled(game.title) ? game : null;
      };
      const stillCalled = (name) => {
        const typed = nameKey(title.value).split(' '), its = nameKey(name).split(' ');
        return !!title.value.trim() && (typed.every((w) => its.includes(w)) || its.every((w) => typed.includes(w)));
      };
      let match = null; // the record or film that was picked in the search
      const pickedMatch = () => (match && shelfOf(match.fields.format) === shelfOf(format) && stillCalled(match.fields.title) ? match : null);
      let filledGenre = '';
      const pickMatch = (found) => {
        match = withOwnNames(found);
        game = null;
        const { artist, year, genre } = form.elements, { fields } = match;
        setFormat(fields.format);
        title.value = fields.title;
        artist.value = fields.artist;
        year.value = fields.year ?? '';
        if (fields.genre || genre.value === filledGenre) genre.value = filledGenre = fields.genre;
        showPicked();
      };
      const pickPressing = () => openPressings(body, match, (one) => pickMatch({ ...one, versions: match.versions }));
      let byHand = !!scan; // whether the next one is typed in as well
      const find = makeFind(body, search, { artist: isPlayed(defaultFormat) ? start.artist : '', digital: defaultFormat === 'digitalGame', first: shelfOf(defaultFormat), back: scan && (() => goToPage(body, page, false)) }, {
        named: (typed, on) => {
          const { text: name, format: said } = readQuery(typed);
          clean();
          byHand = false;
          if (said) setFormat(said);
          else if (on !== 'all' && shelfOf(format) !== on) setFormat(usualFormats(on)[0]);
          title.value = name;
          details.open = !said;
          showForm();
          sync();
          title.focus({ preventScroll: true });
        },
        picked: (one) => {
          byHand = false;
          if (one.gear) { setFormat('gameHardware', one.gear.part); gearPicked(one.gear); return; }
          if (!one.game) { pickMatch(one); return; }
          setFormat(one.fields.format);
          match = null;
          game = one.game;
          title.value = game.title;
          form.elements.artist.value = game.artist;
          form.elements.year.value = game.year ?? '';
          showPicked();
        },
        act: (what) => {
          if (what === 'scan') { openScan(origin); return; }
          byHand = what === 'hand';
          if (!byHand) { pickGear(what); return; }
          clean();
          details.open = true;
          showForm();
          title.focus({ preventScroll: true });
        },
      });
      if (!scan) dressSheet(search);
      const toSearch = () => { goToPage(body, search, false); find.focus(); };
      page.querySelector('[data-gear-back]')?.addEventListener('click', toSearch);
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-find]')) toSearch();
        else if (e.target.closest('[data-pressing]')) pickPressing();
      });
      now.addEventListener('click', (e) => {
        const dab = e.target.closest('[data-gear-color]');
        if (dab) { color = dab.dataset.gearColor; sync(); haptic(); } else if (e.target.closest('[data-pick-gear]')) pickGear();
      });
      const sync = () => {
        buttons.forEach((b) => { b.disabled = !title.value.trim(); });
        showGear();
        const html = scanned ? '' : haveHTML({ title: title.value, artist: form.elements.artist.value, year: parseInt(form.elements.year.value, 10) || null, format });
        if (have.now !== html) have.innerHTML = have.now = html; // only news is read out
      };
      form.addEventListener('input', (e) => {
        if (e.target.name === 'year') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
        sync();
      });
      sync();
      form.addEventListener('click', (e) => {
        const open = e.target.closest('[data-open-item]'), more = e.target.closest('[data-add-copy]');
        if (open) openDetail(open.dataset.openItem, { fly: false });
        if (!more) return;
        const id = more.dataset.addCopy;
        more.disabled = true; // a second tap mustn't add another
        store.addCopy(id);
        haptic();
        openDetail(id, { fly: false });
        toast(`You now have ${quantity(store.get(id))} copies`);
      });
      const thumb = body.querySelector('.scan-found img');
      if (thumb) { thumb.onload = () => thumb.classList.add('loaded'); thumb.onerror = () => thumb.remove(); }
      const setFormat = (to, its = part) => {
        format = to;
        part = its;
        showTiles();
        details.open = false;
        body.querySelector('[data-artist-label]').textContent = creatorLabel(format);
        form.elements.artist.setAttribute('list', listFor(format));
        body.querySelector('[data-add-genre]').hidden = kindOf(format) === 'game';
        body.querySelector('[data-add-genres]').innerHTML = datalist('dl-add-genre', 'genre', genresFor(format));
      };
      body.querySelector('.formats').addEventListener('click', (e) => {
        const t = e.target.closest('[data-format]');
        if (!t) return;
        setFormat(t.dataset.format, t.dataset.part);
        sync();
        haptic();
        if (t.dataset.part && !scan) pickGear();
      });
      const add = async (keepOpen) => {
        if (!title.value.trim()) return;
        const one = pickedMatch(), exact = one?.fields.format === format ? one.fields : null;
        const item = newItem({
          ...(exact && { label: exact.label, catalogNumber: exact.catalogNumber, discogsID: exact.discogsID }),
          ...(scan && { barcode: scan.code, ...(found && { label: found.fields.label, catalogNumber: found.fields.catalogNumber, discogsID: found.fields.discogsID }) }),
          title: title.value.trim(),
          artist: form.elements.artist.value.trim(),
          genre: kindOf(format) === 'game' ? '' : form.elements.genre.value.trim(),
          year: parseInt(form.elements.year.value, 10) || null,
          format,
          ...(format === 'gameHardware' && { vinylColor: packHardwareColor({ vinylColor: any }, hardwareColors(chosenGear(title.value, form.elements.artist.value, any)).some((c) => c.name === color) ? color : '') }),
          isWishlist: form.elements.wishlist.checked,
        });
        buttons.forEach((b) => { b.disabled = true; }); // a second tap mustn't add it twice
        const front = pickedGame()?.front && frontCover(game);
        await store.add([item]);
        haptic();
        if (front) addCover(item.id, () => front);
        else if (one?.art) addCover(item.id, () => one.art);
        else if (one) addScannedCover(item.id, { cover: one.cover, fields: { discogsID: one.coverOf ?? one.fields.discogsID } });
        else if (found) addScannedCover(item.id, found);
        if (scan && keepOpen) {
          openScan(origin, `Added “${item.title}”`);
        } else if (keepOpen) {
          body.querySelector('.added').textContent = `✓ Added “${item.title}”`;
          title.value = '';
          form.elements.year.value = '';
          // Keep artist, genre & format: entering several by one artist is the common case.
          color = '';
          game = match = null;
          sync();
          if (byHand) (now.querySelector('[data-pick-gear]') ?? title).focus();
          else { clean(); body.querySelector('.added').textContent = ''; find.again(item.title); toSearch(); }
        } else {
          closeSheet();
          if (!state.query && inSection(item, state.section)) {
            requestAnimationFrame(() => {
              if (isWide()) select(item.id);
              $('collection').querySelector(`[data-id="${item.id}"]`)?.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
            });
          } else {
            toast(`Added “${item.title}”`);
          }
        }
      };
      form.addEventListener('submit', (e) => { e.preventDefault(); add(false); });
      form.querySelector('[data-another]').addEventListener('click', () => add(true));
      form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.altKey) { e.preventDefault(); add(true); } });
    },
  });
}

let turnPage = null; // ends the change of page that's still going on
/**
 * Puts one page of a sheet in place of another, `resize` giving the sheet its new size. Going `deeper`, the new page comes in from
 * the right with its pictures trailing one after the other; going back is only a short fade. Everything works right away.
 */
function changePage(body, from, to, deeper, resize) {
  turnPage?.();
  const el = $('sheet'), was = { w: el.offsetWidth, h: el.offsetHeight, page: from.offsetWidth, top: from.offsetTop - body.scrollTop };
  from.hidden = true;
  to.hidden = false;
  resize();
  if (reducedMotion.matches) { to.animate({ opacity: [0, 1] }, { duration: 150, easing: 'ease-out' }); return; }
  const easing = 'cubic-bezier(.2,0,0,1)', running = [], bed = document.createElement('div');
  const move = (what, frames, duration, delay = 0) => { const a = what.animate(frames, { duration, delay, easing, fill: 'backwards' }); running.push(a); return a; };
  let fade = null;
  const gone = () => { from.hidden = true; from.inert = false; from.classList.remove('leaving'); from.style.cssText = ''; fade?.cancel(); };
  if (el.offsetWidth >= was.w) { // the old page stays on top of the new one while it fades, unless it no longer fits
    from.hidden = false;
    from.inert = true;
    from.classList.add('leaving');
    from.style.cssText = `width:${was.page}px;margin-left:${-was.page / 2}px;top:${was.top}px`;
    fade = move(from, { opacity: [1, 0], ...(deeper && { translate: ['0', '-28px'] }) }, 130);
    fade.effect.updateTiming({ fill: 'both' }); // not back for a moment at the end
    fade.onfinish = gone;
  }
  move(to, { opacity: [0, 1], ...(deeper && { translate: ['36px', '0'] }) }, deeper ? 260 : 170);
  if (deeper) {
    const { bottom } = el.getBoundingClientRect(), seen = [...to.querySelectorAll('.gear-tile')].slice(0, 40).filter((one) => one.getBoundingClientRect().top < bottom);
    seen.forEach((one, i) => move(one, { opacity: [0, 1], translate: ['30px', '0'] }, 260, 30 + Math.min(i, 16) * 13));
  }
  // The sheet has its new size already; what shows of it grows or shrinks to that.
  const rested = () => { bed.remove(); el.classList.remove('resizing'); };
  if (was.w !== el.offsetWidth || was.h !== el.offsetHeight) {
    bed.className = 'sheet-bed';
    el.prepend(bed);
    el.classList.add('resizing');
    move(bed, { scale: [`${was.w / el.offsetWidth} ${was.h / el.offsetHeight}`, '1 1'] }, deeper ? 260 : 170).onfinish = rested;
  }
  turnPage = () => { turnPage = null; for (const a of running) a.cancel(); gone(); rested(); };
}

/**
 * Shows the consoles or accessories to pick from in place of the form in `body`, which keeps what's in it.
 * picked(entry) gets the one that was picked, see gear.js; named(text) what was searched for when it isn't among them.
 */
function openGear(body, part, { picked, named, back }) {
  turnPage?.();
  const form = body.querySelector('[data-adding]'), gear = body.querySelector('[data-gear]'), came = [...body.children].find((page) => !page.hidden);
  gear.className = 'gear drawings';
  const what = part === 'accessory' ? 'accessories' : 'consoles';
  gear.innerHTML = `<div class="gear-head"><div class="sheet-head"><button type="button" class="btn link-btn" data-gear-back style="justify-content:flex-start;background:none">Back</button><h2>${part === 'accessory' ? 'Choose an Accessory' : 'Choose a Console'}</h2><span class="spacer"></span></div>
      <label class="search"><span class="search-icon">${icon('search')}</span><input type="search" placeholder="Search ${what}" autocomplete="off" enterkeyhint="search" aria-label="Search ${what}"></label></div>
    <div data-gear-list></div>`;
  const input = gear.querySelector('input'), list = gear.querySelector('[data-gear-list]');
  const had = new Map(); // how many of each you have
  const entries = new Map([...findGear('console'), ...findGear('accessory')].flatMap((g) => g.entries).map((e) => [e.title, e]));
  // Drawn as they come near: all of them at once takes a phone over a second.
  const near = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) if (isIntersecting) {
      near.unobserve(target);
      const e = entries.get(target.dataset.gearTitle);
      target.querySelector('img').src = hardwarePicture(chosenGear(e.title, e.console, ''));
    }
  }, { root: body, rootMargin: '250px' });
  const show = () => {
    const query = input.value.trim(), groups = findGear(part, query);
    list.innerHTML = `${groups.map((g) => `<section><h3>${esc(g.heading)}</h3><div class="gear-grid">${g.entries.map((e) => {
      if (!had.has(e)) had.set(e, countOf(likeIt({ title: e.title, artist: e.console }, store.items)));
      const n = had.get(e);
      return `<button type="button" class="gear-tile" data-gear-title="${esc(e.title)}"><span class="gear-pic"><img alt="" decoding="async"></span><span class="name">${esc(e.title)}</span>${n ? `<span class="own">${n > 1 ? `You have ${n}` : 'You have it'}</span>` : ''}</button>`;
    }).join('')}</div></section>`).join('')}
      <div class="gear-none"><p>${groups.length ? 'Not here?' : `Nothing here fits “${esc(query)}”.`}</p><button type="button" class="btn" data-gear-name>${query ? `Add “${esc(query)}” by Name` : 'Type the Name'}</button></div>`;
    near.disconnect();
    for (const one of list.querySelectorAll('.gear-tile')) near.observe(one);
  };
  show();
  input.addEventListener('input', () => { show(); body.scrollTop = 0; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) list.querySelector('.gear-tile, [data-gear-name]')?.click(); } });
  gear.onclick = (e) => {
    const one = e.target.closest('[data-gear-title]');
    if (one) { goToPage(body, form, came !== form); picked(entries.get(one.dataset.gearTitle)); }
    else if (e.target.closest('[data-gear-name]')) { goToPage(body, form, came !== form); named(input.value.trim()); }
    else if (e.target.closest('[data-gear-back]')) { goToPage(body, came, false); back(); }
  };
  goToPage(body, gear, true);
  if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true }); else $('sheet').focus({ preventScroll: true }); // no keyboard over the pictures
}

const aboutGame = ({ artist, year, maker }) => [artist, year, maker].filter(Boolean).join(' · ');
const boxHTML = ({ front }) => `<span class="game-box" ${front ? `data-front="${esc(front)}"` : ''}>${icon('gamepad')}</span>`;

const boxThumbs = new Map(); // a picture's name -> object URL of a small copy, or null when there's none to be had
let boxQueue = [], boxesLoading = 0;
/** Puts the pictures in, a few at a time: they're large scans, often several MB, so only small copies of them are kept. */
function loadBoxes(root, near = null) {
  for (const box of root.querySelectorAll('[data-front]')) {
    if (boxThumbs.has(box.dataset.front)) showBox(box);
    else if (near) near.observe(box);
    else boxQueue.push(box);
  }
  nextBox();
}
function showBox(box) {
  const url = boxThumbs.get(box.dataset.front);
  if (url) box.innerHTML = `<img src="${url}" alt="">`;
}
async function nextBox() {
  while (boxesLoading < 3) {
    boxQueue = boxQueue.filter((box) => box.isConnected); // not those of an earlier search
    const box = boxQueue.shift();
    if (!box) return;
    const { front } = box.dataset;
    if (boxThumbs.has(front)) { showBox(box); continue; }
    boxesLoading++;
    downloadCover(frontCover({ front })).then((blob) => downscaleImage(blob, 200)).then((small) => URL.createObjectURL(small), () => null).then((url) => {
      boxesLoading--;
      boxThumbs.set(front, url);
      for (const one of document.querySelectorAll(`[data-front="${CSS.escape(front)}"]`)) showBox(one);
      nextBox();
    });
  }
}

/** The formats of a shelf, those you have most of first. */
const usualFormats = (shelf) => {
  const n = (f) => store.items.filter((i) => i.format === f).length, order = shelf === 'video' ? ['dvd', 'bluRay', 'uhd', 'vhs', 'laserDisc', 'hdDVD', 'betamax'] : formatsOf(shelf);
  return order.map((f) => [f, n(f)]).sort((a, b) => b[1] - a[1]).map(([f]) => f);
};
const foundPicture = (m) => (m.game ? boxHTML(m.game) : m.gear ? `<span class="game-box drawn" data-draw="${esc(m.gear.title)}" data-for="${esc(m.gear.console ?? '')}"></span>`
  : `<span class="game-box">${icon(FORMATS[m.fields.format]?.icon ?? (m.source === 'Wikipedia' ? 'play' : 'disc'))}${m.thumb ? `<img class="web" src="${esc(m.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`);
/** One line about something that was found: '1977 · Fleetwood Mac · Vinyl'. */
function aboutFound(m, { format = true } = {}) {
  if (m.game) return aboutGame(m.game);
  if (m.gear) return [m.fields.artist, PARTS[m.gear.part]].filter(Boolean).join(' · ');
  const { artist, year } = m.fields, name = FORMATS[m.fields.format]?.name;
  return [m.source === 'Wikipedia' && (m.series ? 'TV series' : 'Film'), artist, format && name, year, m.source === 'Discogs' && m.fields.label].filter(Boolean).join(' · ');
}
/** Pictures from the web show once they're there, or not at all. */
function watchPictures(root) {
  for (const img of root.querySelectorAll('img.web:not(.loaded)')) {
    const done = () => img.classList.add('loaded');
    if (img.complete && img.naturalWidth) { done(); continue; }
    img.onload = done;
    img.onerror = () => img.remove();
  }
}
function haveFound({ fields, gear }) {
  if (gear) { const n = countOf(likeIt(fields, store.items)); return n > 1 ? `You have ${n}` : n ? 'You have it' : ''; }
  const { same, other, wanted } = alreadyHere({ ...fields, format: fields.format ?? 'dvd' }, store.items);
  if (fields.format && same.length) return 'You have it';
  const [owned] = [...same, ...other];
  return owned ? `You have it as ${FORMATS[owned.format].name}` : wanted.length ? 'On your wishlist' : '';
}

/** Shows another page of the sheet that adds things: the search, the form, or what's picked from. Each comes back scrolled as it was left. */
function goToPage(body, to, deeper) {
  turnPage?.();
  const from = [...body.children].find((page) => !page.hidden);
  from.scrolled = body.scrollTop;
  changePage(body, from, to, deeper, () => {
    dressSheet(to);
    if (sheet.mode === 'sheet') sheet.height = $('sheet').offsetHeight;
    body.scrollTop = deeper ? 0 : to.scrolled ?? 0;
  });
}
function dressSheet(page) {
  const el = $('sheet');
  el.classList.toggle('finding', page.matches('.spot'));
  el.classList.toggle('tall', !page.matches('[data-adding]'));
  el.classList.toggle('wide', page.matches('.drawings'));
  el.setAttribute('aria-label', page.querySelector('h2').textContent);
}

/** Puts a page with `title` in place of the form in `body`. Gives [the page, a function that goes back]. */
function turnTo(body, title, html) {
  const form = body.querySelector('[data-adding]'), page = body.querySelector('[data-gear]');
  page.className = 'gear games';
  page.innerHTML = html(`<div class="sheet-head"><button type="button" class="btn link-btn" data-gear-back style="justify-content:flex-start;background:none">Back</button><h2>${title}</h2><span class="spacer"></span></div>`);
  goToPage(body, page, true);
  return [page, () => { page.onclick = null; goToPage(body, form, false); }];
}

/** The versions of an album to choose the exact one from. */
function openPressings(body, { versions }, picked) {
  const [page, back] = turnTo(body, 'Which One Is Yours?', (head) => `<div class="gear-head">${head}<label class="search"><span class="search-icon">${icon('search')}</span><input type="search" placeholder="Number, year, label or country" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Number, year, label or country"></label></div>
    <div data-versions>${versions.map((v, i) => `<button type="button" class="game-row" data-n="${i}">${foundPicture(v)}<span class="txt"><strong>${esc([v.fields.year, v.fields.label].filter(Boolean).join(' · ') || v.fields.title)}</strong><span>${esc(v.fields.catalogNumber)}</span><span>${esc(v.detail.split(' · ').filter((d) => ![String(v.fields.year), v.fields.label, v.fields.catalogNumber].includes(d)).join(' · '))}</span></span></button>`).join('')}</div>
    <div class="gear-none"><p>Not here? Go back and add it as it is, or scan its barcode.</p></div>`);
  watchPictures(page);
  const input = page.querySelector('input'), rows = [...page.querySelectorAll('[data-n]')];
  input.addEventListener('input', () => {
    const typed = nameKey(input.value), tight = (t) => t.replace(/ /g, '');
    rows.forEach((row, i) => { const has = nameKey(versions[i].detail); row.hidden = !!typed && !tight(has).includes(tight(typed)) && !typed.split(' ').every((w) => has.split(' ').some((h) => h.startsWith(w))); });
    body.scrollTop = 0;
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
  page.onclick = (e) => {
    const row = e.target.closest('[data-n]');
    if (row) { back(); picked(versions[row.dataset.n]); }
    else if (e.target.closest('[data-gear-back]')) { back(); body.querySelector('[data-pressing]')?.focus({ preventScroll: true }); }
  };
  $('sheet').focus({ preventScroll: true });
}

/**
 * The search for everything there is to add, as a page of the sheet: one large field, and below it what fits, see find.js. `first` is the shelf that
 * leads when several fit as well, `artist` the console to begin with. picked(found) gets the one that was picked, always with a format; named(text, shelf)
 * what was searched for when it isn't among them; act(what) 'scan', 'console', 'accessory' or 'hand'.
 */
function makeFind(body, page, { artist, digital, first, back }, { picked, named, act }) {
  let shelf = 'all';
  const keys = matchMedia('(hover: hover)').matches; // with a keyboard the best one is picked out, and Enter takes it
  const shelves = Object.keys(SHELVES).filter(canSearch);
  const groups = consoleChoices(store.suggestions('artist', (i) => isPlayed(i.format)), artist);
  page.innerHTML = `<h2 class="visually-hidden">Add to Collection</h2>
    <div class="spot-bar">
      ${back ? `<button type="button" class="btn link-btn" data-gear-back>Back</button>` : ''}
      <label><span class="search-icon">${icon('search')}</span><input type="search" placeholder="Add anything" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search music, films, games and hardware to add"></label>
      ${back ? '' : '<button type="button" class="btn link-btn spot-cancel" data-close>Cancel</button>'}
    </div>
    <div class="spot-filter" hidden><div class="shelves" role="group" aria-label="What to search">${['all', ...shelves].map((s) => `<button type="button" data-shelf="${s}">${SHELVES[s] ?? 'All'}</button>`).join('')}</div>
      <label class="game-console"><span>Console</span><select><option value="">All Consoles</option>${groups.map(([name, consoles]) => `<optgroup label="${name}">${consoles.map((c) => `<option value="${esc(c)}" ${c === artist ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
    <div class="spot-start">
      ${back ? '' : `<button type="button" class="btn" data-act="scan">${icon('barcode')}Scan Barcode</button>`}
      <button type="button" class="btn" data-act="console">${icon('console')}Console</button>
      <button type="button" class="btn" data-act="accessory">${icon('joystick')}Accessory</button>
      <button type="button" class="btn link-btn" data-act="hand">Add by Hand</button>
    </div>
    <p class="spot-added" role="status"></p>
    <div class="spot-list" hidden><div data-found></div><div data-foot></div></div><p class="visually-hidden" role="status" data-count></p>`;
  const [input, only, scroller, start, filter, added] = ['input', 'select', '.spot-list', '.spot-start', '.spot-filter', '.spot-added'].map((s) => page.querySelector(s));
  const [list, foot, count] = ['found', 'foot', 'count'].map((k) => page.querySelector(`[data-${k}]`));
  const known = new Map(); // what a shelf had for a search, or is still looking up
  let found = {}, waiting = new Set(), failed = new Set(), later = false, shown = [], fresh = false, typing = false, turn = 0, timer = 0, settle = 0, asking = Promise.resolve();
  const near = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) if (isIntersecting) {
      near.unobserve(target);
      if (target.dataset.front) boxQueue.push(target);
      else target.innerHTML = `<img src="${hardwarePicture(chosenGear(target.dataset.draw, target.dataset.for, ''))}" alt="">`;
    }
    nextBox();
  }, { root: scroller, rootMargin: '80px' });
  const query = () => input.value.trim();

  /** Lets the panel grow or shrink to what `change` makes of it, from wherever it is. */
  let growing = null;
  const grow = (change) => {
    const el = $('sheet'), able = sheet.mode === 'dialog' && !page.hidden && !page.matches('.leaving') && !reducedMotion.matches, was = el.offsetHeight;
    change();
    growing?.cancel();
    growing = null;
    if (able && el.offsetHeight !== was) growing = el.animate({ height: [`${was}px`, `${el.offsetHeight}px`] }, { duration: 180, easing: 'cubic-bezier(.2,0,0,1)' });
  };

  const choices = () => [...page.querySelectorAll('.spot-list :is(.game-row, .find-more, .gear-none .btn)')];
  const active = () => page.querySelector('.active');
  const point = (to) => {
    active()?.classList.remove('active');
    if (!to || !keys) { input.removeAttribute('aria-activedescendant'); return; }
    to.classList.add('active');
    to.id ||= `spot-${newID()}`;
    input.setAttribute('aria-activedescendant', to.id);
    to.scrollIntoView({ block: 'nearest' });
    if (to === choices()[0]) scroller.scrollTop = 0; // with the heading above it
  };

  const row = (m, s, i) => {
    const have = haveFound(m), key = `${s}:${i}`;
    return `<button type="button" class="game-row" tabindex="${keys ? -1 : 0}" data-found-at="${key}" ${m.fields.format ? '' : 'aria-expanded="false"'}>${foundPicture(m)}<span class="txt"><strong>${esc(m.fields.title)}</strong><span>${esc(aboutFound(m))}</span>${have ? `<span class="own">${have}</span>` : ''}</span><kbd aria-hidden="true">↩</kbd></button>`;
  };
  const section = (s) => {
    const all = found[s].slice(0, 40), few = shelf === 'all' ? all.slice(0, 4) : all;
    return `<section>${shelf === 'all' ? `<h3>${SHELVES[s]}</h3>` : ''}${few.map((m, i) => row(m, s, i)).join('')}
      ${few.length < all.length ? `<button type="button" class="btn link-btn find-more" data-shelf="${s}">More ${SHELVES[s]}</button>` : ''}</section>`;
  };
  const showFoot = () => {
    const parts = [];
    if (later) parts.push(`<p><span class="spinner" aria-hidden="true"></span></p><p>Getting the list of games. This takes a minute or two, but only the first time.</p>`);
    else if (waiting.size) parts.push('<p><span class="spinner" aria-label="Searching"></span></p>');
    if (failed.size) parts.push(`<p>Couldn’t search ${[...failed].map((s) => (s === 'video' ? 'films' : SHELVES[s].toLowerCase())).join(' and ')} just now.</p><button type="button" class="btn" data-again>Try Again</button>`);
    if (!waiting.size) {
      if (!failed.size && !later) parts.push(`<p>${shown.length ? 'Not here?' : `Nothing found for “${esc(query())}”${shelf === 'game' && only.value ? ` on ${esc(only.value)}` : ''}.`}</p>`);
      if (!shown.length && shelf === 'game' && only.value) parts.push('<button type="button" class="btn" data-every-console>Search All Consoles</button>');
      if (!shown.length && shelf !== 'all') parts.push('<button type="button" class="btn" data-shelf="all">Search Everything</button>');
      parts.push(`<button type="button" class="btn" data-gear-name>Add “${esc(query())}” by Hand</button>`);
    }
    foot.innerHTML = `<div class="gear-none">${parts.join('')}</div>`;
  };
  /** What's there already stays where it is, so nothing moves under a finger: what comes in later goes below. */
  const show = () => grow(() => {
    clearTimeout(settle);
    typing = false;
    const order = shelf === 'all' ? ranked(found, query(), first) : found[shelf]?.length ? [shelf] : [];
    if (fresh) { list.innerHTML = ''; near.disconnect(); shown = []; fresh = false; scroller.scrollTop = 0; }
    scroller.hidden = false;
    for (const s of order.filter((one) => !shown.includes(one))) {
      list.insertAdjacentHTML('beforeend', section(s));
      const its = list.lastElementChild;
      loadBoxes(its, near);
      for (const pic of its.querySelectorAll('[data-draw]')) near.observe(pic);
      watchPictures(its);
      shown.push(s);
    }
    list.classList.remove('old');
    showFoot();
    if (!active() && (shown.length || !waiting.size)) point(choices()[0]);
    if (!waiting.size) count.textContent = shown.length ? shown.map((s) => `${SHELVES[s]}: ${found[s].length}`).join(', ') : 'Nothing found';
  });
  const ask = async (s, mine) => {
    const key = `${s}|${s === 'game' ? only.value : ''}|${query()}`;
    if (!known.has(key)) {
      const before = asking, text = query(), options = { console: s === 'game' ? only.value : '', items: store.items, digital };
      // Discogs is asked about one thing at a time, and not anymore when you've typed on meanwhile.
      const answer = (async () => {
        if (s === 'music') { await before; if (mine !== turn) throw new Error('old'); }
        return searchShelf(s, text, options);
      })();
      if (s === 'music') asking = answer.catch(() => {});
      known.set(key, answer);
      answer.then((a) => { if (a === 'later') known.delete(key); }, () => known.delete(key));
    }
    return known.get(key);
  };
  const look = (some = null) => {
    const mine = some ? turn : ++turn, empty = query().length < 2;
    clearTimeout(timer);
    clearTimeout(settle);
    if (empty || filter.hidden) grow(() => {
      start.hidden = !empty;
      filter.hidden = empty;
      if (!empty) { added.textContent = ''; return; }
      typing = later = false;
      waiting.clear(); failed.clear(); found = {}; shown = []; list.innerHTML = foot.innerHTML = '';
      scroller.hidden = true;
      point(null);
    });
    if (empty) return;
    const wanted = some ?? (shelf === 'all' ? shelves : [shelf]);
    if (!some) { found = {}; waiting = new Set(); failed = new Set(); later = false; fresh = true; list.classList.add('old'); }
    for (const s of wanted) { waiting.add(s); failed.delete(s); }
    settle = setTimeout(show, 900); // the quick ones wait this long for the others, to come in the best order
    for (const s of wanted) {
      ask(s, mine).then((a) => {
        if (mine !== turn) return;
        waiting.delete(s);
        if (s === 'game') later = a === 'later';
        if (a !== 'later') { found[s] = a; return; }
        timer = setTimeout(() => { if (page.isConnected && mine === turn) look(['game']); }, 4000);
      }, () => { if (mine === turn) { waiting.delete(s); failed.add(s); } }).then(() => { if (mine === turn && (!waiting.size || !fresh)) show(); });
    }
  };
  /** An album can still need looking up in the format you have; a second tap on something else goes first. */
  const choose = async (m, as, button) => {
    let one = { ...m, fields: { ...m.fields, format: as } };
    if (m.master) {
      const mine = ++turn;
      waiting.clear();
      clearTimeout(settle);
      for (const b of list.querySelectorAll('[aria-busy]')) b.removeAttribute('aria-busy');
      button.setAttribute('aria-busy', 'true');
      one = await versionsOf(m, as);
      button.removeAttribute('aria-busy');
      if (mine !== turn || !page.isConnected || page.hidden) return;
      showFoot();
    }
    picked(one);
  };
  const fold = () => { for (const other of list.querySelectorAll('[aria-expanded="true"]')) { other.setAttribute('aria-expanded', 'false'); other.nextElementSibling.remove(); } };
  const goTo = (s) => {
    shelf = s;
    for (const b of page.querySelectorAll('.shelves [data-shelf]')) b.setAttribute('aria-pressed', b.dataset.shelf === s);
    page.querySelector('.game-console').hidden = s !== 'game';
    look();
  };
  input.addEventListener('input', () => { turn++; typing = true; clearTimeout(timer); clearTimeout(settle); timer = setTimeout(look, query().length < 2 ? 0 : 320); });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (query().length < 2) return;
      if (typing) { look(); typing = false; } else if (!fresh) active()?.click();
      if (!keys) input.blur();
    } else if (e.key === 'Escape' && input.value) { // like Spotlight: first the text goes, then the panel
      e.preventDefault();
      e.stopPropagation();
      input.value = '';
      look();
    } else if (keys && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const all = choices(), at = all.indexOf(active());
      if (all.length) point(all[Math.max(0, Math.min(all.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]);
    }
  });
  // Between the formats with the arrow keys; up, or Escape, goes back to the field.
  list.addEventListener('keydown', (e) => {
    const one = e.target.closest('[data-as]');
    if (!one) return;
    const to = { ArrowRight: one.nextElementSibling, ArrowDown: one.nextElementSibling, ArrowLeft: one.previousElementSibling }[e.key];
    if (to) to.focus();
    else if (e.key === 'ArrowUp' || e.key === 'Escape') { input.focus({ preventScroll: true }); grow(fold); } else if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    e.stopPropagation();
  });
  only.addEventListener('change', () => look());
  page.onclick = (e) => {
    const at = e.target.closest('[data-found-at]'), as = e.target.closest('[data-as]'), to = e.target.closest('[data-shelf]'), does = e.target.closest('[data-act]');
    if (at) {
      const [s, i] = at.dataset.foundAt.split(':'), m = found[s][i];
      point(at);
      if (m.fields.format) { choose(m, m.fields.format, at); return; }
      const open = at.getAttribute('aria-expanded') === 'true';
      grow(() => {
        fold();
        if (open) return;
        at.setAttribute('aria-expanded', 'true');
        at.insertAdjacentHTML('afterend', `<div class="find-formats" role="group" aria-label="Which format do you have?">${usualFormats(s).map((f) => `<button type="button" class="btn" data-as="${f}" data-of="${s}:${i}">${FORMATS[f].name}</button>`).join('')}</div>`);
      });
      if (open) return;
      at.nextElementSibling.scrollIntoView({ block: 'nearest' });
      if (keys) at.nextElementSibling.firstElementChild.focus({ preventScroll: true });
    } else if (as) {
      const [s, i] = as.dataset.of.split(':');
      choose(found[s][i], as.dataset.as, as);
    } else if (to) { goTo(to.dataset.shelf); if (keys) input.focus({ preventScroll: true }); }
    else if (does) act(does.dataset.act);
    else if (e.target.closest('[data-gear-name]')) named(query(), shelf);
    else if (e.target.closest('[data-every-console]')) { only.value = ''; look(); }
    else if (e.target.closest('[data-again]')) look([...failed]);
    else if (e.target.closest('[data-gear-back]')) back();
  };
  goTo('all');
  const focus = () => { input.focus({ preventScroll: true }); input.select(); };
  return {
    focus,
    /** Ready for the next one. */
    again(name) { input.value = ''; goTo('all'); added.textContent = `✓ Added “${name}”`; },
  };
}

/** Says so when what's being typed is here already. Several versions are only counted: which one to add to isn't clear. */
function haveHTML(typed) {
  const { same, other, wanted } = alreadyHere(typed, store.items);
  const like = typed.format === 'gameHardware' && !same.length ? likeIt(typed, store.items) : []; // the same thing by another name or in another color
  const [item] = [...same, ...like, ...other, ...wanted];
  if (!item) return '';
  const n = same.reduce((sum, i) => sum + quantity(i), 0);
  const text = like.length ? (countOf(like) > 1 ? `You already have ${countOf(like)} like this.` : 'You already have one like this.') : n > 1 ? `You already have ${n} of these.` : n ? 'You already have this.' : other.length ? `You have this as ${FORMATS[item.format].name}.` : 'This is on your wishlist.';
  return `<div class="have-note"><span><strong>${text}</strong><small>${esc([displayTitle(item), item.artist, item.year].filter(Boolean).join(' · '))}</small></span>
    <span class="scan-have-actions"><button type="button" class="btn" data-open-item="${esc(item.id)}">Open It</button>${same.length + like.length === 1 && !isDigital(item.format) ? `<button type="button" class="btn" data-add-copy="${esc(item.id)}">Add a Copy</button>` : ''}</span></div>`;
}

// ============ Scan a barcode ============

function scannedHTML({ code, match, trouble }) {
  const same = store.items.filter((i) => barcodeKey(i.barcode) === barcodeKey(code) || (match?.fields.discogsID && i.discogsID === match.fields.discogsID));
  const have = same.find((i) => !i.isWishlist) ?? same[0];
  const f = FORMATS[match?.fields.format] ?? FORMATS.other;
  return `<div class="scan-found">
      ${match ? `<span class="scan-thumb" style="--tint:${f.tint}">${icon(f.icon)}${match.thumb ? `<img src="${esc(match.thumb)}" alt="" referrerpolicy="no-referrer">` : ''}</span>` : ''}
      <div><strong>${match ? `Found on ${esc(match.source)}` : trouble.length ? 'Couldn’t look it up' : 'No match found'}</strong>
        <span>${match ? esc(match.detail) : `${trouble.length ? `${esc(trouble.join(' '))} ` : ''}Fill in the details and Crate keeps the barcode with them.`}</span>
        <span class="scan-code">${esc(code)}</span></div>
    </div>
    ${have ? `<div class="scan-have" role="status"><span>${have.isWishlist ? 'This is on your wishlist.' : quantity(have) > 1 ? `You already have ${quantity(have)} of these.` : 'You already have this.'}</span><span class="scan-have-actions"><button type="button" class="btn" data-open-item="${esc(have.id)}">Open It</button>${have.isWishlist ? '' : `<button type="button" class="btn" data-add-copy="${esc(have.id)}">Add a Copy</button>`}</span></div>` : ''}`;
}

/** The cover of exactly this release. Films and games have several to choose from, so those wait for Find Cover Art. */
function addScannedCover(id, { cover, fields }) {
  const url = `https://coverartarchive.org/release/${cover}/front`;
  return addCover(id, async () => (fields.discogsID ? (await discogs.covers(fields.discogsID))[0] : cover ? { full: `${url}-1200`, thumb: `${url}-500` } : null));
}

/** Gives a new item the cover that `find` comes up with. */
async function addCover(id, find) {
  try {
    const c = await find();
    if (!c) return;
    const blob = await downscaleImage(await downloadCover(c));
    if (!store.get(id) || store.get(id).hasArtwork) return; // removed or given a cover meanwhile
    await store.setArtwork(id, blob);
    refreshDetailCover(id);
    refreshItem(id);
  } catch { /* Find Missing Cover Art… can still get it */ }
}

const CAMERA_TROUBLE = {
  NotAllowedError: 'Crate isn’t allowed to use the camera. Allow it in your browser’s settings for this site, or use one of these.',
  InsecureError: 'The camera only works when Crate is opened with an https address. You can still use one of these.',
  NotFoundError: 'No camera found. You can still use one of these.',
};

function openScan(origin, done = '') {
  let camera = null, open = true, turn = 0, view, status, results, controls;
  const stop = () => { turn++; camera?.stop(); camera = null; };

  async function start() {
    stop();
    const mine = turn;
    results.innerHTML = '';
    view.hidden = controls.hidden = false;
    view.dataset.state = 'starting';
    status.textContent = done || 'Point the camera at the barcode.';
    try {
      const started = await startCamera(view.querySelector('video'), (code) => { haptic(); look(code); });
      if (mine !== turn || !open) { started.stop(); return; }
      camera = started;
      view.dataset.state = 'on';
    } catch (e) {
      if (mine !== turn || !open) return;
      view.hidden = true;
      status.textContent = [done, CAMERA_TROUBLE[e.name] ?? 'The camera didn’t start. You can still use one of these.'].filter(Boolean).join('. ');
    }
  }

  async function look(code) {
    const mine = ++turn;
    done = '';
    view.dataset.state = 'found';
    view.querySelector('video').pause();
    status.innerHTML = `<span class="spinner" aria-hidden="true"></span>Looking up ${esc(code)}…`;
    controls.hidden = true;
    const { matches, trouble } = await lookUpBarcode(code);
    if (mine !== turn || !open) return;
    const add = (match) => openAdd(origin, { code, trouble, match: match && withOwnNames(match) });
    if (matches.length < 2) { add(matches[0]); return; }
    camera?.stop();
    camera = null;
    view.hidden = true;
    status.textContent = `${plural(matches.length, 'release')} with this barcode. Which one is yours?`;
    results.innerHTML = `<div class="group scan-list">${matches.map((m, n) => {
      const f = FORMATS[m.fields.format] ?? FORMATS.other;
      return `<button type="button" class="scan-row" data-n="${n}"><span class="scan-thumb" style="--tint:${f.tint}">${icon(f.icon)}${m.thumb ? `<img src="${esc(m.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>
        <span class="txt"><strong>${esc(m.fields.artist ? `${m.fields.artist} – ${m.fields.title}` : m.fields.title)}</strong><span>${esc(m.detail)}</span></span></button>`;
    }).join('')}</div><button type="button" class="btn scan-again">Scan Again</button>`;
    for (const img of results.querySelectorAll('img')) { img.onload = () => img.classList.add('loaded'); img.onerror = () => img.remove(); }
    results.onclick = (e) => {
      const row = e.target.closest('[data-n]');
      if (row) add(matches[row.dataset.n]);
      else if (e.target.closest('.scan-again')) start();
    };
  }

  // Leaving the app turns the camera off; coming back turns it on again.
  const onVisibility = () => {
    if (view.hidden || view.dataset.state === 'found') return;
    if (document.hidden) stop(); else start();
  };

  openSheet({
    origin,
    still: true,
    onClose: () => { open = false; stop(); document.removeEventListener('visibilitychange', onVisibility); },
    html: `<div class="sheet-head"><button class="btn link-btn" data-close style="justify-content:flex-start;background:none">${done ? 'Done' : 'Cancel'}</button><h2>Scan Barcode</h2><span class="spacer"></span></div>
      <div class="scan">
        <div class="scan-view" data-state="starting"><video playsinline muted aria-label="Camera"></video><span class="scan-frame" aria-hidden="true">${icon('check')}</span></div>
        <p class="scan-status" role="status"></p>
        <div data-results></div>
        <div data-controls>
          <form class="group"><label class="field"><span>Number</span><input name="code" inputmode="numeric" autocomplete="off" enterkeyhint="search" placeholder="Type it instead"></label></form>
          <label class="btn large scan-photo">${icon('photo')}Use a Photo<input type="file" accept="image/*" class="visually-hidden"></label>
        </div>
      </div>`,
    bind: (body) => {
      [view, status, results, controls] = ['.scan-view', '.scan-status', '[data-results]', '[data-controls]'].map((s) => body.querySelector(s));
      body.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const code = tidyBarcode(e.target.elements.code.value.replace(/\D/g, ''));
        if (!validBarcode(code)) { status.textContent = 'That number doesn’t add up. Check it against the package: it has 8, 12 or 13 digits.'; return; }
        e.target.elements.code.blur();
        look(code);
      });
      body.querySelector('input[type="file"]').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        status.textContent = 'Reading the photo…';
        const code = await readPhoto(file).catch(() => null);
        e.target.value = '';
        if (!open) return;
        if (code) look(code); else status.textContent = 'No barcode found in that photo. Try one with the barcode closer and sharp.';
      });
      document.addEventListener('visibilitychange', onVisibility);
      start();
    },
  });
}

/** Fits a match to how this collection names things: its consoles, and its genres when Discogs' match one. */
function withOwnNames(match) {
  const fields = { ...match.fields };
  if (FORMATS[fields.format]?.game && fields.artist) fields.artist = ownConsole(fields.artist, store.items);
  const mine = store.suggestions('genre', (i) => kindOf(i.format) === 'music');
  fields.genre = mine.find((g) => match.genres.some((m) => sameName(m, g))) ?? (mine.length ? '' : match.genres[0] ?? '');
  return { ...match, fields };
}

// ============ Menus ============

let menuTrigger = null;
let menuAtPointer = false; // opened by a right-click or a long press, rather than from a button

/** Opens below the button that was used, or at a point: {x, y}. */
function openMenu(trigger, items, at) {
  if (menuTrigger === trigger && !at) { closeMenu(); return; }
  closeMenu();
  const menu = $('menu');
  menu.innerHTML = items.map((it) => {
    if (it === '-') return '<div class="menu-sep" role="separator"></div>';
    if (it.label) return `<div class="menu-label">${esc(it.label)}</div>`;
    if (it.note) return `<div class="menu-note">${esc(it.note)}</div>`;
    return `<button class="menu-item ${it.danger ? 'danger' : ''}" role="menuitem" data-key="${esc(it.key)}">
      ${it.icon ? icon(it.icon) : ''}<span>${esc(it.text)}</span>${it.keys ? `<kbd aria-hidden="true">${it.keys}</kbd>` : ''}${it.checked ? `<span class="tick">${icon('check')}</span>` : ''}</button>`;
  }).join('');
  menu.hidden = false;
  const r = trigger.getBoundingClientRect();
  const w = menu.offsetWidth, h = menu.offsetHeight;
  const bottom = at ? at.y : r.bottom + 6;
  const left = Math.max(8, Math.min(at ? at.x : r.right - w, innerWidth - w - 8));
  const below = bottom + h < innerHeight - 8;
  const top = below ? bottom : Math.max(8, (at ? at.y : r.top - 6) - h);
  Object.assign(menu.style, { left: `${left}px`, top: `${top}px` });
  // Scale out of the button that opened it.
  menu.style.setProperty('--origin', `${(at ? at.x : r.left + r.width / 2) - left}px ${below ? 0 : h}px`);
  if (!reducedMotion.matches) {
    menu.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 180, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  menuTrigger = trigger;
  menuAtPointer = !!at;
  if (at) trigger.classList.add('menu-target'); else trigger.setAttribute('aria-expanded', 'true');
  menu.onclick = (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    if (!key) return;
    closeMenu();
    items.find((i) => i.key === key)?.run();
  };
  menu.querySelector('.menu-item')?.focus({ preventScroll: true });
}

function closeMenu() {
  if (!menuTrigger) return;
  if (menuAtPointer) menuTrigger.classList.remove('menu-target'); else menuTrigger.setAttribute('aria-expanded', 'false');
  menuTrigger = null;
  menuAtPointer = false;
  $('menu').hidden = true;
}

// The click that puts a right-click menu away does nothing else, as on the Mac: it would open whatever is under it.
let onlyCloses = false;
document.addEventListener('pointerdown', (e) => {
  onlyCloses = false;
  if (!menuTrigger || e.target.closest('#menu')) return;
  if (menuAtPointer) onlyCloses = e.button === 0;
  else if (menuTrigger.contains(e.target)) return;
  closeMenu();
});
document.addEventListener('click', (e) => {
  // Control-click is a right-click on the Mac, but some browsers send the click as well.
  const opened = menuAtPointer && e.ctrlKey && !e.target.closest('#menu');
  if (!onlyCloses && !opened) return;
  onlyCloses = false;
  e.stopImmediatePropagation();
  e.preventDefault();
}, true);
document.addEventListener('wheel', (e) => { if (menuAtPointer && !e.target.closest('#menu')) closeMenu(); }, { passive: true });
window.addEventListener('resize', () => { if (menuAtPointer) closeMenu(); });
$('menu').addEventListener('contextmenu', (e) => e.preventDefault());
$('menu').addEventListener('keydown', (e) => {
  const items = [...$('menu').querySelectorAll('.menu-item')];
  const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
});

function sortMenu() {
  const sorts = sortsHere(), sort = currentSort(sorts);
  const sortItems = sorts.map((key) => ({
    key, text: SORTS[key].name, checked: sort === key,
    run: () => { state.sort = key; savePrefs(); renderCollection(); },
  }));
  return [{ label: 'Sort By' }, ...sortItems];
}

function moreMenu() {
  return [
    ...(!isWide() ? [{ key: 'select', text: 'Select Items', icon: 'select', run: () => { state.selecting = true; state.selection.clear(); renderCollection(); renderSelection(); } },
      { key: 'summary', text: 'Collection Summary', icon: 'stack', run: openSummary }, '-'] : []),
    { key: 'find-covers', text: 'Find Missing Cover Art…', icon: 'search', run: () => {
      const missing = new Set(store.items.filter((i) => !i.hasArtwork).map((i) => i.id));
      if (missing.size) openCoverPicker(missing, $('more-btn')); else toast('Every item already has cover art');
    } },
    '-',
    { key: 'import-discogs', text: 'Import Collection…', icon: 'import', run: () => $('file-discogs').click() },
    { key: 'steam', text: 'Steam Library…', icon: 'gamepad', run: () => openSteam($('more-btn')) },
    { key: 'value', text: 'Collection Value…', icon: 'tag', run: () => openValue($('more-btn')) },
    { key: 'duplicates', text: 'Find Duplicates…', icon: 'copies', run: () => openDuplicates($('more-btn')) },
    { key: 'export', text: 'Export as Spreadsheet (CSV)', icon: 'export', run: exportSpreadsheet },
    '-',
    { key: 'backup', text: 'Back Up Collection', icon: 'export', run: backup },
    { key: 'restore', text: 'Restore from Backup…', icon: 'import', run: () => $('file-backup').click() },
    ...(sync.status === 'off' ? [] : ['-',
      { key: 'sync', text: sync.status === 'available' ? 'Sync with Server…' : syncText(), icon: 'stack', run: () => openSync($('more-btn')) },
      ...(sync.connected ? [{ key: 'discogs', text: 'Discogs Covers…', icon: 'search', run: () => openDiscogs($('more-btn')) }] : [])]),
    ...(appVersion ? ['-', { note: `Version ${appVersion}` }] : []),
  ];
}

/** What a right-click or a long press on a shelf offers. Null when there's no music on it to give a genre. */
function shelfMenu(shelf) {
  if (!store.shelvedMusic(shelf).length) return null;
  const others = store.shelvedMusic().some((i) => i.location !== shelf);
  return [
    { key: 'genre', text: 'Turn into Genre', icon: 'shelf', run: () => shelvesToGenres(shelf) },
    ...(others ? [{ key: 'genres', text: 'Turn All Music Shelves into Genres', icon: 'stack', run: () => shelvesToGenres() }] : []),
  ];
}

async function shelvesToGenres(shelf) {
  const items = store.shelvedMusic(shelf);
  const formats = [...new Set(items.map((i) => i.format))];
  for (const f of formats) state.expanded.add(f); // so the result is there to see
  // Viewing a shelf that's about to go: follow it to its genre.
  const was = state.section, open = was.startsWith('shelf:') ? was.slice(6) : null;
  if (open != null && items.some((i) => i.location === open)) state.section = formats.length === 1 ? `in:${formats[0]}:${open.trim()}` : 'all';
  const now = state.section;
  savePrefs();
  const n = await store.shelvesToGenres(shelf);
  toast(shelf == null ? `${plural(n, 'item')} now ${n === 1 ? 'has its' : 'have their'} shelf as genre` : `“${shelf}” is now a genre`, 'Undo', async () => {
    await undo();
    if (now !== was && state.section === now) setSection(was);
  });
}

// ============ Right-click menus ============

const isMac = /Mac/.test(navigator.platform) && !navigator.maxTouchPoints;
const allKeys = isMac ? '⌘A' : 'Ctrl+A';
const deleteKeys = isMac ? '⌫' : 'Del';

/** For one item, or for all that are selected when it's one of them. */
function itemMenu(id) {
  const ids = state.selection.has(id) ? new Set(state.selection) : new Set([id]);
  const items = [...ids].map((i) => store.get(i)).filter(Boolean);
  if (!items.length) return null;
  const [item] = items, one = items.length === 1;
  const selected = state.selection.has(id) && !state.selecting; // only then do the keys do the same
  const wanted = items.filter((i) => i.isWishlist).length;
  const allFav = items.every((i) => i.isFavorite);
  const done = () => { if (state.selecting && !one) exitSelecting(); };
  const like = one && moreLike(item);
  return [
    ...(one ? [{ key: 'open', text: 'Open', icon: FORMATS[item.format].icon, keys: selected ? '↩' : '', run: () => openDetail(id) }]
      : [{ label: `${items.length.toLocaleString()} Items` }, { key: 'edit', text: 'Edit All…', icon: 'more', run: () => openBatch(ids) }]),
    ...(wanted ? [{ key: 'own', text: `Move ${wanted < items.length ? `${wanted.toLocaleString()} ` : ''}to Collection`, icon: 'stack', run: () => { moveItems(ids, false); done(); } }] : []),
    ...(wanted < items.length ? [{ key: 'wish', text: `Move ${wanted ? `${(items.length - wanted).toLocaleString()} ` : ''}to Wishlist`, icon: 'sparkle', run: () => { moveItems(ids, true); done(); } }] : []),
    { key: 'fav', text: allFav ? 'Remove from Favorites' : 'Add to Favorites', icon: allFav ? 'heartFill' : 'heart', keys: selected ? 'F' : '', run: () => { setFavorite(ids, !allFav); done(); } },
    '-',
    { key: 'covers', text: 'Find Cover Art…', icon: 'search', run: () => openCoverPicker(ids, null) },
    ...(like ? [{ key: 'like', text: `Show All “${like.name}”`, icon: 'grid', run: like.run }] : []),
    ...(one && item.discogsID ? [{ key: 'discogs', text: 'View on Discogs', icon: 'link', run: () => open(`https://www.discogs.com/release/${encodeURIComponent(item.discogsID)}`, '_blank', 'noopener') }] : []),
    ...(one ? [{ key: 'duplicate', text: 'Duplicate', icon: 'copies', run: () => duplicateItem(id) }] : []),
    ...(one && !state.selecting ? [{ key: 'select', text: 'Select', icon: 'select', run: () => {
      state.selecting = true;
      state.selection = new Set([id]);
      state.anchor = id;
      renderCollection();
      renderSelection();
    } }] : []),
    '-',
    { key: 'delete', text: one ? 'Delete' : `Delete ${items.length.toLocaleString()} Items`, icon: 'trash', danger: true, keys: selected ? deleteKeys : '', run: () => { deleteItems(ids); done(); } },
  ];
}

/** Everything for the same console, or by the same artist. Null when that's only this item, or what's on show already. */
function moreLike(item) {
  const name = item.artist.trim();
  if (!name || /^various\b/i.test(name)) return null;
  const game = kindOf(item.format) === 'game';
  const section = game ? `in:${item.format}:${name}` : 'all', query = game ? '' : name;
  if (sameName(section, state.section) && sameName(query, state.query)) return null;
  if (!store.query(section, query, 'title').some((i) => i.id !== item.id)) return null;
  return { name, run: () => { setQuery(query); setSection(section); } };
}

function setQuery(text) {
  state.query = text;
  for (const id of ['search', 'search-mobile']) $(id).value = text;
}

function setFavorite(ids, on) {
  const what = ids.size === 1 ? `“${displayTitle(store.get([...ids][0]))}”` : plural(ids.size, 'item');
  const message = `${on ? 'Added' : 'Removed'} ${what} ${on ? 'to' : 'from'} your favorites`;
  store.changeMany(ids, (i) => { i.isFavorite = on; }, message).then((n) => { if (n) toast(message, 'Undo', undo); });
  haptic();
}

async function duplicateItem(id) {
  await store.duplicate(id);
  toast('Duplicated');
}

/** For a row in the side menu. */
function sectionMenu(section) {
  const items = store.query(section, '', 'title');
  const missing = items.filter((i) => !i.hasArtwork && !drawingOf(i));
  const shelf = section.startsWith('shelf:') ? section.slice(6) : null;
  const key = section.startsWith('format:') ? section.slice(7) : section;
  const toggle = $('sidebar').querySelector(`[data-expand="${CSS.escape(key)}"]`);
  const go = () => { closeNav(); setQuery(''); if (state.section !== section) setSection(section); else renderAll(); };
  // What's added can start out in any of these, but not on a shelf or as a favorite.
  const addable = shelf == null && (parseLibrary(section)?.base ?? section) !== 'favorites';
  const list = [
    ...(addable ? [{ key: 'add', text: 'Add Item Here…', icon: 'plus', run: () => { go(); openAdd($('add-btn')); } }] : []),
    ...(items.length ? [{ key: 'select-all', text: `Select ${items.length === 1 ? '1 Item' : `All ${items.length.toLocaleString()} Items`}`, icon: 'select', run: () => { go(); selectAll(); } }] : []),
    ...(missing.length ? [{ key: 'covers', text: `Find ${missing.length.toLocaleString()} Missing Cover${missing.length === 1 ? '' : 's'}…`, icon: 'search', run: () => { closeNav(); openCoverPicker(new Set(missing.map((i) => i.id)), null); } }] : []),
  ];
  const more = [
    ...(toggle ? [{ key: 'parts', text: `${state.expanded.has(key) ? 'Hide' : 'Show'} ${key === section ? 'Formats' : kindOf(key) === 'game' ? 'Consoles' : 'Genres'}`, icon: 'list', run: () => toggleParts(key) }] : []),
    ...(shelf == null ? [] : shelfMenu(shelf) ?? []),
  ];
  if (!list.length && !more.length) return null;
  return [...list, ...(list.length && more.length ? ['-'] : []), ...more];
}

/** For the space around the items. */
function spaceMenu() {
  return [
    { key: 'add', text: 'Add Item…', icon: 'plus', keys: isMac ? '⌘K' : 'Ctrl+K', run: () => openAdd($('add-btn')) },
    ...(visible.length ? [
      { key: 'select-all', text: 'Select All', icon: 'select', keys: allKeys, run: selectAll },
      '-',
      { key: 'grid', text: 'as Covers', icon: 'grid', checked: state.view === 'grid', run: () => setView('grid') },
      { key: 'list', text: 'as List', icon: 'list', checked: state.view === 'list', run: () => setView('list') },
      '-',
      ...sortMenu(),
    ] : []),
  ];
}

function selectAll() {
  if (!isWide() && !state.selecting) { state.selecting = true; renderCollection(); }
  state.selection = new Set(visible.map((i) => i.id));
  renderSelection();
}

/** Right-click, or press and hold on touch screens: iPhones have no event of their own for that.
 *  `find(target, touch)` gives {trigger, items} for what's there, or null. */
function bindContextMenu(el, find) {
  let timer, start = null, held = false;
  const show = (target, x, y, touch) => {
    const found = find(target, touch);
    if (found?.items) openMenu(found.trigger, found.items, { x, y });
    return !!found?.items;
  };
  const cancel = () => { clearTimeout(timer); start = null; };
  el.addEventListener('contextmenu', (e) => {
    const touch = !!start || held;
    cancel();
    if (held) { e.preventDefault(); return; } // the long press below got there first
    const r = e.target.getBoundingClientRect();
    const byKey = !e.clientX && !e.clientY;
    if (show(e.target, byKey ? r.left + 20 : e.clientX, byKey ? r.bottom : e.clientY, touch)) { e.preventDefault(); held = touch; }
  });
  el.addEventListener('pointerdown', (e) => {
    cancel();
    held = false;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const { target } = e;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => { if (start && show(target, start.x, start.y, true)) { held = true; haptic(); } start = null; }, 500);
  });
  el.addEventListener('pointermove', (e) => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) cancel(); });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, cancel);
  // Letting go after a long press isn't a tap on what's there.
  el.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

function bindContextMenus() {
  bindContextMenu($('sidebar'), (target) => {
    const row = target.closest('[data-section]');
    return row && { trigger: row, items: sectionMenu(row.dataset.section) };
  });
  bindContextMenu($('collection'), (target, touch) => {
    const el = target.closest('[data-id]');
    if (el) return { trigger: el, items: itemMenu(el.dataset.id) };
    return touch || target.closest('button, a') ? null : { trigger: $('collection'), items: spaceMenu() };
  });
}

/** The desktop summary panel, for screens without room for it. */
function openSummary() {
  openSheet({
    origin: $('more-btn'),
    html: `<div class="sheet-head"><span class="spacer"></span><h2>Collection Summary</h2><button class="btn link-btn" data-close>Done</button></div>${summaryHTML()}`,
  });
}

function setView(view) {
  state.view = view;
  savePrefs();
  renderCollection();
  renderToolbar();
}

// ============ Sync with a Crate server ============

function syncText() {
  const n = sync.pending();
  const waiting = n ? ` · ${plural(n, 'change')} waiting` : '';
  return {
    syncing: 'Syncing…',
    ok: 'Synced with your server',
    offline: `Can’t reach your server${waiting}`,
    password: `Password needed to sync${waiting}`,
    error: `Your server had a problem${waiting}`,
  }[sync.status] ?? 'Not syncing';
}

function openSync(origin) {
  const signIn = ['available', 'password'].includes(sync.status);
  const head = (title) => `<div class="sheet-head"><span class="spacer"></span><h2>${title}</h2><button class="btn link-btn" data-close>${signIn ? 'Not Now' : 'Done'}</button></div>`;
  if (signIn) {
    openSheet({
      origin,
      focus: '[name="password"]',
      html: `${head('Sync with Your Server')}<form class="add">
        <p class="sync-text">Keep one collection on this server and see it on all your devices. ${store.items.length ? 'What’s on this device is added to it.' : ''}</p>
        <div class="group"><label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label></div>
        <div class="add-actions"><span class="added sync-error" role="alert"></span><button type="submit" class="btn primary">Connect</button></div></form>`,
      bind: (body) => body.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const button = body.querySelector('[type="submit"]');
        const error = body.querySelector('.sync-error');
        button.disabled = true;
        error.textContent = '';
        try {
          await sync.connect(e.target.elements.password.value);
          if (sync.status !== 'ok') throw new Error(`${syncText()}.`);
          closeSheet();
          toast(`Synced ${plural(store.items.length, 'item')}`);
        } catch (err) {
          error.textContent = err instanceof TypeError ? 'Can’t reach the server.' : err.message;
          button.disabled = false;
        }
      }),
    });
    return;
  }
  const when = sync.lastSync && new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(sync.lastSync);
  openSheet({
    origin,
    html: `${head('Sync')}<div class="add">
      <p class="sync-text">${esc(syncText())}.${when ? ` Last synced at ${esc(when)}.` : ''} Everything is also kept on this device, so you can keep working without the server.</p>
      <div class="add-actions"><button class="btn" data-sync="stop">Stop Syncing Here</button><span class="added"></span><button class="btn primary" data-sync="now">Sync Now</button></div></div>`,
    bind: (body) => body.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-sync]')?.dataset.sync;
      if (!a) return;
      closeSheet();
      if (a === 'now') { await sync.now(); toast(syncText()); }
      if (a === 'stop') { await sync.disconnect(); toast('Stopped syncing. Your collection is still on this device.'); }
    }),
  });
}

/** Where the Discogs token goes: straight to your own server, which keeps it and never sends it back. */
async function openDiscogs(origin) {
  const on = await discogs.connected();
  openSheet({
    origin,
    focus: on ? undefined : '[name="token"]',
    html: `<div class="sheet-head"><span class="spacer"></span><h2>Discogs Covers</h2><button class="btn link-btn" data-close>Done</button></div><form class="add">
      <p class="sync-text">${on ? 'Your server has a Discogs token, so records imported from Discogs get the cover of your exact pressing.'
        : 'Get the cover of your exact pressing for records imported from Discogs. <a class="link-btn" href="https://www.discogs.com/settings/developers" target="_blank" rel="noopener">Create a personal access token</a> on Discogs and enter it here. Only your server keeps it.'}</p>
      ${on ? '' : '<div class="group"><label class="field"><span>Token</span><input type="password" name="token" autocomplete="off" required></label></div>'}
      <p class="sync-text">This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.</p>
      <div class="add-actions"><span class="added sync-error" role="alert"></span><button type="submit" class="btn ${on ? '' : 'primary'}">${on ? 'Remove Token' : 'Save Token'}</button></div></form>`,
    bind: (body) => body.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = body.querySelector('[type="submit"]');
      const error = body.querySelector('.sync-error');
      button.disabled = true;
      error.textContent = '';
      try {
        await discogs.setToken(on ? null : e.target.elements.token.value.trim());
        closeSheet();
        if (on) { toast('Removed the Discogs token'); return; }
        const missing = new Set(store.items.filter((i) => !i.hasArtwork).map((i) => i.id));
        if (missing.size) openCoverPicker(missing, $('more-btn')); else toast('Discogs is ready');
      } catch (err) {
        error.textContent = err.reason ?? 'Can’t reach the server.';
        button.disabled = false;
      }
    }),
  });
}

// ============ Value ============

const WHY = {
  condition: 'Set its condition, then look up its value',
  lookup: 'Not looked up yet',
  none: 'Discogs has no price for it. Enter a value yourself',
  pressing: 'Not linked to a Discogs pressing. Enter a value yourself',
  price: 'No value yet. Its details have links to check prices',
};
const NEEDS_SHOWN = 5;
let estimate = null; // the last one from Discogs, so that opening the window again shows it at once
const asked = new Set(); // what Discogs had no price for, until the app is next opened

function openValue(origin, { all = false } = {}) {
  const connected = sync.connected;
  const estimateHTML = () => {
    const all = estimateAll(store.items, estimate);
    if (!estimate && !store.items.some((i) => !i.isWishlist && copiesOf(i).some((c) => c.value != null && rangeOf(c).low !== rangeOf(c).high))) return '';
    const from = [estimate && `Records: recent sales on Discogs of ${estimate.records ? `the ${estimate.records.toLocaleString()}` : 'those'} in your collection there, not by condition as in the total above.`,
      all.others && `${plural(all.others, estimate ? 'other item' : 'item')}: the values in Crate, with the lowest and highest sale where it knows them.`,
      all.missing && `${plural(all.missing, 'item')} without a value ${all.missing === 1 ? 'isn’t' : 'aren’t'} counted.`];
    return `<div class="group-title">Estimated Range</div>
      <dl class="group range">${[['Low', 'low'], ['Median', 'median'], ['High', 'high']].map(([name, key]) => `<div><dt>${name}</dt><dd>${roughMoney(all[key])}</dd></div>`).join('')}</dl>
      <p class="sync-text">${from.filter(Boolean).join(' ')}</p>`;
  };
  const needsHTML = () => {
    const needs = connected ? needsAttention(store.items, asked) : [];
    if (!needs.length) return '';
    const shown = all || needs.length <= NEEDS_SHOWN + 1 ? needs : needs.slice(0, NEEDS_SHOWN);
    return `<div class="group-title">Needs Attention</div>
      <div class="group needs">${shown.map(({ item, why }) => `<button class="dupe" data-value="open" data-item="${esc(item.id)}">${artHTML(item, { small: true })}<span class="txt"><strong>${esc(displayTitle(item))}</strong>
        ${item.artist ? `<span>${esc(item.artist)}</span>` : ''}<span class="why">${WHY[why]}</span></span>${icon('chevronDown')}</button>`).join('')}</div>
      ${shown.length < needs.length ? `<div class="add-actions"><span class="added"></span><button class="btn" data-value="all">Show All ${needs.length.toLocaleString()}</button></div>` : ''}`;
  };
  const draw = () => {
    const sums = worth(store.items), left = sums.copies - sums.valued;
    const { graded } = priceable(store.items);
    const noted = pricedInNotes(store.items).length;
    const most = Math.max(1, ...sums.formats.map((f) => f.value));
    const rows = sums.formats.filter((f) => f.value || f.paid).map((f) => `<div class="bar-row" style="--tint:${FORMATS[f.format].tint}">
      <div class="top">${icon(FORMATS[f.format].icon)}${FORMATS[f.format].name}<span class="n">${f.valued ? money(f.value) : `${money(f.paid)} paid`}</span></div>
      ${f.valued ? `<div class="bar"><i style="width:${Math.max(2, (f.value / most) * 100)}%"></i></div>` : ''}
      ${f.valued && (f.paid || f.valued < f.copies) ? `<div class="bar-note">${[f.paid && `${money(f.paid)} paid`, f.valued < f.copies && `${(f.copies - f.valued).toLocaleString()} without a value`].filter(Boolean).join(' · ')}</div>` : ''}</div>`).join('');
    return `${sums.valued ? `<div class="summary-big"><div class="n">${roughMoney(sums.value)}</div><div class="l">${left ? `for ${sums.valued.toLocaleString()} of ${plural(sums.copies, 'item')}` : `for ${plural(sums.copies, 'item')}`}${sums.paid ? `, ${roughMoney(sums.paid)} paid in all` : ''}</div></div>`
      : `<p class="sync-text">Open an item to enter what you paid and what it’s worth${connected ? ', or let Discogs suggest values for your records' : ''}. The totals show up here.</p>`}
      ${rows ? `<div class="group">${rows}</div>` : ''}
      <div class="estimate">${estimateHTML()}</div>
      ${needsHTML()}
      ${noted ? `<div class="group-title">Prices in Your Notes</div>
        <p class="sync-text">${noted === 1 ? '1 item has a price in its notes' : `${noted.toLocaleString()} items have a price in their notes`}, such as “Price paid: 12.50”. Crate can fill in Price Paid from those. The notes stay as they are.</p>
        <div class="add-actions"><span class="added"></span><button class="btn" data-value="notes">Fill In Price Paid</button></div>` : ''}
      ${connected && graded.length ? `<div class="group-title">Values from Discogs</div>
        <p class="sync-text">Looks up what Discogs suggests for ${plural(graded.length, 'record')}, by pressing and condition. Values you typed in stay.</p>
        <div class="add-actions"><span class="added value-status" role="status"></span><button class="btn" data-value="discogs">Look Up Values</button></div>` : ''}
      ${sums.valued || sums.paid ? `<div class="group-title">Insurance List</div>
        <p class="sync-text">Everything you own, with its condition, what you paid and what it’s worth. To keep it as a PDF, choose that in the print window.</p>
        <div class="add-actions"><span class="added"></span><button class="btn primary" data-value="print">Print or Save as PDF</button></div>` : ''}`;
  };
  openSheet({
    origin,
    html: `<div class="sheet-head"><span class="spacer"></span><h2>Collection Value</h2><button class="btn link-btn" data-close>Done</button></div><div class="add worth">${draw()}</div>`,
    bind: (body) => {
      const root = body.querySelector('.worth');
      const redraw = () => { root.innerHTML = draw(); observeArtwork(root); };
      if (connected) {
        discogsEstimate().then((e) => {
          estimate = e;
          if (root.isConnected) root.querySelector('.estimate').innerHTML = estimateHTML(); // only this part: a lookup may be under way
        }, () => { /* offline or Discogs is busy: the last one stays */ });
      }
      root.addEventListener('click', async (e) => {
        const button = e.target.closest('[data-value]');
        const a = button?.dataset.value;
        if (a === 'print') printInventory();
        if (a === 'open') openDetail(button.dataset.item, { fly: false, then: () => openValue(origin, { all }) });
        if (a === 'all') {
          all = true;
          redraw();
          root.querySelectorAll('.needs button')[NEEDS_SHOWN]?.focus({ preventScroll: true });
        }
        if (a === 'notes') {
          const ids = new Set(pricedInNotes(store.items).map((i) => i.id));
          const n = await store.changeMany(ids, usePricesInNotes, `Filled in the price of ${plural(ids.size, 'item')}`);
          redraw();
          toast(`Filled in the price of ${plural(n, 'item')}`, 'Undo', async () => { await undo(); if (root.isConnected) redraw(); });
        }
        if (a === 'discogs') {
          for (const b of root.querySelectorAll('[data-value]')) b.disabled = true; // redrawing would lose the progress
          const status = root.querySelector('.value-status');
          const { found, none, trouble } = await lookUpValues((n, all) => { status.textContent = `${n.toLocaleString()} of ${all.toLocaleString()}…`; }, () => root.isConnected);
          const n = found.size ? await store.changeMany(new Set(found.keys()), (i) => usePrices(i, found.get(i.id)), `Set the value of ${plural(found.size, 'record')} from Discogs`) : 0;
          if (root.isConnected) {
            redraw();
            const now = root.querySelector('.value-status');
            if (now) {
              now.classList.toggle('sync-error', !!trouble);
              now.textContent = trouble ?? (none ? `${none.toLocaleString()} had no suggestion${found.size ? '' : '. Discogs may want your seller settings filled in first'}` : 'Everything is up to date');
            }
          }
          if (n) toast(`Set the value of ${plural(n, 'record')}`, 'Undo', async () => { await undo(); if (root.isConnected) redraw(); });
        }
      });
    },
  });
}

function noteAsked(item, prices) {
  for (const c of item ? copiesOf(item) : []) if (c.condition !== 'unknown') asked[prices[c.condition] == null ? 'add' : 'delete'](askedKey(item, c));
}

/** One by one, as Discogs allows about 60 a minute. What was found before trouble or closing the window still counts. */
async function lookUpValues(progress, wanted) {
  const { graded } = priceable(store.items);
  const found = new Map();
  let none = 0, trouble = null, misses = 0;
  for (const [n, { id, discogsID }] of graded.entries()) {
    if (!wanted()) break;
    progress(n + 1, graded.length);
    try {
      const prices = await discogsPrices(discogsID);
      misses = 0;
      const item = store.get(id);
      noteAsked(item, prices);
      if (item && copiesOf(item).some((c) => prices[c.condition] != null)) found.set(id, prices); else none++;
    } catch (e) {
      if (e.status === 404 && e.reason === 'Not on Discogs.') { noteAsked(store.get(id), {}); none++; continue; }
      if ((e.status === 502 || e.status === 503) && ++misses < 4) { await new Promise((r) => setTimeout(r, 5000 * misses)); continue; }
      trouble = e.reason ?? 'Can’t reach the server.';
      break;
    }
  }
  return { found, none, trouble };
}

/** The list goes into the page, where only printing shows it. */
function printInventory() {
  $('print')?.remove();
  const sums = worth(store.items);
  const rows = inventory(store.items);
  const parts = sums.formats.map((f) => `<h2>${FORMATS[f.format].name}</h2><table><thead><tr><th>Title</th><th>Details</th><th>Added</th><th class="n">Paid</th><th class="n">Value</th></tr></thead><tbody>
    ${rows.filter((r) => r.item.format === f.format).sort((a, b) => SORTS.artist.cmp(a.item, b.item)).map(({ item, copy, number, about }) => `<tr>
      <td><strong>${esc(displayTitle(item))}</strong>${number ? ` (copy ${number})` : ''}${item.artist ? `<br>${esc(item.artist)}` : ''}</td>
      <td>${esc(about)}</td><td>${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(copy.dateAdded))}</td>
      <td class="n">${money(copy.pricePaid)}</td><td class="n">${money(copy.value)}</td></tr>`).join('')}
    </tbody><tbody class="sum"><tr><td colspan="3">${plural(rows.filter((r) => r.item.format === f.format).length, 'item')}</td><td class="n">${f.paid ? money(f.paid) : ''}</td><td class="n">${f.valued ? money(f.value) : ''}</td></tr></tbody></table>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<section id="print"><h1>Collection Inventory</h1>
    <p>${new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date())}. ${plural(rows.length, 'item')}${sums.valued ? `, worth ${money(sums.value)}` : ''}${sums.paid ? `, ${money(sums.paid)} paid` : ''}.${sums.valued < sums.copies ? ` ${plural(sums.copies - sums.valued, 'item')} without a value ${sums.copies - sums.valued === 1 ? 'isn’t' : 'aren’t'} in the total.` : ''}</p>${parts}</section>`);
  window.print();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open-value]');
  if (b) openValue($('more-btn'));
});

// ============ Duplicates ============

// Groups that were said not to be the same, on this device.
const NOT_SAME = 'crate.not-same';
function notSame() {
  try { return new Set(JSON.parse(localStorage.getItem(NOT_SAME)) ?? []); } catch { return new Set(); }
}
function setNotSame(key, on) {
  const keys = notSame();
  if (on) keys.add(key); else keys.delete(key);
  try { localStorage.setItem(NOT_SAME, JSON.stringify([...keys])); } catch { /* private mode: asked again next time */ }
}

function openDuplicates(origin) {
  const groups = () => { const no = notSame(); return findDuplicates(store.items).filter((g) => !no.has(groupKey(g))); };
  const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
  const rowOf = (i) => `<div class="dupe">${artHTML(i, { small: true })}<div class="txt"><strong>${esc(displayTitle(i))}${countHTML(i, 'qty-inline')}</strong>
      <span>${esc([i.artist, describe(i)].filter(Boolean).join(' · '))}</span><span>Added ${dateFmt.format(new Date(i.dateAdded))}</span></div></div>`;
  const groupHTML = (g) => {
    const { copies, single, total } = waysToMerge(g);
    const name = esc(displayTitle(g[0]));
    return `<section class="dupes-group" aria-label="${name}" data-ids="${esc(groupKey(g))}">
      <div class="group-title">${g[0].isWishlist ? 'Wishlist · ' : ''}${FORMATS[g[0].format].name}</div>
      <div class="group">${g.map(rowOf).join('')}</div>
      <div class="dupes-actions">
        ${copies ? `<button class="btn primary" data-dupes="copies">Merge into ${total} Copies</button>` : '<button class="btn primary" data-dupes="single">Merge into One</button>'}
        ${copies && single ? '<button class="btn" data-dupes="single">I Only Have One</button>' : ''}
        <button class="btn" data-dupes="keep">Not the Same</button>
      </div></section>`;
  };
  const draw = (list) => (list.length ? `<p class="sync-text">${list.length === 1 ? 'This seems' : `These ${list.length.toLocaleString()} seem`} to be listed more than once. Merging keeps the one with the most details and fills in what it lacks from the other. You can undo it.</p>${list.map(groupHTML).join('')}`
    : `<div class="dupes-none">${icon('check')}<h3>No Duplicates Found</h3><p>Different pressings, formats and consoles don’t count as duplicates.</p></div>`);
  let stop;
  openSheet({
    origin,
    html: '<div class="sheet-head"><span class="spacer"></span><h2>Find Duplicates</h2><button class="btn link-btn" data-close>Done</button></div><div class="add dupes" tabindex="-1"></div>',
    bind: (body) => {
      const root = body.querySelector('.dupes');
      let shown;
      const refresh = () => {
        const list = groups(), now = JSON.stringify(list);
        if (now === shown) return;
        shown = now;
        // Focus stays about where it was, for the keyboard.
        const at = [...root.querySelectorAll('.dupes-group')].findIndex((s) => s.contains(document.activeElement));
        root.innerHTML = draw(list);
        observeArtwork(root);
        if (at >= 0) ([...root.querySelectorAll('.dupes-group')].slice(0, at + 1).at(-1)?.querySelector('button') ?? root).focus({ preventScroll: true });
      };
      refresh();
      stop = store.subscribe((d) => { if (!d.undo) refresh(); });
      root.addEventListener('click', async (e) => {
        const a = e.target.closest('[data-dupes]')?.dataset.dupes;
        if (!a) return;
        const key = e.target.closest('[data-ids]').dataset.ids;
        if (a === 'keep') {
          setNotSame(key, true);
          refresh();
          toast('Kept as separate items', 'Undo', () => { setNotSame(key, false); if (root.isConnected) refresh(); });
          return;
        }
        const ids = key.split(' ');
        for (const id of ids) state.selection.delete(id);
        haptic();
        const item = await store.merge(ids, { single: a === 'single' });
        if (item) toast(quantity(item) > 1 ? `“${displayTitle(item)}” is now one item with ${quantity(item)} copies` : `“${displayTitle(item)}” is now one item`, 'Undo', undo);
      });
    },
    onClose: () => stop(),
  });
}

// ============ Steam library ============

const steamHead = (title) => `<div class="sheet-head"><span class="spacer"></span><h2>${title}</h2><button class="btn link-btn" data-close>Done</button></div>`;
const steamGames = () => store.items.filter((i) => i.steamID);

async function openSteam(origin) {
  let on, problem = '';
  if (!sync.connected) problem = 'Steam only answers through your own Crate server. Sign in to it first, under ⋯.';
  else {
    try { on = await steam.connected(); } catch { problem = 'Can’t reach your server. Try again when you’re connected to it.'; }
    if (on === null) problem = 'Your server needs the newest version of Crate for this.';
  }
  if (problem) { openSheet({ origin, html: `${steamHead('Steam Library')}<div class="add"><p class="sync-text">${problem}</p></div>` }); return; }
  if (on) openSteamImport(origin); else openSteamConnect(origin);
}

/** The key goes straight to your own server, which keeps it and never sends it back. */
function openSteamConnect(origin) {
  openSheet({
    origin,
    html: `${steamHead('Steam Library')}<form class="add">
      <p class="sync-text">Bring in your Steam games with the hours you’ve played. Steam asks for a free key: <a class="link-btn" href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">get one here</a> (any domain name will do). Only your server keeps it.</p>
      <div class="group">
        <label class="field"><span>Key</span><input type="password" name="key" autocomplete="off" required placeholder="32 letters and digits"></label>
        <label class="field"><span>Profile</span><input name="profile" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="Your profile’s address or name"></label>
      </div>
      <p class="sync-text">Your profile’s address is in Steam under your name → View my profile. It looks like steamcommunity.com/id/…</p>
      <div class="add-actions"><span class="added sync-error" role="alert"></span><button type="submit" class="btn primary">Connect</button></div></form>`,
    bind: (body) => body.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const { key, profile } = e.target.elements;
      const button = body.querySelector('[type="submit"]'), error = body.querySelector('.sync-error');
      button.disabled = true;
      error.textContent = '';
      try {
        await steam.connect(key.value, profile.value);
        if (body.contains(e.target)) openSteamImport(origin);
      } catch (err) {
        error.textContent = err.reason ?? 'Can’t reach the server.';
        button.disabled = false;
      }
    }),
  });
}

let steamCovers = null; // set while covers are coming in, which goes on after the sheet is closed

function openSteamImport(origin) {
  const have = steamGames().length;
  openSheet({
    origin,
    still: true,
    html: `${steamHead('Steam Library')}<div class="add steam">
      <p class="sync-text">${have ? `${plural(have, 'Steam game')} in Crate. Updating adds new ones and brings the hours up to date; everything else you’ve edited stays.` : 'Your server is connected to Steam.'}</p>
      <label class="check-row"><input type="checkbox" name="unplayed" checked> Include games I’ve never played</label>
      <div class="add-actions"><span class="added steam-status" role="status"></span><button class="btn primary" data-steam="games">${have ? 'Update from Steam' : 'Import Games'}</button></div>
      <div data-steam-dlc ${have ? '' : 'hidden'}>
        <div class="group-title">DLC</div>
        <p class="sync-text">Steam only shows which DLC you own to you, not to apps. Open <a class="link-btn" href="https://store.steampowered.com/dynamicstore/userdata/" target="_blank" rel="noopener">your Steam list</a> in a browser where you’re signed in to Steam. Select all of that page, copy it, and paste it here. It’s read on this device; only the game and DLC numbers go to your server.</p>
        <div class="group"><label class="field notes"><textarea name="owned" aria-label="Your Steam list" placeholder="Paste it here" rows="3" spellcheck="false" autocomplete="off"></textarea></label></div>
        <div class="add-actions"><span class="added steam-status" role="status"></span><button class="btn" data-steam="dlc">Add DLC</button></div>
      </div>
      <div class="danger-zone"><button class="btn" data-steam="disconnect">Disconnect Steam</button></div></div>`,
    bind: (body) => {
      const root = body.querySelector('.steam');
      const say = (button, text, bad = false) => {
        const status = button.closest('.add-actions').querySelector('.steam-status');
        status.classList.toggle('sync-error', bad);
        status.textContent = text;
      };
      const showing = () => root.isConnected;
      const run = async (button, work) => {
        button.disabled = true;
        try { await work((text) => say(button, text)); } catch (e) { say(button, e.reason ?? (e.status || e instanceof TypeError ? 'Can’t reach the server.' : e.message), true); }
        button.disabled = false;
      };
      root.addEventListener('click', (e) => {
        const button = e.target.closest('[data-steam]');
        const a = button?.dataset.steam;
        if (a === 'games') run(button, async (tell) => {
          tell('Asking Steam…');
          const games = await steam.games();
          const about = await steam.describe(games.map((g) => g.id), (n, all) => tell(`Looking up ${n.toLocaleString()} of ${all.toLocaleString()}…`));
          const { items, changes } = planGames(games, about, store.items, { unplayed: root.querySelector('[name="unplayed"]').checked });
          await store.importGames(items, changes);
          tell(items.length || changes.size ? [items.length && `Added ${plural(items.length, 'game')}`, changes.size && `updated ${changes.size}`].filter(Boolean).join(', ').replace(/^u/, 'U') : 'Everything is up to date');
          if (items.length || changes.size) toast('Brought in your Steam games', 'Undo', undo);
          if (showing()) { root.querySelector('[data-steam-dlc]').hidden = !steamGames().length; button.textContent = 'Update from Steam'; }
          getSteamCovers();
        });
        if (a === 'dlc') run(button, async (tell) => {
          const field = root.querySelector('[name="owned"]');
          const known = new Set(steamGames().map((i) => i.steamID));
          const ids = readOwned(field.value);
          const about = await steam.describe(ids.filter((id) => !known.has(id)), (n, all) => tell(`Looking up ${n.toLocaleString()} of ${all.toLocaleString()}…`));
          const { changes, count } = planDLC(about, store.items);
          await store.importGames([], changes);
          field.value = '';
          tell(count ? `Found ${count.toLocaleString()} DLC for ${plural(new Set(store.items.filter((i) => i.steamID && i.dlc).map((i) => i.id)).size, 'game')}` : 'No DLC found for the games in Crate');
          if (changes.size) toast('Added your DLC', 'Undo', undo);
        });
        if (a === 'disconnect') run(button, async () => {
          await steam.disconnect();
          closeSheet();
          toast('Disconnected Steam. Your games stay in Crate.');
        });
      });
    },
  });
}

/** Box art for Steam games without a cover, one by one, also when an earlier import was cut short. */
async function getSteamCovers() {
  if (steamCovers) { steamCovers.again = true; return; }
  const missing = steamGames().filter((i) => !i.hasArtwork);
  if (!missing.length) return;
  const mine = steamCovers = { again: false };
  let added = 0, misses = 0;
  for (const { id, steamID } of missing) {
    if (!sync.connected) break;
    try {
      const blob = await downscaleImage(await steam.cover(steamID));
      misses = 0;
      if (!store.get(id) || store.get(id).hasArtwork) continue; // removed or given a cover meanwhile
      await store.setArtwork(id, blob);
      refreshDetailCover(id);
      added++;
    } catch (e) {
      if (e.status !== 404 && ++misses >= 5) break; // the rest would fail too; the next update tries again
    }
  }
  steamCovers = null;
  if (added) toast(`Added ${plural(added, 'cover')} from Steam`);
  if (mine.again) getSteamCovers();
}

/** Shows another device's changes in an open form, leaving alone the field being typed in. */
function refreshForms() {
  for (const d of document.querySelectorAll('[data-detail]')) {
    const item = store.get(d.dataset.detail);
    if (!item) continue;
    refreshCopies();
    const copies = new Map(copiesOf(item).map((c) => [c.id, c]));
    for (const el of d.querySelectorAll('[data-field]')) {
      const copy = el.closest('[data-copy]');
      const value = String((copy ? copies.get(copy.dataset.copy) : item)?.[el.dataset.field] ?? '');
      if (el !== document.activeElement && el.value !== value) el.value = value;
    }
    refreshMods(d);
    refreshCreator(d, item);
    for (const b of d.querySelectorAll('[data-toggle]')) b.setAttribute('aria-pressed', item[b.dataset.toggle]);
    d.querySelector('[data-toggle="isFavorite"]').innerHTML = `${icon(item.isFavorite ? 'heartFill' : 'heart')}Favorite`;
    for (const b of d.querySelectorAll('[data-star]')) {
      const on = Number(b.dataset.star) <= item.rating;
      b.classList.toggle('on', on);
      b.innerHTML = icon(on ? 'starFill' : 'star');
      b.setAttribute('aria-checked', Number(b.dataset.star) === item.rating);
    }
    if (!drawingOf(item) && item.hasArtwork !== !!lift.kit?.el.querySelector('img')) refreshDetailCover(item.id);
    refreshTracks(item.id);
    refreshPlay(item.id);
    showPhysical(d, item);
  }
}

function onRemoteChange({ covers }) {
  if (covers) {
    const showing = document.querySelector('[data-detail]')?.dataset.detail;
    if (covers.includes(showing)) refreshDetailCover(showing);
    if ($('collection').querySelector('.table')) renderCollection(); else covers.forEach(refreshItem);
    return;
  }
  state.selection = new Set([...state.selection].filter((id) => store.get(id)));
  const open = $('sheet-body').querySelector('[data-detail]');
  if (sheet.open && open && !store.get(open.dataset.detail)) { closeSheet(); toast('Deleted on another device'); }
  renderSidebar();
  renderCollection();
  renderToolbar();
  renderSelectBar();
  if (!document.activeElement?.closest('[data-batch]')) renderInspector();
  refreshForms();
}

// ============ Import / export ============

$('file-discogs').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const { items, skipped } = parseCollectionCSV(await file.text(), store.items);
    if (!items.length) {
      toast(skipped ? `Nothing new — ${plural(skipped, 'item')} already in your collection` : 'No items found in that file');
      return;
    }
    await store.add(items, { undoLabel: `Imported ${plural(items.length, 'item')}` });
    const wanted = items.filter((i) => i.isWishlist).length;
    const allWanted = wanted === items.length;
    setSection(allWanted ? 'wishlist' : 'all');
    toast(`Imported ${plural(items.length, 'item')}${allWanted ? ' to your wishlist' : wanted ? `, ${wanted} to your wishlist` : ''}${skipped ? ` (${skipped} already here)` : ''}`, 'Undo', undo);
  } catch (err) {
    toast(err.message || 'That file couldn’t be imported.');
  }
});

$('file-backup').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const { items, artwork, pictures } = await readBackup(await file.text());
    const existing = new Set(store.items.map((i) => i.id));
    const fresh = items.filter((i) => !existing.has(i.id));
    for (const i of fresh) if (artwork.has(i.id)) await store.putArtworkBlob(i.id, artwork.get(i.id));
    for (const id of fresh.flatMap(ownPictures)) if (pictures.has(id)) await store.putPicture(id, pictures.get(id));
    if (!fresh.length) { toast('Everything in that backup is already here'); return; }
    await store.add(fresh, { undoLabel: `Restored ${plural(fresh.length, 'item')}` });
    setSection('all');
    toast(`Restored ${plural(fresh.length, 'item')}`, 'Undo', undo);
  } catch (err) {
    toast(err.message || 'That backup couldn’t be read.');
  }
});

const today = () => new Date().toISOString().slice(0, 10);

function exportSpreadsheet() {
  download(`Crate Collection ${today()}.csv`, exportCSV(store.items), 'text/csv');
}

async function backup() {
  if (!store.items.length) { toast('Nothing to back up yet'); return; }
  toast('Preparing backup…');
  const json = await makeBackup(store.items, store.getArtworkBlob, store.getPicture);
  download(`Crate Backup ${today()}.json`, json, 'application/json');
  toast(`Backed up ${plural(store.items.length, 'item')}`);
}

// ============ Toast ============

let toastTimer;
function toast(message, actionLabel, action) {
  const el = $('toast');
  el.innerHTML = `<span class="msg">${esc(message)}</span>${actionLabel ? `<button>${esc(actionLabel)}</button>` : ''}`;
  const wasHidden = el.hidden;
  el.hidden = false;
  if (wasHidden && !reducedMotion.matches) {
    el.animate([{ opacity: 0, transform: 'translate(-50%, 16px) scale(.96)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  el.querySelector('button')?.addEventListener('click', () => { hideToast(); action?.(); });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, actionLabel ? 6000 : 3000);
}
function hideToast() {
  const el = $('toast');
  if (el.hidden) return;
  if (reducedMotion.matches) { el.hidden = true; return; }
  el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 8px)' }], { duration: 180, easing: 'ease-in' })
    .onfinish = () => { el.hidden = true; };
}

const haptic = () => { try { navigator.vibrate?.(8); } catch { /* unsupported */ } };

// ============ Events ============

function bindEvents() {
  bindContextMenus();
  $('sidebar').addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-expand]');
    if (toggle) {
      toggleParts(toggle.dataset.expand);
      return;
    }
    const s = e.target.closest('[data-section]');
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (s || action) closeNav();
    if (s) setSection(s.dataset.section);
    if (action === 'backup') backup();
    if (action === 'sync') openSync();
  });
  bindNav();
  bindPull();

  $('collection').addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'add') return openAdd(e.target.closest('button'));
    if (action === 'import-discogs') return $('file-discogs').click();
    if (action === 'restore') return $('file-backup').click();
    const th = e.target.closest('th[data-sort]');
    if (th) { state.sort = th.dataset.sort; savePrefs(); renderCollection(); return; }
    onItemActivate(e);
  });

  // Translucent toolbar: only show its edge once content scrolls beneath it.
  $('collection').addEventListener('scroll', () => {
    lastScroll = performance.now();
    if (!scrolling) $('collection').classList.add('scrolling');
    clearTimeout(scrolling);
    scrolling = setTimeout(() => { scrolling = 0; $('collection').classList.remove('scrolling'); }, 120);
    $('toolbar').classList.toggle('scrolled', $('collection').scrollTop > 2);
  }, { passive: true });
  $('sheet-body').addEventListener('scroll', (e) => { e.currentTarget.classList.toggle('scrolled', e.currentTarget.scrollTop > 0); }, { passive: true });
  new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty('--toolbar-h', `${Math.ceil(entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight)}px`);
  }).observe($('toolbar'));

  for (const id of ['search', 'search-mobile']) {
    $(id).addEventListener('input', (e) => {
      state.query = e.target.value.trim();
      for (const other of ['search', 'search-mobile']) if (other !== id) $(other).value = e.target.value;
      renderCollection();
      renderToolbar();
    });
  }

  document.querySelectorAll('.seg').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $('sort-btn').addEventListener('click', (e) => openMenu(e.currentTarget, sortMenu()));
  $('more-btn').addEventListener('click', (e) => openMenu(e.currentTarget, moreMenu()));
  $('add-btn').title = `Add (${/Mac|iP/.test(navigator.platform) ? '⌘K' : 'Ctrl+K'})`;
  $('add-btn').addEventListener('click', (e) => openAdd(e.currentTarget));
  $('inspector-btn').addEventListener('click', () => {
    state.inspector = !state.inspector;
    savePrefs();
    renderToolbar();
    renderSelectBar();
    renderInspector();
  });

  document.addEventListener('keydown', onKey);

  // Layout changes (rotate, resize) switch between dialog and sheet presentations.
  // Printing narrows the page for a moment too, which isn't one.
  let layout = `${isWide()} ${isNarrow()}`;
  const relayout = () => {
    const now = `${isWide()} ${isNarrow()}`;
    if (now === layout || matchMedia('print').matches) return;
    layout = now;
    closeNav(); closeSheet({ immediate: true });
    renderAll();
  };
  wideMQ.addEventListener('change', relayout);
  narrowMQ.addEventListener('change', relayout);

  store.subscribe((detail) => {
    if (detail.undo) return;
    refreshKit();
    refreshName();
    refreshVinyl();
    refreshExtras();
    if (detail.fields?.every((f) => ['tracks', 'pressing', 'vinylColor', 'extras'].includes(f))) return; // only the open item shows those, and lookUpTracks draws them
    refreshCopies(detail.copies);
    refreshOwn();
    refreshMoney();
    prepareThumbs();
    if (detail.remote) { onRemoteChange(detail); return; }
    if (detail.id) {
      refreshItem(detail.id);
      return;
    }
    renderSidebar();
    renderCollection();
    renderToolbar();
    renderSelectBar();
    renderInspector();
  });
}

function onKey(e) {
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  const mod = e.metaKey || e.ctrlKey;

  if (e.key === 'Escape') {
    if (menuTrigger) { closeMenu(); return; }
    if (navOpen()) { closeNav(); return; }
    const back = sheet.open && [...$('sheet').querySelectorAll('[data-gear-back]')].find((b) => b.offsetParent && !b.closest('.leaving'));
    if (back) { back.click(); return; }
    if (sheet.open) { closeSheet(); return; }
    if (typing) { e.target.blur(); return; }
    if (state.selecting) { exitSelecting(); return; }
    if (state.selection.size) { select(null); return; }
    return;
  }
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
    e.preventDefault();
    undo();
    return;
  }
  if (mod && e.key.toLowerCase() === 'k' && !e.shiftKey && !e.altKey) { // from anywhere, and once more to close it
    if (!sheet.open) { e.preventDefault(); closeMenu(); if (navOpen()) closeNav(); openAdd($('add-btn')); }
    else if ($('sheet').classList.contains('finding')) { e.preventDefault(); closeSheet(); }
    return;
  }
  if (typing || sheet.open || menuTrigger || navOpen()) return;

  if (e.key === '/' || (mod && e.key.toLowerCase() === 'f')) {
    e.preventDefault();
    (isNarrow() ? $('search-mobile') : $('search')).focus();
  } else if (e.key === 'n' && !mod) {
    e.preventDefault();
    openAdd($('add-btn'));
  } else if ((e.key === 'Backspace' || e.key === 'Delete') && state.selection.size) {
    e.preventDefault();
    deleteItems(new Set(state.selection));
  } else if (e.key === 'f' && !mod && state.selection.size) {
    const ids = new Set(state.selection);
    const on = ![...ids].every((id) => store.get(id)?.isFavorite);
    store.updateMany(ids, (i) => { i.isFavorite = on; });
  } else if (mod && e.key.toLowerCase() === 'a' && visible.length) {
    e.preventDefault();
    state.selection = new Set(visible.map((i) => i.id));
    renderSelection();
  } else if (e.key === 'Enter' && state.selection.size === 1) {
    openDetail([...state.selection][0]);
  } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && visible.length) {
    e.preventDefault();
    moveSelection(e.key, e.shiftKey);
  }
}

/** The cover above or below: rows end early where a header starts, so go by position rather than by counting. */
function besideRow(grid, current, step) {
  const cards = [...grid.querySelectorAll('.card')];
  const { offsetTop: top, offsetLeft: left } = cards[current];
  let i = current + step;
  while (cards[i]?.offsetTop === top) i += step;
  if (!cards[i]) return current;
  let best = i;
  for (const row = cards[i].offsetTop; cards[i]?.offsetTop === row; i += step) {
    if (Math.abs(cards[i].offsetLeft - left) < Math.abs(cards[best].offsetLeft - left)) best = i;
  }
  return best;
}

function moveSelection(key, extend) {
  const grid = $('collection').querySelector('.grid');
  const current = visible.findIndex((i) => i.id === state.anchor);
  let next = current;
  if (key === 'ArrowLeft') next = current - 1;
  if (key === 'ArrowRight') next = current + 1;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const step = key === 'ArrowDown' ? 1 : -1;
    next = current < 0 ? 0 : grid ? besideRow(grid, current, step) : current + step;
  }
  if (state.view === 'list' && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
  next = Math.max(0, Math.min(visible.length - 1, next));
  const id = visible[next].id;
  if (extend) { state.selection.add(id); state.anchor = id; renderSelection(); }
  else select(id);
  $('collection').querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
}

// ============ Boot ============

function paintIcons() {
  document.querySelector('#search-wide .search-icon').outerHTML = icon('search');
  document.querySelector('#search-narrow .search-icon').outerHTML = icon('search');
  for (const b of document.querySelectorAll('.seg')) b.innerHTML = icon(b.dataset.view);
  $('nav-btn').innerHTML = icon('menu');
  $('sort-btn').innerHTML = icon('sort');
  $('inspector-btn').innerHTML = icon('sidebar');
  $('more-btn').innerHTML = icon('more');
  $('add-btn').innerHTML = icon('plus');
}

async function boot() {
  paintIcons();
  bindEvents();
  renderAll();
  readVersion();
  try {
    await store.load();
  } catch {
    toast('Your browser blocked storage, so changes won’t be saved.');
  }
  if (state.section !== 'all' && !store.count(state.section) && !['favorites', 'wishlist', 'recent'].includes(state.section)) {
    state.section = 'all';
  }
  renderAll();
  sync.subscribe((status) => {
    const footer = $('side-footer');
    if (footer) footer.innerHTML = footerHTML();
    if (status === 'password') toast('Your server’s password changed', 'Sign In', () => openSync());
  });
  if (store.ready) {
    prepareThumbs();
    sync.start().then(() => {
      // A new device: offer to connect straight away. Afterwards it's in the ⋯ menu.
      if (sync.status === 'available' && !localStorage.getItem('crate.syncOffered')) {
        localStorage.setItem('crate.syncOffered', '1');
        if (!sheet.open) openSync();
      }
      lookUpPressings();
    }).catch((e) => console.warn('Crate sync:', e));
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
