// Bits that the drawings in media.js and cartridges.js are made of.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const short = (s, n) => esc(s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
export const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" font-family="-apple-system, Helvetica, Arial, sans-serif">${inner}</svg>`;
/** The cover's picture, or the format's color without one. */
export const sticker = (x, y, w, h, { src, tint }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${tint}"/>${src ? `<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : ''}`;
