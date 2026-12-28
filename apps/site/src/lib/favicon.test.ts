import { expect, test } from "bun:test";
import { PNG_SIZES } from "@jontro/engine/favicon/favicon";

import { FAVICON_HTML, FAVICON_NAMES, webManifest } from "./favicon";

test("one name for the ICO and each PNG, and every linked file is in the ZIP", () => {
  expect(FAVICON_NAMES).toHaveLength(1 + PNG_SIZES.length);
  const linked = [...FAVICON_HTML.matchAll(/href="\/([^"]+)"/g)].map((match) => match[1]);
  for (const name of linked) {
    expect([...FAVICON_NAMES, "site.webmanifest"]).toContain(name ?? "");
  }
});

test("the manifest names the two Android icons", () => {
  const parsed: unknown = JSON.parse(webManifest());
  expect(parsed).toEqual({
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  });
});
