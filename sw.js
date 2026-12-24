// The game moved to www.justrandomgames.com. This replaces the old offline worker on phones that
// still have it: it deletes the saved copy of the old game, then removes itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister()),
  );
});
