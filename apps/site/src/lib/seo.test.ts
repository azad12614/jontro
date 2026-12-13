import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { robotsTxt, SHARE_IMAGES, sitemapPaths, sitemapXml } from "./seo";

const SITE = new URL("https://example.com");
const PAGES = join(import.meta.dir, "../pages");

/** `pdf/merge-pdf.astro` is served at `/pdf/merge-pdf/`, and `pdf/index.astro` at `/pdf/`. */
function pagePath(file: string): string {
  const route = file.replace(/\.astro$/, "").replace(/(^|\/)index$/, "");
  return route === "" ? "/" : `/${route}/`;
}

describe("sitemapPaths", () => {
  test("lists every public page in src/pages, and nothing else", () => {
    const pages = [...new Bun.Glob("**/*.astro").scanSync(PAGES)]
      .filter((file) => file !== "404.astro" && !file.startsWith("test/"))
      .map(pagePath);
    expect([...sitemapPaths()].sort()).toEqual(pages.sort());
  });
});

describe("sitemapXml", () => {
  test("gives each page a full URL on the site", () => {
    const xml = sitemapXml(SITE);
    expect(xml).toStartWith('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<url><loc>https://example.com/</loc></url>");
    expect(xml).toContain("<url><loc>https://example.com/images/compress-image/</loc></url>");
    expect(xml.match(/<url>/g)).toHaveLength(sitemapPaths().length);
  });
});

describe("robotsTxt", () => {
  test("allows every crawler and points to the sitemap", () => {
    expect(robotsTxt(SITE)).toBe(
      "User-agent: *\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\n",
    );
  });
});

describe("SHARE_IMAGES", () => {
  test("each share image is a file in public/", () => {
    for (const { path } of Object.values(SHARE_IMAGES)) {
      expect(existsSync(join(import.meta.dir, "../../public", path))).toBe(true);
    }
  });
});
