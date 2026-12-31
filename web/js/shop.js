// The name and photos of a controller, or anything else, from the page of whoever makes or sells it. Read by your own server: a page doesn't let another site read it.
import { consoleIn } from './barcode.js';
import { sync } from './sync.js';

/** The link in what was pasted, or ''. */
export function linkIn(text) {
  const link = text.trim().match(/https?:\/\/\S+/i)?.[0] ?? (/^[\w-]+(\.[\w-]+)+\/\S*$/.test(text.trim()) ? `https://${text.trim()}` : '');
  return link.replace(/^http:/i, 'https:');
}

/** {name, photos: [{url, label}]} of a product page, or of a link that leads straight to a photo. */
export async function readShop(link) {
  if (/\.(png|jpe?g|webp)$/i.test(link.split(/[?#]/)[0])) return { name: '', photos: [{ url: link, label: '' }] };
  return (await sync.request(`shop?${new URLSearchParams({ url: link })}`)).json();
}
export const shopPhoto = async (url) => (await sync.request(`shop/photo?${new URLSearchParams({ url })}`)).blob();

/** What to call it: a shop's name for it without its slogans, and with the color of the photo that was picked. */
export function productName(name, label = '') {
  let short = name.split(/\s*[|｜]\s*|\s+[–—-]\s+/)[0].trim();
  const [first] = short.split(/,\s|\s+(?:compatible with|for)\s/i);
  if (/controller|game ?pad|joy|stick|remote|\bpad\b/i.test(first)) short = first.trim();
  const words = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [], has = words(short);
  const color = label.length <= 24 && !/^default|\//i.test(label) && words(label).length && !words(label).some((w) => has.includes(w)) ? label.trim() : '';
  return `${short.slice(0, 120)}${short && color ? ` (${color})` : ''}`;
}
/** The usual name of the console it says it's for, or ''. */
export const productConsole = (name) => consoleIn(name)?.[0] ?? '';
