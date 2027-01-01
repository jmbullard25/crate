// Offline support: app files are cached so Crate opens without a connection.
// Bump VERSION whenever app files change so devices pick up the update. The ⋯ menu shows its number.
const VERSION = 'crate-v88';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'sw.js', 'css/app.css',
  'js/app.js', 'js/model.js', 'js/store.js', 'js/db.js', 'js/sync.js', 'js/io.js', 'js/spring.js', 'js/icons.js', 'js/covers.js', 'js/tracks.js', 'js/barcode.js', 'js/scanner.js', 'js/steam.js', 'js/value.js', 'js/duplicates.js', 'js/media.js', 'js/interiors.js', 'js/marks.js', 'js/backs.js', 'js/hardware.js', 'js/gear.js', 'js/consoles.js', 'js/traced.js', 'js/thirdparty.js', 'js/generic.js', 'js/lively.js', 'js/paint.js', 'js/vinyl.js', 'js/cart.js', 'js/cartridges.js', 'js/svg.js', 'js/vinylphoto.js', 'js/extras.js', 'js/inside.js', 'js/boxes.js', 'js/find.js', 'js/gatefold.js', 'js/viewer.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first (so updates show up), falling back to the cache when offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith(new URL('api/', registration.scope).pathname)) return; // the Crate server's data is never cached here
  e.respondWith(
    // no-cache: revalidate with the server so updates aren't hidden behind the HTTP cache.
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
