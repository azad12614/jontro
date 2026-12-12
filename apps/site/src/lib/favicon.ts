// Favicon and ICO (M3 step 9, D-111): the files in the ZIP and the HTML that links them.

/** The names for the tool's outputs, in the engine's order: the ICO, then `PNG_SIZES`. */
export const FAVICON_NAMES = [
  "favicon.ico",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "android-chrome-192x192.png",
  "android-chrome-512x512.png",
] as const;

export const MANIFEST_NAME = "site.webmanifest";

/** The lines to paste into a page's `<head>`, for the files at the site's root. */
export const FAVICON_HTML = [
  '<link rel="icon" href="/favicon.ico" sizes="any">',
  '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
  '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  `<link rel="manifest" href="/${MANIFEST_NAME}">`,
].join("\n");

/** The web app manifest naming the two Android icons. */
export function webManifest(): string {
  const icons = [192, 512].map((size) => ({
    src: `/android-chrome-${String(size)}x${String(size)}.png`,
    sizes: `${String(size)}x${String(size)}`,
    type: "image/png",
  }));
  return `${JSON.stringify({ icons }, null, 2)}\n`;
}
