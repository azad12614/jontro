// Registers the service worker and makes the first visit work offline (PLAN-v0.md M1 step 8).
// The page itself asks again for the files it already loaded, once the service worker controls
// it. They come from the browser's HTTP cache, pass through the service worker, and are stored.
// The network log sees these requests, because the page makes them (D-051). If a file arrives
// first, the pass is skipped: the log must not show requests after a file (D-052). That visit is
// then not offline-ready, but the service worker already stores what passes through it, so the
// next visit is.
import { FILE_ADDED_EVENT, OFFLINE_PASS_EVENT } from "@/lib/network-log";

async function controller(): Promise<ServiceWorker> {
  const current = navigator.serviceWorker.controller;
  if (current !== null) return current;
  return new Promise((resolve) => {
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        const next = navigator.serviceWorker.controller;
        if (next !== null) resolve(next);
      },
      { once: true },
    );
  });
}

function loadedSameOriginUrls(): string[] {
  const urls = performance
    .getEntriesByType("resource")
    .map((entry) => entry.name)
    .filter((url) => new URL(url).origin === location.origin);
  return [...new Set([location.href, ...urls])];
}

function whenIdle(run: () => void): void {
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 500);
}

export function startOffline(): void {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  let fileAdded = false;
  addEventListener(
    FILE_ADDED_EVENT,
    () => {
      fileAdded = true;
    },
    { once: true },
  );
  void navigator.serviceWorker.register("/sw.js").then(async () => {
    await controller();
    await new Promise<void>((resolve) => {
      if (document.readyState === "complete") resolve();
      else
        addEventListener(
          "load",
          () => {
            resolve();
          },
          { once: true },
        );
    });
    whenIdle(() => {
      if (fileAdded) return;
      const urls = loadedSameOriginUrls();
      dispatchEvent(new CustomEvent(OFFLINE_PASS_EVENT, { detail: urls }));
      void Promise.all(
        urls.map((url) => fetch(url, { cache: "force-cache" }).catch(() => undefined)),
      ).then(() => {
        // Tests wait for this before they go offline.
        document.documentElement.dataset.offlineReady = "true";
      });
    });
  });
}
