# Jontro: Build Plan v0 (the v1.0 build)

**History.** This is the plan that built v1.0 (the v0.x work, milestones M0 to M4). v1.0.0 is released (D-140). The open launch steps and all later work are in `PLAN.md`.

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

**Progress:** M1 done (11 December 2026). Next: M2.

- Step 1 done (11 December 2026): the Worker protocol and runner, and the reverse-bytes dummy tool, tested in Bun with a real Worker.
- Step 2 done: the tool registry, with tests.
- Step 3a done: the header menu and full search, no React. The home page JS is 84.2 KB of 100 KB.
- Step 3b done: the network log, live from Resource Timing (D-051).
- Step 3c-1 done: the input tray (picker, drop anywhere, paste) and the reverse-bytes test page.
- Step 3c-2 done: the Worker runs in the page, preloaded when idle, with the key, progress, cancel and the Working, Done and Error panels.
- Step 4 done: output names (suffix, unique, NFC, no folder separators) and "never a bigger file", in the engine.
- Step 3c-3 done: download, one file or a ZIP with the step 4 names. Download is the Done key.
- Step 5 done: the shared tool page template, used by the test page. The test page measures 91.0 KB of 100 KB, after the ZIP code moved out of the page load. CI checks its budget on the test build (D-048).
- Step 6 done: WebP, BMP and GIF detection, and the PDF header found anywhere in the first 1024 bytes (poppler confirmed, PDF.js in M2).
- Step 7 done: encodeImage fails on a type fallback with a typed error. Confirmed in 3 browsers: JPEG turns transparency black, createImageBitmap applies EXIF orientation. Playwright's WebKit encodes WebP, so the Safari fallback stays unchecked.
- Step 8 done: own service worker and kill switch (D-054). Playwright proves the reverse-bytes page works end to end after the site server is stopped, in all 3 browsers, and that the kill switch clears every cache.
- After M1: D-056 dropped the shadcn button. The home page then measured 75.5 KB and the test page 80.9 KB (CI, 11 December 2026).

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

## M2. PDF set (about 35 h): done

Merge, split, organize pages, image to PDF, PDF to image, watermark, page numbers and stamps, protect, unlock, compress, PDF to text, remove PDF metadata, crop/resize/margins, PDF inspector.

**Progress:** all steps done (11 and 12 December 2026). The details live in the decisions named.

- Step 1: PDF.js 6.5.438 renders and reads text in our Worker in 3 browsers (D-062, D-063).
- Step 2: the fixtures in `packages/engine/fixtures/` (D-061, D-064).
- Step 3: `openPdf`, `openWithPassword`, `copyLosses`, `parsePageRanges` (D-065, D-066).
- Step 4: the `inspect` request, the page range field and the "will be lost" note (D-067).
- Step 5: PDF.js's own files from `/pdfjs/`, page render, the page preview (D-068 to D-070).
- Step 6: merge, split, organize (D-071 to D-073).
- Step 7: PDF to text, PDF to image, image to PDF (D-074 to D-076).
- Step 8: Unlock, Protect (D-077, D-078).
- Step 9: crop, watermark with the Latin text guard, page numbers (D-079 to D-081).
- Step 10: inspector, remove metadata, compress (D-082 to D-084). Compress cuts `scanned.pdf` by 24 to 28%, 61 to 64% and 84 to 85% across the 3 browsers.

**M2 gate passed (12 December 2026):** all 14 tools pass their engine and Playwright tests. Unlock output reopens with no password in pdf-lib and poppler. Protect output is refused without its password and opens with it in poppler and PDF.js. Remove metadata output shows no Info fields in `pdfinfo`. Every tool but Unlock refuses both protected fixtures. The code review fixed seven issues (masks in Compress, overlapping watermark ranges, the mark on tiny pages, PDF.js close errors and dot-only file names, old versions counted inside streams, a thumbnail that lost track of the open file). The ponytail audit then shared the one-PDF tray (`useSinglePdf`), the text field and the test fixture helpers.

**After the gate (12 December 2026):** the M2 audit (ponytail, Impeccable 15/20, axe) led to D-085 (a file that cannot be read is a typed error), D-086 (CI retries a flaky e2e test once, with a trace) and D-087 (a centred header with icon keys on phones, no Bangla word in the brand). Shared helpers replaced copied download, name and page-count code, and the type sizes follow DESIGN.md.

**D-063 confirmed on the live site (12 December 2026, after the M2 deploy):** the live Worker script is served with no `script-src` in its CSP, and PDF to text and the Split page preview work in Chromium, Firefox and WebKit with no CSP or WASM error. No fixture makes PDF.js load its WASM (JPEG 2000, JBIG2, colour profiles), so the check shows nothing blocks WASM, not that it ran.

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

## M3. Image set (about 40 h): done

Compress (with target size), resize, convert, crop/rotate/flip, remove metadata (segment walker), watermark, blur and pixelate, filters (own pixel code), add text, border and rounded corners, favicon and ICO, image to Base64, combine and stitch.

**Plan agreed (12 December 2026):** D-088 to D-095.

**Progress:** M3 done (12 December 2026). The M3 gate passed (below). Next: M4.

- Step 1a done (12 December 2026): the `@jsquash/webp` fallback encodes in our Worker in all 3 browsers and loads one `.wasm` file from our own origin (D-096). The stop rule passed.
- Step 1b done: Bangla in Hind Siliguri draws in our Worker in all 3 browsers through `addFont` (D-090 holds, with two rules in its comment). `canvasFits` finds the canvas limit (D-095). Halving step by step downscales cleanly, so `@jsquash/resize` stays out (D-097).
- Step 2 done: six image fixtures made with Pillow, with a test that our readers see them as stated. The fixtures: a phone JPEG with GPS, orientation 6, XMP, IPTC and a profile; a PNG and a WebP with every metadata chunk; an animated WebP; a large photo; a JPEG that grows when encoded again.
- Step 3 done: `decodeImage` (typed refusals, the first-frame flag) and `encodeOutput` (white or a chosen colour behind transparency in JPEG, the WebP fallback loaded only when needed, the D-089 switch as a parameter). "Never a bigger file" reuses `preferSmaller`. Image to PDF now decodes through `decodeImage`.
- Step 4a done: Convert image is live, built on the new shared parts (D-099, D-100): the output options parser, the format picker, before and after, `downloadFiles` for one file or a ZIP (PDF to image uses it too), and `?webp-fallback` (D-098).
- Step 4b done: Crop image is live in full (D-101): crop by box, ratio or circle, turn and flip, on the new region selector (D-094) with its geometry in `lib/region.ts`. `inspectImage` and `useSingleFile` are now shared.
- Cleanup done (between steps 4a and 4b): one shared label style (`styles.ts`, was 12 copies) and `downloadFiles` in Split and Reverse bytes (was 3 copies).
- Step 5 done:
  - 5a: Resize image is live (D-102), with `scaleImage` halving step by step (D-097) and the new error `image-too-large`.
  - 5b: Compress image is live (D-103), with the target-size search of D-091.
  - 5c: PDF to image saves WebP too (D-058), through `encodeOutput`, so `?webp-fallback` works there.
- Step 6 done: Remove photo metadata is live (D-104), on our own segment walkers for JPEG, PNG and WebP and our own EXIF reader (`exif-reader` needs Node's Buffer). The table is now one shared `ReportTable`, also used by the PDF inspector and Remove PDF metadata.
- Step 7 done:
  - 7a: Border and rounded corners is live (D-105). Crop, rotate and flip were done in step 4b.
  - 7b: Combine images is live (D-106). The scale-down to fit runs in Chromium and Firefox in the browser test, and the area limit in the engine test.
- Step 8 done:
  - 8a: Image filters is live (D-107), with the six of D-092 in our own pixel code and the Worker preview of D-093.
  - 8b: Blur and pixelate is live (D-108): many boxes, each with its own effect.
  - 8c: Watermark image is live (D-109): text in Latin and Bangla or an image, one mark or tiled, one image or a batch.
  - 8d: Add text is live (D-110), on the grid or in a caption bar, four fonts, Latin and Bangla.
- Step 9 done: Favicon and ICO (D-111) and Image to Base64 (D-112) are live.

**[Estimate]** With the feasibility factor (1.3 to 1.5), about 52 to 60 h. Steps are in order, shared parts first (D-088). Each step is one commit and under about 400 changed lines; split a step that grows past that.

1. **Setup and spikes.** Install `@jsquash/webp` and `exif-reader` when their first user arrives (knip), each a release at least 7 days old with a `TECH.md` section 1 line. Check in all 3 browsers: `@jsquash/webp` encodes in our engine Worker under the CSP; a switch forces that fallback (D-089, `?webp-fallback` since D-098); Hind Siliguri loads into the Worker with `FontFace` and draws Bangla with `fillText` (D-090); the canvas size limit is found at runtime (D-095); Canvas downscaling with `imageSmoothingQuality: "high"` is sharp enough, so `@jsquash/resize` stays out. **Stop rule:** if the WebP fallback cannot run in our Worker, stop and log a decision before going on. A failed font spike only switches D-090 to Latin only.
2. **Fixtures (D-037).** No personal data. A phone JPEG with GPS, EXIF orientation 6 and an ICC profile; a PNG with `tIME` and text chunks; a WebP with EXIF and XMP; an animated WebP; a large photo for compress; a small JPEG that compress would make bigger. `transparent.png`, `animated.gif` and `orientation-6.jpg` exist.
3. **Shared image engine.** Decode with typed errors and the first-frame note for animated images. Encode to JPG, PNG or WebP through `encodeImage`, with the WebP fallback (D-028). Transparent areas become white or a chosen colour in JPEG. Keep the original when the output is bigger (M1 step 4).
4. **Shared image site parts.**
   - **4a.** Batch tray for many images, the format and quality picker, the before and after preview. The shared output options, with `?webp-fallback` forcing the WebP fallback (D-098).
   - **4b.** The region selector (D-094): drag and resize with a pointer, arrow keys move the box, X, Y, width and height fields.
5. **Format tools:** convert, resize, compress with target size (D-091). Then WebP output in PDF to image (D-058).
6. **Metadata:** the segment walker for JPEG, PNG and WebP (`TECH.md` spike learning 4), the EXIF and GPS display with `exif-reader`, and Remove metadata. Pixels unchanged, colour profile and orientation kept, PNG `tIME` removed.
7. **Geometry tools:** crop, rotate and flip (circle crop gives PNG); border and rounded corners; combine and stitch with the output size shown and the scale-down to fit (D-095).
8. **Pixel tools:** filters with the six of D-092 and the Worker preview (D-093); blur and pixelate (original pixels gone); watermark (text or image, tile); add text with caption bar (D-090).
9. **Small output tools:** favicon and ICO (own ICO writer: 16, 32, 48, 256, PNG sizes and the HTML snippet), image to Base64.

**Done when:** all 13 pass their engine and Playwright tests. A JPEG with GPS data comes out with no EXIF, the same pixels, and its colour profile kept.

**M3 gate passed (12 December 2026):** all 13 tools pass their engine and Playwright tests (286 Bun tests, 413 Playwright tests in 3 browsers; 1 planned Firefox skip, the input tray paste). `phone-gps.jpg` comes out with no GPS, camera, author, XMP, IPTC or comment, the same RGBA pixels in all 3 browsers and the same image data bytes, and its ICC profile. One EXIF field stays: the orientation, so the photo shows the right way up (D-104).

## M4. Launch (about 20 h)

**Plan agreed (12 December 2026):** D-113 to D-124. Revised during the build: D-125 to D-133.

**Progress:** steps 1 to 6 and 8 are done. Step 8b is built, committed and passed the full gate (13 December 2026). Step 7 is built and waits for the laptop test. v1.0.0 is released on `workers.dev` (D-140). Step 9 waits for the domain. M4 stays open, and the site stays live on `workers.dev`.

- Step 1a done (12 December 2026): `site` is the `workers.dev` address in `astro.config.ts`, and the empty `faq` slot is gone from `ToolLayout.astro`.
- Step 1b done: every tool page moved under `/pdf/` or `/images/` by its registry category. `toolPath` builds every link. `public/_redirects` sends each old `/tools/<slug>/` URL there with a 301 (D-121).
- Step 2 done: the registry is in demand order (D-120). `/pdf/` and `/images/` list every tool of their category in a numbered grid. The menu shows 7 tools per column and an "All N" link. The tool page breadcrumb finds its category in the registry by the page path and links to it.
- Step 3 done: the home page follows the mockup, with no search field of its own (D-124). It has "Most used" (the top 4 of each category, in turn), a band per category with its first 8 tools and "See all N tools", and the v2, v3 and v4 rows.
- Step 4 done: `/privacy/` (the CSP read from `_headers`, what it cannot block, the DevTools steps) and `/credits/` (every shipped package and its license text, built from the license check, D-125), linked from the header and the footer.
- Step 5 done: every tool page carries `WebApplication` and `BreadcrumbList` JSON-LD, built from the registry by `lib/schema.ts` (D-117). The empty `schema` slot is gone from `ToolLayout.astro`.
- Step 6 done: `/sitemap.xml` (every public page, checked against `src/pages` by a test) and `/robots.txt` are built from `lib/seo.ts`. Every indexed page has a canonical link and Open Graph tags. The three share images are in `public/og/`, and tool and category pages use their category's image (D-115).
- Step 7 built, with estimated values (D-126): the input tray warns above a size. It refuses a file past the size, count or batch limit of its input kind (PDF or image), and names the file and the reason. Every page in the sitemap renders at 360px with no sideways scroll.
  - **Still open:** the 8 GB laptop test, which confirms or replaces the values in `lib/limits.ts` before step 9.
- Step 8 done: Lighthouse CI (`@lhci/cli` 0.16.1) is its own CI job and gates deploy (D-119).
  - Every page in `dist/` scores 90+ on the desktop profile or the job fails. The 404 page skips SEO, since it is `noindex`. The phone profile only logs.
  - First run: desktop 0.99+ performance, 1 accessibility, 0.96 best practices, 1 SEO on every indexed page. Phone 0.95+.
  - Two dev-only licenses came with it (D-127).
- Step 8b built and committed (13 December 2026), all five parts: the shared side panel, chips, two-line radio, dropdown and Output group, the Display title and the proof line (1); page counts, the home log strip and the footer line (2); the Photo Stage on the 6 one-image tools (3); the critique fixes and the page grid (4); the docs (5).
  - Kept from the plan: the crop box has 4 corner handles, not the 8 of the Photo Stage picture in `DESIGN.md`; edge handles would need new drag rules.
  - Organize's page actions stay in the side panel. On phones the sticky row holds the count and an "Options and run" link, as the same buttons twice would confuse screen readers.
  - Full gate passed on the working tree on `c1c5106`: 302 Bun tests, 470 Playwright tests in 3 browsers, desktop Lighthouse 1 performance on every page, phone 0.94+.
- Final review (13 December 2026): fixed the Worker request count (D-138), rotated JPG watermarks, the blur preview strength, old previews piling up and the Crop PDF overflow. The service worker now loads unhashed files network first. Full gate passed (`docs/research/gate-results-2026-12-13-2d28e77.md`): 306 Bun tests, 491 Playwright tests in 3 browsers, desktop Lighthouse 1 performance on every page, phone 0.94+.
  - Then fixed: the three P2 findings of the design audit (the side panel on short screens, D-139, focus after Remove, and controls under 44 px), and a Run that could answer "A job is already running" right after a file was added (two previews share one Worker). The full gate passed after these fixes (commit `4c69375`): 307 Bun tests, 500 Playwright tests in 3 browsers, desktop Lighthouse 1 performance on every page.
- Step 9 started without the domain (13 December 2026), which the user cannot buy yet. `CHANGELOG.md` has the dated v1.0.0 entry (D-140), the README is current, and the switch is prepared (below).

Open steps moved to `PLAN.md`.

**[Estimate]** With the feasibility factor (1.3 to 1.5), about 26 to 30 h. Steps are in order, shared parts first. Each step is one commit and under about 400 changed lines; split a step that grows past that.

1. **Site URL and routes.**
   - **1a.** Set `site` in `astro.config.ts` to the `workers.dev` address, the one place the domain lives until step 9 (D-113). Remove the empty `faq` slot from `ToolLayout.astro` (D-116).
   - **1b.** Move every tool page from `/tools/<slug>/` to `/pdf/<slug>/` or `/images/<slug>/` by its registry category (D-121). One path helper in the registry builds every link. A 301 redirect from each old URL (check first that Workers static assets honour `_redirects`; read the installed docs). Update the e2e tests, the search and every link.
2. **Category pages and the All tools menu.** The PDF and image pages at `/pdf/` and `/images/` (D-121), each listing every tool of its category, built from the registry with the Category Band (`DESIGN.md`). The menu keeps 7 tools per column, now in the registry's demand order, with an "All N" link to each category page (D-049, D-120). The tool page breadcrumb takes its category from the registry, not a label typed on each page, and the category becomes a link to its category page in Signal Blue (`DESIGN.md`, Navigation). The Schema.org breadcrumb in step 5 adds Home in front.
3. **Home page** from `docs/mockups/index.html`: the hero with the privacy promise, the "Most used" band (the demand order, D-120), the PDF and image bands (reusing step 2), the "try it with Wi-Fi off" demo with the network log, and the "Coming in v2, v3, v4" rows (D-114).
4. **Privacy and credits pages.** Privacy: how the CSP works, what it does not block (navigation, D-033), and how to watch the network tab in DevTools. Credits: every third-party license, generated at build time from the license check data (D-119). The header gets its "How privacy works" link, and the footer its privacy and credits links (DESIGN.md, Navigation and Footer).
5. **Schema.org** on every tool page: `WebApplication` and `BreadcrumbList` JSON-LD from the registry (D-117).
6. **Sitemap, robots.txt, Open Graph.** Canonical links and Open Graph tags on every page, with three static images: the site, PDF tools, image tools (D-115).
7. **Limits.** Test every tool on a mid-range laptop (8 GB RAM). Replace the 200 MB placeholder with a soft (warn) and a hard (refuse, typed error) limit per category from what breaks (D-118). Measure the batch too: the most files and total bytes per category, and refuse files past it with a typed error (D-123). Check that every page still renders on a phone.
8. **Lighthouse CI** (`@lhci/cli`): every page scores 90+ on the desktop profile or CI fails; mobile scores go to the log only (D-119). The JS size check stays.
   - **8b. Match the mockups and fix the layout** (added 13 December 2026, D-128 to D-133). A screenshot check and a layout critique (`.impeccable/critique/`) found the site and the mockups apart. **[Estimate]** about 15 to 25 h more for M4. Five commits, each under about 400 lines (split one that grows past it):
     1. Shared parts, then used on every tool: the side panel (D-129: its frame, chips for short options, the two-line radio with a hint, a dropdown only for 5 or more choices, the collapsed "Output" group on image tools, sticky on wide screens with the key pinned at its bottom, and the proof line in the Done panel), and one Display class for every page title at 48 to 76px with balanced lines (D-131). A side panel taller than the viewport scrolls inside itself, at most the viewport height minus 32px (the header does not stick), and its key stays pinned. Check it at 1366 x 768 on Watermark PDF and Page numbers. This commit also takes F6 from D-132 (Watermark image drops its Before and After pair), so that page has JS headroom before the Output group and the chips add theirs.
     2. "N pages · size" in every PDF file row and the full-width home log strip (D-131), and the footer line (D-130).
     3. The Photo Stage on the 6 one-image tools (D-128), with their e2e tests.
     4. The layout fixes from the critique (D-132, except F6, done in commit 1), and the page grid on the 5 page-choosing tools, full height on phones (D-133). On phones the header, the sticky preview (F5) and the sticky action row (D-133) must leave room for the controls. Check it at 360 x 640 on Watermark PDF, which has both.
     5. Docs: `DESIGN.md` (Chips, the two-line radio, the footer, the page grid that replaces the one-column rule of D-070), and a note in `docs/mockups/README.md` that marks `pages.html` and `organize.html` as replaced by D-133 and lists the kept differences: the grey "Coming in vN" labels, the half-circle theme icon, the Compress PDF layout, no Related tools row (D-122).
     - After each commit run the JS size check: Watermark image was at 94.9 KB of 100 KB when this was planned; after 8b the largest page is Blur and pixelate at 97.2 KB. After the last one, run the full gate (check, Playwright, Lighthouse) and save a new `docs/research/gate-results-<date>-<commit>.md`.
9. **Launch.** Choose, buy and connect the domain (D-113, D-024), set `site` to it (the v1.0.0 tag came first, D-140). The switch, once the domain is bought (checked 13 December 2026: no code, test or public file names the host):
   - **User:** buy the domain (Cloudflare Registrar keeps the DNS on Cloudflare). **[Claim]** Give the CI deploy token edit rights on Workers routes for the new zone, or connect the domain once in the dashboard. Create a Web Analytics site for the new hostname if the old token does not count it.
   - **Code:** `site` in `apps/site/astro.config.ts`. A `routes` entry `{ "pattern": "<domain>", "custom_domain": true }` in `apps/site/wrangler.jsonc`, and its comment. The beacon token in `CloudflareAnalytics.astro` if it changed. The address in `README.md`, `ROADMAP.md` and this file. A decision line that answers D-024.
   - **Release:** run the full gate (check, Playwright, Lighthouse), save `docs/research/gate-results-<date>-<commit>.md`, and add a patch release entry to `CHANGELOG.md` with its tag.
   - **Live check:** the domain loads, the CSP header is sent, `/sitemap.xml` names the domain, a tool works offline. Then decide whether `workers.dev` stays on.

**Done when:** the site is live on its domain.

## After v1.0

See `ROADMAP.md`: v1.1 (the four fixes before v2, FAQ and Related tools), v1.2 (new PDF tools, including Sign), v1.3 (new image tools, including background removal with its 10-photo gate), v1.4 (formats and engines: OCR, HEIC, AVIF, own mozjpeg), then v2 developer tools, v3 math and utilities, v4 Office conversion.
