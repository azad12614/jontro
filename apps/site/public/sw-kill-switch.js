// The service worker kill switch (D-036). If a release breaks offline use, copy this file over
// sw.js and deploy. Every visitor's browser then deletes all Jontro caches and removes the service
// worker. Open pages keep working, and the next visit loads from the network.
// It must not reload open pages: the reloaded page registers sw.js again, which is this file in an
// emergency, and that would loop. A later visit that registers it again only clears again.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
    })(),
  );
});
