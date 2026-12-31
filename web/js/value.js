// What a collection is worth: suggestions from Discogs, prices that imports left in the notes, and the totals.
import { CONDITIONS, copiesOf, FORMAT_KEYS, FORMATS, isDigital, kindOf, originalityText, withCopyChanged } from './model.js';
import { sync } from './sync.js';

export const CURRENCY = 'USD';
const moneyFmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: CURRENCY });
const roundFmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 });
/** Amounts are whole cents, so that adding them up stays exact. */
export const money = (cents) => (cents == null ? '' : moneyFmt.format(cents / 100));
/** For big totals, where cents are only noise. */
export const roughMoney = (cents) => (cents >= 100_00 ? roundFmt : moneyFmt).format(cents / 100);

/** '$1,234.50', '1234.5' or '12,50' in cents; null when empty, undefined when it isn't an amount. */
export function parseMoney(text) {
  const t = String(text ?? '').replace(/[\s$]|USD/gi, '');
  if (!t) return null;
  const plain = /^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(t) ? t.replace(/,/g, '') : t.replace(/^(\d*),(\d{1,2})$/, '$1.$2');
  return /^(\d{1,9}(\.\d{0,2})?|\.\d{1,2})$/.test(plain) ? Math.round(parseFloat(plain) * 100) : undefined;
}

/** The price in a line such as 'Price paid: 12.50', which is how imports keep it. Null when there's none in dollars. */
export function priceInNotes(notes) {
  for (const line of notes.split('\n')) {
    const [, amount] = line.match(/^[^:]*\b(?:price|paid|cost)\b[^:]*:\s*(.+)$/i) ?? [];
    const cents = amount && parseMoney(amount);
    if (cents != null && cents !== '') return cents;
  }
  return null;
}

/** Owned items with a price in the notes of a copy that has none of its own. */
export const pricedInNotes = (items) => items.filter((i) => !i.isWishlist && copiesOf(i).some((c) => c.pricePaid == null && priceInNotes(c.notes) != null));

export function usePricesInNotes(item) {
  for (const c of copiesOf(item)) {
    const pricePaid = c.pricePaid == null ? priceInNotes(c.notes) : null;
    if (pricePaid != null) Object.assign(item, withCopyChanged(item, c.id, { pricePaid }));
  }
}

/** Digital games can't be sold on, so they have a price but no value. */
export const hasValue = (item) => !isDigital(item.format);

/** What you own adds up to {value, paid, copies, valued, formats: [{format, value, paid, copies, valued}]}, in cents. */
export function worth(items) {
  const none = () => ({ value: 0, paid: 0, copies: 0, valued: 0 });
  const all = none(), formats = new Map();
  for (const i of items) {
    if (i.isWishlist) continue;
    if (!formats.has(i.format)) formats.set(i.format, none());
    for (const sum of [all, formats.get(i.format)]) {
      for (const c of copiesOf(i)) {
        sum.paid += c.pricePaid ?? 0;
        if (!hasValue(i)) continue;
        sum.copies++;
        if (c.value != null) { sum.value += c.value; sum.valued++; }
      }
    }
  }
  return { ...all, formats: FORMAT_KEYS.filter((f) => formats.has(f)).map((format) => ({ format, ...formats.get(format) })) };
}

/**
 * Where to look up a price yourself: what the same thing sold for on eBay and, for games, PriceCharting's guide.
 * Neither lets an app like this one read its prices for free, so these are only links.
 */
export function priceLinks(item) {
  const title = item.title.trim(), kind = kindOf(item.format);
  if (!title) return [];
  // A console's own name often has it already ("Game Boy Color"), and a director's is never in a listing.
  const has = (s) => title.toLowerCase().includes(s.toLowerCase());
  const about = kind === 'game' ? [item.artist] : kind === 'video' ? [FORMATS[item.format].name] : [item.artist, kind === 'music' && FORMATS[item.format].name];
  const words = [title, ...about.filter((s) => s && s.trim() && !has(s.trim()))].join(' ').replace(/\s+/g, ' ');
  return [
    { name: 'eBay Sold', url: `https://www.ebay.com/sch/i.html?${new URLSearchParams({ _nkw: words, LH_Sold: 1, LH_Complete: 1 })}` },
    ...(kind === 'game' ? [{ name: 'PriceCharting', url: `https://www.pricecharting.com/search-products?${new URLSearchParams({ q: words, type: 'prices' })}` }] : []),
  ];
}

// ---------- Discogs ----------

const fromDiscogs = (copy) => copy.valued.startsWith('Discogs ');
/** Values you typed in are yours; only missing ones and Discogs' own older ones are looked up. */
const open = (copy) => copy.value == null || fromDiscogs(copy);

/** Owned pressings that Discogs could price, and how many of those can't be because no copy is graded. */
export function priceable(items) {
  const known = items.filter((i) => !i.isWishlist && i.discogsID && kindOf(i.format) !== 'game' && copiesOf(i).some(open));
  const graded = known.filter((i) => copiesOf(i).some((c) => open(c) && c.condition !== 'unknown'));
  return { graded, ungraded: known.length - graded.length };
}

/** A copy that Discogs was asked about, in the grade it had then: a new grade may well have a price. */
export const askedKey = (item, copy) => `${item.id} ${copy.id} ${copy.condition}`;

/**
 * Owned records without a value, and what each needs: [{item, why}], where why is 'condition', 'pressing' (it isn't
 * linked to Discogs), 'price' (a game or the like, which Discogs doesn't have), 'none' (Discogs has no price; `asked` has the keys) or 'lookup'. Until the first lookup, those
 * that only need one are left out: that's all of them. Likewise for games, until one has a value.
 */
export function needsAttention(items, asked = new Set()) {
  const looked = asked.size > 0 || items.some((i) => copiesOf(i).some(fromDiscogs));
  const onDiscogs = (i) => kindOf(i.format) === 'music' || (i.discogsID && kindOf(i.format) !== 'game');
  const pricing = items.some((i) => !i.isWishlist && !onDiscogs(i) && copiesOf(i).some((c) => c.value != null));
  const list = [];
  for (const item of items) {
    if (item.isWishlist || !hasValue(item) || !(onDiscogs(item) || pricing)) continue;
    const copies = copiesOf(item).filter((c) => c.value == null);
    if (!copies.length) continue;
    const why = !onDiscogs(item) ? 'price' : !item.discogsID ? 'pressing' : copies.some((c) => c.condition === 'unknown') ? 'condition'
      : copies.every((c) => asked.has(askedKey(item, c))) ? 'none' : 'lookup';
    if (why !== 'lookup' || looked) list.push({ item, why });
  }
  const order = ['condition', 'lookup', 'none', 'pressing', 'price'];
  return list.sort((a, b) => order.indexOf(a.why) - order.indexOf(b.why));
}

/** {mint: cents, nearMint: cents…} for a release. */
export async function discogsPrices(id) {
  let found;
  try { found = await (await sync.request(`discogs/release/${id}/prices`)).json(); } catch (e) {
    // An older server answers without a reason of its own that would make sense here.
    throw e.status === 404 && e.reason === 'not found' ? Object.assign(e, { reason: 'Your server needs updating before it can look up prices.' }) : e;
  }
  const { currency, prices } = found;
  if (currency && currency !== CURRENCY) throw Object.assign(new Error('currency'), { reason: `Discogs gives you prices in ${currency}, and Crate counts in dollars. Change your currency in Discogs’ settings.` });
  return prices;
}

/** What past sales say the collection you keep on Discogs is worth: {low, median, high, records}, in cents. Null when your server can't tell. */
export async function discogsEstimate() {
  let found;
  try { found = await (await sync.request('discogs/collection')).json(); } catch (e) {
    if (e.status === 403 || e.status === 404) return null; // no token, or an older server
    throw e;
  }
  return found.currency === CURRENCY ? found : null; // looking up values says what to do about the currency
}

/** Gives copies the price for their grade: all that are open to it, or just the one asked for. Changes the item. */
export function usePrices(item, prices, copyID = null, today = new Date()) {
  const valued = `Discogs ${[today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, '0')).join('-')}`;
  for (const c of copiesOf(item)) {
    const value = prices[c.condition];
    if (value != null && (copyID == null ? open(c) : c.id === copyID)) Object.assign(item, withCopyChanged(item, c.id, { value, valued }));
  }
}

/** Where a value is from: 'Discogs 2026-12-30', or with the lowest and highest sale in cents, 'PriceCharting 2026-12-30 299-2199'. */
const VALUED = /^(\w+) (\d{4})-(\d\d)-(\d\d)(?: (\d{1,12})-(\d{1,12}))?$/;

/** {low, high} of the sales that a value comes from. Without any, both are the value itself. */
export function rangeOf(copy) {
  const m = copy.valued.match(VALUED);
  return m?.[5] ? { low: Math.min(+m[5], copy.value), high: Math.max(+m[6], copy.value) } : { low: copy.value, high: copy.value };
}

/** 'Discogs, Dec 30, 2026', or '' for a value you gave it yourself. */
export function valuedText(copy) {
  const [, source, y, m, d, low, high] = copy.valued.match(VALUED) ?? [];
  if (!source || copy.value == null) return '';
  return `${source}, ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(y, m - 1, d))}${low ? `: sold for ${money(+low)} to ${money(+high)}` : ''}`;
}

/**
 * Low, median and high for everything you own that can be sold, in cents: Discogs' estimate for the records it knows,
 * and your own values for the rest. {low, median, high, others: how many of the rest have a value, missing: how many don't}
 */
export function estimateAll(items, discogs) {
  const sum = { low: discogs?.low ?? 0, median: discogs?.median ?? 0, high: discogs?.high ?? 0, others: 0, missing: 0 };
  for (const i of items) {
    if (i.isWishlist || !hasValue(i) || (discogs && i.discogsID && kindOf(i.format) !== 'game')) continue;
    for (const c of copiesOf(i)) {
      if (c.value == null) { sum.missing++; continue; }
      const { low, high } = rangeOf(c);
      sum.low += low; sum.median += c.value; sum.high += high; sum.others++;
    }
  }
  return sum;
}

/** A row per copy for the insurance list. */
export const inventory = (items) => items.filter((i) => !i.isWishlist).flatMap((i) => copiesOf(i).map((c, n, all) => ({
  item: i, copy: c, number: all.length > 1 ? n + 1 : 0,
  about: [i.year, i.label, i.catalogNumber, i.barcode && `Barcode ${i.barcode}`, c.condition !== 'unknown' && CONDITIONS[c.condition].name, originalityText(i.format, c)].filter(Boolean).join(' · '),
})));
