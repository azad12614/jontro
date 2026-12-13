/**
 * What search engines and link previews read (PLAN-v0.md M4 step 6): the sitemap, robots.txt and the
 * Open Graph images (D-115). Every URL is built from `site` in `astro.config.ts` (D-113).
 */
import { CATEGORIES, categoryPath, TOOLS, type ToolCategory, toolPath } from "@/lib/tools";

/** The share image of a page: the site image, or the image of its tool category (D-115). */
export type ShareImage = "site" | ToolCategory;

/** Static PNGs in `public/og/`, 1200 x 630, made once (D-115). */
export const SHARE_IMAGES = {
  site: { path: "/og/site.png", alt: "Jontro: tools that never upload your files." },
  pdf: { path: "/og/pdf.png", alt: "Jontro PDF tools. Your files are never uploaded." },
  image: { path: "/og/image.png", alt: "Jontro image tools. Your files are never uploaded." },
} as const satisfies Record<ShareImage, { path: string; alt: string }>;

/** Every public page, in the order the site shows them. The 404 and test pages stay out. */
export function sitemapPaths(): string[] {
  return [
    "/",
    ...CATEGORIES.map(({ id }) => categoryPath(id)),
    ...TOOLS.map(toolPath),
    "/privacy/",
    "/credits/",
  ];
}

export function sitemapXml(site: URL): string {
  const urls = sitemapPaths().map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

export function robotsTxt(site: URL): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", site).href}\n`;
}
