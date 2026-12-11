# Jontro: Build Plan (v1.0)

Version 2, 10 December 2026. Milestones are in order, with no dates (team and hours are left open on purpose). What: `PRD.md`. How: `TECH.md`. Versions after v1.0: `ROADMAP.md`.

**[Estimate]** v1.0 (27 tools, D-027) takes about 140 to 150 hours in total. The hours per milestone below are rough. A feasibility review (10 December 2026) expects 1.3 to 1.5 times this, about 190 to 220 hours [Estimate], because each tool also needs a fixture, an engine test and Playwright tests in 3 browsers.

## M0. Foundation (about 20 h): done

Local work first. The GitHub and Cloudflare setup waits until step 10, because only CI and deploy need it.

**Progress:** M0 done (11 December 2026). All 12 steps are done and the done-when line is met on the live site https://jontro.azad-jishan2003.workers.dev, checked in Chromium, Firefox and WebKit. CI deploys `main` after the checks and Playwright pass. The deploy token needs only Workers Scripts Edit (D-043). Web Analytics records page views, and the CSP allows only its two hosts. The hello page became an "under construction" home page and a 404 page (D-046). Next: M1.

1. Bun workspace (`apps/site`, `packages/engine`), the MIT `LICENSE` file (D-008), the Bun version pinned in `packageManager`, and `bunfig.toml` with `minimumReleaseAge` (7 days). Commit the lockfile.
2. Astro with React, Tailwind v4 and shadcn/ui (Radix), and a "hello" tool page (replaced by the home page, D-046). The Astro build on Bun already passed a spike (`TECH.md` section 1).
3. **CSP spike (D-033).** Astro's meta CSP with `default-src 'self'`, plus `_headers` as in `TECH.md` section 5 (no `script-src`, `style-src` or `default-src` in the header). A Playwright test checks that the island works, and that fetch, image, audio, iframe and font loads to another host are blocked. **Stop rule:** if the island breaks or a load gets through, stop and log a decision before going on.
4. Strict TypeScript (pinned 6.0.3), ESLint and Prettier with the rules in `AGENTS.md`.
5. Engine skeleton: one `bun test` on a fixture file, the fixtures folder, and the network ban lint (`no-restricted-globals`).
6. Local gates: `bun run check`, the `lefthook` pre-push hook, `knip`, the em dash check, the license check with the two allowlists (D-038), and the JS size check (gzipped JS per page in `dist/`, 100 KB limit, D-034).
7. Playwright in Chromium, Firefox and **WebKit**, all three native. WebKit needed one system library on this machine (`libavif16`), so no Docker image (D-042).
8. **Fonts (D-041).** Barlow, Barlow Condensed, Chivo Mono and Hind Siliguri from exact-pinned `@fontsource` packages, served from our own domain, because the CSP allows no font host (D-029). The license check then covers them (OFL-1.1).
9. Design tokens from `docs/DESIGN.md` (see `docs/mockups/tokens.css`) in the Tailwind theme, light and dark, using the step 8 fonts.
10. **The user: GitHub and Cloudflare setup (D-043).**
    1. Public GitHub repo `azad12614/jontro`, linked locally as `origin`. **Done.**
    2. Cloudflare **account** API token (Account settings, Account API tokens, Create token, Start from scratch). **Done**, expires 11 December 2027:
       - Name `jontro-deploy`.
       - Permission: **Workers Scripts, Edit**, nothing else. **[Fact, Cloudflare permissions reference]** it "grants write access to Cloudflare Workers scripts". Ignore its "Legacy" label: the docs do not yet say what the new "Workers" levels (Editor, Admin) allow.
       - Resources: the one account. Expiry: 1 year. No IP filter (GitHub runner IPs change).
       - If the step 12 deploy fails for a missing right, add only that right. Cloudflare's GitHub guide uses the "Edit Cloudflare Workers" template (11 permissions). Use it only as a last resort, with a decision line.
    3. GitHub secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` (the names in Cloudflare's GitHub Actions guide). Set them in tmux with `gh secret set <NAME>`, so the values stay out of chat and shell history. **Done.**
    4. Check: `gh secret list` shows both names. **Done.**
11. CI on GitHub Actions: the step 6 gates, `bun test`, the build, and Playwright in 3 browsers. Actions pinned to commit SHAs. No update bot (D-044).
12. Deploy from `main` with `wrangler` (static assets config). Then create the Web Analytics site for the new `workers.dev` hostname (it needs a hostname, so it moved here from step 10) and add its beacon (manual snippet, `TECH.md` section 5) and confirm the CSP allows only it.

**Done when:** the "under construction" home page (D-046) deploys from `main`, CI is green in all 3 browsers, DevTools shows the CSP, and the CSP test passes: islands still work with `default-src 'self'` in the meta policy, and fetch, image, audio, iframe and font loads to another host are all blocked (D-033).

## M1. Tool shell (about 25 h): done

**Progress:** step 1 done (11 December 2026): the Worker protocol and runner, and the reverse-bytes dummy tool, tested in Bun with a real Worker. Step 2 done: the tool registry, with tests. Step 3a done: the header menu and full search, no React. The home page JS is 84.2 KB of 100 KB. Step 3b done: the network log, live from Resource Timing (D-051). Step 3c-1 done: the input tray (picker, drop anywhere, paste) and the reverse-bytes test page. Step 3c-2 done: the Worker runs in the page, preloaded when idle, with the key, progress, cancel and the Working, Done and Error panels. Step 4 done: output names (suffix, unique, NFC, no folder separators) and "never a bigger file", in the engine. Step 3c-3 done: download, one file or a ZIP with the step 4 names. Download is the Done key. Step 5 done: the shared tool page template, used by the test page. The test page measures 91.0 KB of 100 KB, after the ZIP code moved out of the page load. CI checks its budget on the test build (D-048). Step 6 done: WebP, BMP and GIF detection, and the PDF header found anywhere in the first 1024 bytes (poppler confirmed, PDF.js in M2). Step 7 done: encodeImage fails on a type fallback with a typed error. Confirmed in 3 browsers: JPEG turns transparency black, createImageBitmap applies EXIF orientation. Playwright's WebKit encodes WebP, so the Safari fallback stays unchecked. Step 8 done: own service worker and kill switch (D-054). Playwright proves the reverse-bytes page works end to end after the site server is stopped, in all 3 browsers, and that the kill switch clears every cache. **M1 done.** After D-056 dropped the shadcn button, the home page measures 75.5 KB and the test page 80.9 KB (CI, 11 December 2026). Next: M2.

1. Worker runner and message protocol (run, progress, done, error). Cancel terminates the Worker.
2. Tool registry: one list of the 27 tools (slug, name, category, one-line description) in `apps/site/src/lib/tools.ts`. The menu, search, home page, category pages and sitemap all read from it.
3. Shared page parts, as drawn in `docs/mockups/` and specified in `docs/DESIGN.md`. M0 already built the page frame (`BaseLayout.astro`: rail, brand, footer) and the theme switch (D-046). Three parts, one commit each, each under about 400 changed lines (PR size rule):
   - **3a. Header:** the All tools menu and the search, both reading the registry from step 2. Plain scripts, no React (D-047). Search is the full version from `DESIGN.md`: results grouped by category with a count, arrow keys, Enter, Esc, and "/" to focus (D-050). The menu hides its "All N" links until the category pages exist in M4 (D-049). Measure the JS budget after this part.
   - **3b. Network log:** the collapsible strip that lists every request the page makes, analytics included.
   - **3c. Tool parts (React islands).** Built in this order, one commit each (D-053):
     - **3c-1. Input:** drop zone (drag and drop, file picker and paste), file list, and the `jontro:file-added` event for the network log. Also a bare reverse-bytes test page (test build only, D-048) to test the parts on. Step 5 later wraps it in the full template.
     - **3c-2. Run:** the Worker loaded in a page and preloaded when the page is idle (D-052), the Run button, progress bar, cancel, and the Working, Done and Error panels. They drive the runner from step 1.
     - **Then step 4** (the output naming rules), because 3c-3 needs them.
     - **3c-3. Output:** download, single file or ZIP, with the step 4 names.
4. Shared output rules (D-037): file names with a suffix (`scan-compressed.jpg`), unique UTF-8 names inside a ZIP (`scan-2.jpg`), and "never a bigger file" (keep the original and say so).
5. Shared tool page template on `BaseLayout.astro`: title, lead, tool frame, limits line, network log, how-to, a "stays on your device" box, and slots for the FAQ and Schema.org data (content in M4, D-047). A large file shows a warning. The limit is a placeholder until M4 step 3. The reverse-bytes dummy tool page uses this template. It builds only with a test build flag, for development and Playwright, never in production. Its offline test and its JS budget check run on that test build (D-048).
6. File type parsing by magic bytes, with typed errors. PDF, PNG and JPEG exist from M0 step 5. Accept the PDF header anywhere in the first 1024 bytes, not only at byte 0 (D-037). Add WebP, BMP and GIF, the other v1.0 inputs (`PRD.md`).
7. Encoder helper: wraps `convertToBlob` and **fails if `blob.type` is not the type asked for** (browsers silently fall back to PNG).
8. Service worker for offline use, with a kill switch from day one: a no-op service worker that clears every cache, ready to deploy if a release breaks (D-036). The full update path comes in v1.x (D-035). A Playwright test loads a tool page, goes offline, and runs the tool in all 3 browsers.

Confirm the four M1 claims in `TECH.md`, "File format claims to verify" (D-037), with tests: the PDF header within 1024 bytes (step 6), black JPEG fill under transparency (step 7), `createImageBitmap` EXIF orientation, and UTF-8 names in a ZIP (steps 4 and 3c-3).

**Done when:** a dummy tool ("reverse the bytes") works end to end, offline, in all 3 browsers, and its page, with the full header and shell, measures under the JS budget (100 KB gzipped before the engine loads). If it is over, decide before M2: a plain non-React header, fewer Radix parts, or a new budget (D-032).

## M2. PDF set (about 35 h)

Merge, split, organize pages, image to PDF, PDF to image, watermark, page numbers and stamps, protect, unlock, compress, PDF to text, remove PDF metadata, crop/resize/margins, PDF inspector.

**Progress:** step 1 done (11 December 2026). PDF.js 6.5.438 renders a page and reads its text inside our Worker in all 3 browsers (a test-build probe page). Its worker code posts a handshake, which the runner now skips (D-062). WASM needs no CSP change (D-063). PDF.js reads the PDF with junk before its header. `qpdf` 11.9.0 is installed. Step 2 done: the encrypted (AES-256 and RC4), form, bookmarks, incremental-update, signed (D-061), rich-metadata, JPEG 2000 and real scanned (D-064) PDFs, and a transparent PNG, are in `packages/engine/fixtures/`. Every one is detected as its type and opens in PDF.js; the user-password one asks for its password. Step 3 done: `@cantoo/pdf-lib` 2.11.1 installed; `openPdf` refuses encrypted PDFs and `openWithPassword` (Unlock) never tries an empty password (D-065, D-066); `copyLosses` and `parsePageRanges`; all tested on the fixtures. Open: confirm D-063 on the live site after the next deploy (WASM compiles in the tool Worker under the `_headers` CSP). Step 4 done: an `inspect` request in the Worker protocol (D-067) gives the page the page count and copy losses as soon as a PDF is added, and refuses a protected or broken PDF at once. The page range field and the "will be lost" note are shared parts, proven on a pdf-shell test page in 3 browsers. Step 5a done: PDF.js's fonts, cmaps and WASM decoders are served from `/pdfjs/` and fetched by our own factory, without the GPL Liberation fonts (D-068); PDF.js refuses protected PDFs too. Step 5b done: the `render` request draws one page as an `ImageBitmap`, with the PDF kept open in the Worker; the real drawing is proven in browsers in 5c. Step 5c done: the page preview (D-070, mockup `docs/mockups/pages.html`): one column in a scroll box, drawn only near the view, zoom 50% to 150%, a "Page N of M" tag that follows the scroll. A run waits for a page that is drawing. Step 5 is done. Step 6 runs merge, then split, then organize, each its own commit (D-071). Step 6a done: Merge PDF is the first real tool page, `/tools/merge-pdf/`. Step 6b done: Split PDF in four modes, with pages chosen in the preview (D-072). Step 6c done: Organize pages, acting on chosen pages (D-073). Step 6 is done. Step 7 runs PDF to text, then PDF to image, then image to PDF, each its own commit (D-074). Step 7a done: PDF to text. Step 7b done: PDF to image (D-075). Step 7c done: image to PDF (D-076). Step 7 is done. Step 8 runs Unlock, then Protect, each its own commit (D-077). Step 8a done: Unlock PDF. Step 8b done: Protect PDF (D-078). Step 8 is done. Step 9 runs crop, resize and margins first, then watermark (with the Latin text guard), then page numbers and stamps, each its own commit. Step 9a done: Crop PDF (D-079). Step 9b done: Watermark PDF, with the Latin text guard (D-080). Step 9c done: page numbers and stamps (D-081). Step 9 is done. Step 10 runs the inspector first, then remove metadata (reusing its reader), then compress, each its own commit (D-082). Step 10a done: PDF inspector. Step 10b done: remove PDF metadata (D-083). Step 10c done: compress PDF (D-084), measured on `scanned.pdf`: 24 to 28% (less), 61 to 64% (recommended), 84 to 85% (extreme) across the 3 browsers. Step 10 is done.

**[Estimate]** With the feasibility factor (1.3 to 1.5), about 45 to 53 h. Steps are in order, shared parts first (D-057). Each step is one commit and under about 400 changed lines; split a step that grows past that.

1. **Setup and PDF.js spike.** Install `pdfjs-dist` (release at least 7 days old, a `TECH.md` section 1 line). `@cantoo/pdf-lib` waits for step 3, its first user, because knip fails on an unused package. Install `qpdf` on this machine to make fixtures (D-059). Then check two claims in `TECH.md` in all 3 browsers: PDF.js renders a page and reads its text inside our own Worker with `OffscreenCanvas`, and whether its WASM needs a CSP change. **Stop rule:** if PDF.js cannot render inside our Worker, stop and log a decision before going on.
2. **Fixtures (D-037).** No personal data. An owner-password (restricted) PDF and a user-password PDF made with `qpdf`, a signed PDF (a public sample, D-061), a form PDF, a bookmarked PDF, a PDF with an incremental update that holds old metadata, and real scanned PDFs for compress. PDF.js opens `junk-before-header.pdf` (closes the M1 claim).
3. **Shared PDF parts, engine.** Open a PDF with typed errors: every tool but Unlock refuses an encrypted PDF (`protected-pdf`, D-066), Unlock opens one with its password (`needs-password`, `wrong-password`), and a broken file fails (`broken-pdf`). A page range parser (`1-3, 5, 8-`). A check that lists what a copy would lose: form fields, bookmarks, a signature.
4. **Shared PDF parts, site.** The page range field and the "will be lost" warning, on the M1 tool template. The password field is Unlock's own (step 8, D-066).
5. **Page render and thumbnails.** An engine function renders one page to an image with PDF.js. It refuses an encrypted PDF like `openPdf` (PDF.js would open a restricted one, D-066). The site shows a page preview (one column, D-070). PDF to image, organize and split reuse both.
6. **Structure tools:** merge, split, organize pages. The signed and form fixtures show the warning.
7. **Conversion tools:** image to PDF (the EXIF orientation claim), PDF to image (JPG and PNG only, WebP in M3, D-058), PDF to text.
8. **Security tools:** protect and unlock, with Unlock's password field. Turn the unlock spike learning into a test first. Every tool built so far refuses the restricted and user-password fixtures (D-066).
9. **Page content tools:** watermark, page numbers and stamps, crop/resize/margins. Text outside WinAnsi (for example Bangla) fails before the run with a typed error and the message "Latin text only for now". It never crashes or writes broken glyphs (D-036). Unicode support comes in v1.x (D-035).
10. **Clean and inspect tools:** remove PDF metadata, PDF inspector, compress. Turn the metadata and compress spike learnings into tests first (delete the XMP object itself, not just its link). Metadata removal also clears annotation authors, embedded files, the document ID and old saved versions. Compress measures the cut on the scanned fixtures.

**Done when:** all 14 pass their engine and Playwright tests. Unlock output reopens with no password in pdf-lib and poppler. Protect output opens with its password in poppler and PDF.js, and not without it. Cleaned PDFs show no Info fields in `pdfinfo`.

## M3. Image set (about 40 h)

Compress (with target size), resize, convert, crop/rotate/flip, remove metadata (segment walker), watermark, blur and pixelate, filters (own pixel code), add text, border and rounded corners, favicon and ICO, image to Base64, combine and stitch.

- WebP on Safari: the `@jsquash/webp` fallback (D-028), tested in WebKit CI. Then add WebP output to PDF to image (D-058).
- Stitch: detect the canvas limit at runtime.
- Fixtures and tests for the file format rules (D-037): a phone JPEG with EXIF orientation 6 through remove metadata and image to PDF (right way up), a transparent PNG to JPEG (white, not black), an animated GIF (first-frame notice), a PNG with a `tIME` chunk, and a compress run that would grow the file (original kept).

**Done when:** all 13 pass their engine and Playwright tests. A JPEG with GPS data comes out with no EXIF, the same pixels, and its colour profile kept.

## M4. Launch (about 20 h)

1. Home page: the 27 tools, the privacy promise, the "try it with Wi-Fi off" demo. The PDF and image category pages, from the registry, and the menu's "All N" links to them (D-049).
2. Privacy page: how the CSP works, what it does not block (navigation, D-033), and how to watch the network tab in DevTools. Credits page: every third-party license.
3. Test on a mid-range laptop (8 GB RAM). Set file size limits from what breaks. Check that pages still render on a phone.
4. Sitemap, robots.txt, Open Graph images. The FAQ and Schema.org data on every tool page (D-047).
5. Choose and connect the domain (D-024).
6. Add Lighthouse CI (D-034). Every tool page scores 90+ and stays under the JS budget.
7. Tag `v1.0.0` and write `CHANGELOG.md`.

**Done when:** the site is live on its domain.

## After v1.0

See `ROADMAP.md`: v1.x (the rest of PDF and image, including own mozjpeg, Sign, OCR, background removal with its 10-photo gate, HEIC), v2 developer tools, v3 math and utilities, v4 Office conversion.
