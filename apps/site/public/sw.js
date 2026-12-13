// Offline use after the first visit (D-011, PLAN-v0.md M1 step 8). The service worker stores every
// same-origin GET response that passes through it. It never sends anything anywhere: it only
// answers this site's own requests from its cache when the network is gone.
// Kill switch: copy sw-kill-switch.js over this file and deploy (D-036).
const CACHE = "jontro-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

/**
 * Stores a good response, and returns it. A failed write (storage full) only skips the cache: it
 * must never fail the request itself.
 */
async function store(request, response) {
  if (response.ok && response.type === "basic") {
    try {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    } catch {
      // Not stored, so this file is not available offline. The page still gets it.
    }
  }
  return response;
}

/** Pages and unhashed files: the network first, so an online visit always gets the newest one. */
async function networkFirst(request) {
  try {
    return await store(request, await fetch(request));
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true, ignoreVary: true });
    if (cached) return cached;
    throw error;
  }
}

/**
 * Hashed files never change, so the cache first. Vary is ignored: servers send "Vary: Origin", and
 * a font or module script request carries an Origin header that the stored copy's request did not.
 */
async function cacheFirst(request) {
  const cached = await caches.match(request, { ignoreVary: true });
  return cached ?? store(request, await fetch(request));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Only Astro's /_astro/ files carry a hash in their name, so only they never change (D-054).
  const hashed = url.pathname.startsWith("/_astro/");
  event.respondWith(hashed ? cacheFirst(request) : networkFirst(request));
});
