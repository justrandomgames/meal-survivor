// Offline support.
//
// Code (the page, scripts, styles, manifest) is network-first: with a connection you always get
// the latest version, all from the same deploy, so the scripts can never mix versions. Art
// and icons are cache-first, since they rarely change. Code is fetched with `cache: 'no-cache'`,
// so the browser checks with GitHub Pages instead of reusing its own 10-minute copy. Without
// that, a new script could be cached next to an old one.
// Code updates don't need a VERSION bump. When art changes, give the new picture a new file name
// (the old one can sit in caches on phones), and bump VERSION to throw away the old cached art.
// Art is fetched with `cache: 'no-cache'` too when it goes into the cache, so the browser's own
// 10-minute copy of an older picture can't end up in a new cache.

const VERSION = 'v2';
const CACHE = `meal-survivor-${VERSION}`;
const CORE = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/game.js',
  'js/items.js',
  'js/icons.js',
  'js/effects.js',
  'js/storage.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

const fresh = (url) => new Request(url, { cache: 'reload' });

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map(fresh))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page sends the list of art to cache, so the whole game works offline.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'precache' || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const url of event.data.urls) {
        if (!(await cache.match(url))) await cache.add(fresh(url)).catch(() => {});
      }
    }),
  );
});

const isCode = (request, url) =>
  request.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request, { cache: 'no-cache' });
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) ?? Response.error();
  }
}

// Art and icons: from the cache once they're in it. The first fetch checks with the server.
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const res = await fetch(request, { cache: 'no-cache' });
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(isCode(request, url) ? networkFirst(request) : cacheFirst(request));
});
