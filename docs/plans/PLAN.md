# Jontro: Build Plan (v1.0)

Version 2, 10 December 2026. Milestones are in order, with no dates (team and hours are left open on purpose). What: `PRD.md`. How: `TECH.md`. Versions after v1.0: `ROADMAP.md`.

**[Estimate]** v1.0 (27 tools, D-027) takes about 140 to 150 hours in total. The hours per milestone below are rough.

## M0. Foundation (about 20 h)

1. Create the Bun workspace: `apps/site`, `packages/engine`.
2. Set up Astro with React, Tailwind v4 and shadcn/ui (Radix). The Astro build on Bun already passed a spike (`TECH.md` section 1).
3. Turn on strict TypeScript (pinned 6.0.3), ESLint and Prettier with the rules in `AGENTS.md`.
4. Commit the lockfile. Set `minimumReleaseAge` in `bunfig.toml`.
5. CI: format, lint, typecheck, `bun test`, Playwright (Chromium, Firefox, **WebKit**), Lighthouse CI, license check, knip, em dash check.
6. Deploy an empty site to Cloudflare from CI. Turn on Astro's CSP and add `_headers` as in `TECH.md` section 5 (no `script-src` in the header).
7. Add Cloudflare Web Analytics. Confirm the CSP allows only it.
8. Load the design tokens from `docs/DESIGN.md` (see `docs/mockups/tokens.css`) into the Tailwind theme, light and dark. Self-host Barlow, Barlow Condensed, Chivo Mono and Hind Siliguri, because the CSP allows no font host (D-029).

**Done when:** a "hello" tool page deploys from `main`, CI is green in all 3 browsers, and DevTools shows the CSP.

## M1. Tool shell (about 25 h)

1. Worker runner and message protocol (run, progress, done, error, cancel).
2. Shared island parts: drop zone, file list, options panel, progress bar, download (single file or ZIP), error messages. Build them, the header (All tools menu, search, theme switch) and the network log as drawn in `docs/mockups/` and specified in `docs/DESIGN.md`.
3. Shared tool page template: title, how-to, FAQ, Schema.org data, a "stays on your device" box.
4. File type parsing by magic bytes, with typed errors.
5. Encoder helper: wraps `convertToBlob` and **fails if `blob.type` is not the type asked for** (browsers silently fall back to PNG).
6. Service worker for offline use.

**Done when:** a dummy tool ("reverse the bytes") works end to end, offline, in all 3 browsers.

## M2. PDF set (about 35 h)

Merge, split, organize pages, image to PDF, PDF to image, watermark, page numbers and stamps, protect, unlock, compress, PDF to text, remove PDF metadata, crop/resize/margins, PDF inspector.

- Turn the spike learnings (`TECH.md` section 3) into tests first: compress, unlock, and metadata removal (delete the XMP object itself, not just its link).
- Compress: add real scanned PDFs to the fixtures and measure the cut.

**Done when:** all 14 pass their engine and Playwright tests. Unlock output reopens with no password in pdf-lib and poppler. Cleaned PDFs show no Info fields in `pdfinfo`.

## M3. Image set (about 40 h)

Compress (with target size), resize, convert, crop/rotate/flip, remove metadata (segment walker), watermark, blur and pixelate, filters (own pixel code), add text, border and rounded corners, favicon and ICO, image to Base64, combine and stitch.

- WebP on Safari: the `@jsquash/webp` fallback (D-028), tested in WebKit CI.
- Stitch: detect the canvas limit at runtime.

**Done when:** all 13 pass their engine and Playwright tests. A JPEG with GPS data comes out with no EXIF, the same pixels, and its colour profile kept.

## M4. Launch (about 20 h)

1. Home page: the 27 tools, the privacy promise, the "try it with Wi-Fi off" demo.
2. Privacy page: how the CSP works, and how to check it in DevTools. Credits page: every third-party license.
3. Test on a mid-range laptop (8 GB RAM). Set file size limits from what breaks. Check that pages still render on a phone.
4. Sitemap, robots.txt, Open Graph images.
5. Choose and connect the domain (D-024).
6. Every tool page passes the Lighthouse budget.
7. Tag `v1.0.0` and write `CHANGELOG.md`.

**Done when:** the site is live on its domain.

## After v1.0

See `ROADMAP.md`: v1.x (the rest of PDF and image, including own mozjpeg, Sign, OCR, background removal with its 10-photo gate, HEIC), v2 developer tools, v3 math and utilities, v4 Office conversion.
