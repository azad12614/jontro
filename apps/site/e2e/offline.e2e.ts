import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
});

async function visitUntilOfflineReady(page: Page): Promise<void> {
  await page.goto("/test/reverse-bytes/");
  await waitForOfflineReady(page);
}

/** Offline-ready can come before the Worker loads, so the test waits for both. */
async function waitForOfflineReady(page: Page): Promise<void> {
  await waitForToolPrepared(page);
  await expect(page.locator("html")).toHaveAttribute("data-offline-ready", "true", {
    timeout: 15_000,
  });
}

/**
 * Serves the built site (the test build) on its own port, so the test can stop the server: a real
 * network outage. Browser offline switches are not enough: in Firefox, requests that a service
 * worker makes bypass both Playwright's offline mode and its routing.
 */
async function startSiteServer(): Promise<{ origin: string; stop: () => Promise<void> }> {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
    const file = join(dist, path.endsWith("/") ? `${path}index.html` : path);
    if (!file.startsWith(dist)) {
      response.writeHead(403).end();
      return;
    }
    readFile(file).then(
      (body) => {
        response.writeHead(200, {
          "Content-Type": CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
        });
        response.end(body);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  });
  await new Promise<void>((resolve) => {
    server.listen(4398, "127.0.0.1", resolve);
  });
  return {
    origin: "http://127.0.0.1:4398",
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
};

test("after one visit, the tool works end to end with the network off", async ({ page }) => {
  const site = await startSiteServer();
  try {
    await page.goto(`${site.origin}/test/reverse-bytes/`);
    await waitForOfflineReady(page);
    await site.stop();
    await page.reload();

    await expect(page.getByRole("heading", { level: 1, name: "Reverse bytes" })).toBeVisible();
    // Proof the network is really off: a file that is not in the cache cannot be reached.
    const probe = await page.evaluate(() =>
      fetch(`/not-cached-${String(Date.now())}.txt`).then(
        () => "reached",
        () => "blocked",
      ),
    );
    expect(probe).toBe("blocked");

    await page.getByLabel("Add files").setInputFiles({
      name: "offline.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([1, 2, 3]),
    });
    await page.getByRole("button", { name: "Reverse bytes" }).click();
    await expect(page.getByRole("region", { name: "Done" })).toBeVisible();

    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    const download = await downloading;
    expect([...(await readFile(await download.path()))]).toEqual([3, 2, 1]);
  } finally {
    await site.stop();
  }
});

test("the kill switch deletes every cache and removes the service worker", async ({ page }) => {
  await visitUntilOfflineReady(page);
  expect(await page.evaluate(async () => (await caches.keys()).length)).toBeGreaterThan(0);

  // In production the kill switch is deployed over sw.js. Registering it directly runs the same code.
  await page.evaluate(() => navigator.serviceWorker.register("/sw-kill-switch.js"));
  await expect
    .poll(
      () =>
        page.evaluate(async () => ({
          caches: (await caches.keys()).length,
          workers: (await navigator.serviceWorker.getRegistrations()).length,
        })),
      { timeout: 15_000 },
    )
    .toEqual({ caches: 0, workers: 0 });
});

test("online, a file with no hash in its name comes from the server, not an old copy", async ({
  page,
}) => {
  await visitUntilOfflineReady(page);
  const body = await page.evaluate(async () => {
    const cache = await caches.open("jontro-v1");
    await cache.put("/site.webmanifest", new Response("old copy"));
    return (await fetch("/site.webmanifest")).text();
  });
  expect(body).toContain('"name": "Jontro"');
});
