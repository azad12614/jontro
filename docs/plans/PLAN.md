# Jontro: Build Plan (v1)

13 December 2026. What comes after the v1.0 build. The build itself is in `PLAN-v0.md`. The item lists and why each waits are in `ROADMAP.md`. How: `TECH.md`.

**Current: v1.2.**

## Rules for every release

- One step is one commit, under about 400 changed lines.
- A new tool has an engine test on a real fixture file and a Playwright test.
- Each tool page stays under 100 KB of JavaScript before the engine loads (D-034). Largest page is Watermark PDF at 98.5 KB gzipped (1.5 KB left, 28 December 2026).
- A release ends with the full gate (check, Playwright, Lighthouse), a `CHANGELOG.md` entry and a tag (D-025).

## v1.0: finish the launch

v1.0.0 is released on the `workers.dev` address (D-140). One step of milestone M4 is open.

**Progress:** M4 step 9 (domain) open. The 8 GB laptop limits test (M4 step 7) moved to after v1.4 (D-151). Next: v1.1.

1. **Domain (M4 step 9).** Buy the domain, connect it, and release the move as a patch version. The steps are in `PLAN-v0.md`, M4 step 9.

**Done when:** the site is live on its domain.

## v1.1: fixes before v2, and page features

The PDF gaps come from the devil's advocate review (D-035). All work stays under one `v1.1.0` release (D-150). Do the steps in this order.

**Progress:** v1.1 done. Steps shipped: Non-Latin text, Compress PDF v2 (steps 1, 2, 3, 5, 6; step 4 skipped), FAQ on homepage, Related tools row, llms.txt, edits and fixes (wrong-password match in open.ts). Service worker update path deferred (D-150). `v1.1.0` is tagged and pushed to origin; `CHANGELOG.md` is dated 2026-12-24.

**[Estimate]** Each step is one commit and under about 400 changed lines; split a step that grows past that.

1. **Non-Latin text in PDF watermarks, page numbers and stamps.** Done. Bangla text is written correctly on a PDF fixture in PDF Watermark and Page numbers (header, footer, date, Bates); the font is served from our own site; output reopens in pdf-lib and PDF.js with the same page count and text (poppler reopen check in CI). Engine tests, lint, typecheck, knip pass. The `@cantoo/fontkit` 2.0.12 patch skips decomposition of Bengali ো/ৌ so conjuncts survive (D-154).
2. **Compress PDF v2** (`TECH.md`, "Compress PDF v2"). Steps 1 and 2 shipped 2026-12-24 (size breakdown, lossless pass). Step 3 shipped: Flate to JPEG, downsample by placed size, JPEG 2000 to JPEG, and the grayscale option (3a/3b/3c/3d, 2026-12-24); grayscale means gray pixels in a normal colour JPEG (D-152). Step 4 is skipped after the HarfBuzz spike failed (D-153). Steps 5 (strong mode) and 6 (presets and target size) shipped 2026-12-24: strong mode flattens a scan to pictures and warns about lost text/links/fields/bookmarks; presets and target size cover Low/Medium/High and a target such as 200 KB. The compress engine tests are 16/16 and the compress e2e is 18/18 across Chromium, Firefox and WebKit. Each step passes the gate in `TECH.md`: it cuts at least one kind of PDF, never makes a file bigger, and keeps the page count and text.
3. **Edits and fixes after testing.** Any fix found while running the v1.1 steps and the gate lands here, one step at a time.
4. **FAQ on homepage.** Shipped 2026-12-24. Every tool page keeps its how-to; the shared FAQ lives on the home page only.
5. **"Related tools" row (D-122).** Shipped 2026-12-24. Every tool page shows the row from `DESIGN.md`.
6. **`llms.txt`.** Shipped 2026-12-24. `llms.txt` exists at the site root, and the three share images have alt text checked.

**Done when:** every step above is shipped, `v1.1.0` is tagged with the date in `CHANGELOG.md`. The service worker update path stays deferred (D-150) and is revisited on an actual stale-version report or a broken worker.

## v1.2: new PDF tools

Six new PDF tools (D-142): Sign, Fill forms, Edit, Redact, N-up and Booklet. Steps 1 to 5 share one PDF preview with a transparent overlay (render page with PDF.js, interact on the overlay, convert coords to PDF points, bake into the PDF with pdf-lib). Steps 6 and 7 are pure imposition (embed source pages as Form XObjects, draw into grid or printer spreads); text stays selectable because nothing is rasterised.

**Progress:** v1.2 done. Step 1 done; step 2 done; step 3 done (engine done; site done); step 4 done (engine done; site done); step 5 done (engine done; site done); step 6 done (engine done; site done); step 7 done (engine done; site done). `v1.2.0` is tagged and pushed to origin; `CHANGELOG.md` is dated 2026-12-28.

1. **Shared PDF preview with overlay.** `OverlayPreview` (one shared component): render a page with PDF.js on canvas, draw a mark on a transparent SVG overlay above it (PDF points, lower-left origin, Y flipped), then bake into the real PDF with pdf-lib. Built for Sign in step 2; extracted as shared when Fill or Edit needs it (Rule of Three: no shared overlay without a caller).

2. **Sign PDF.** One PDF plus one PNG signature. Signature source: type text (rendered to a canvas PNG client-side), draw on a canvas (to PNG), or upload a PNG; all produce a PNG the engine embeds. Placement: drag the signature on the preview overlay, with X/Y/width/height inputs that stay in sync both ways (drag updates the numbers; typing moves the mark). Engine test on a real fixture; Playwright test.

3. **Fill PDF forms.** All pdf-lib field types (text, checkbox, button, radio group, dropdown, option list); fill on the page preview; flatten option; bake into the PDF. Engine test on a real fixture; Playwright test.

4. **Edit PDF.** Add text, shapes (rectangle, ellipse, line, arrow) and images (PNG/JPG) to any page; bake into the PDF. Engine test on a real fixture; Playwright test.

5. **Redact PDF.** Draw redaction boxes on the page preview; draw opaque boxes into the real PDF with pdf-lib; compliance report listing what was redacted per page. Cover-up, not real removal (pdf-lib cannot delete existing text operators). Engine test on a real fixture; Playwright test.

6. **N-up.** Place 2, 4, 6, 9 or 16 source pages per sheet in reading order; scale each page to fit its cell without distortion; margins and gutter options; embed pages as Form XObjects with pdf-lib so text stays selectable. Engine test on a real fixture; Playwright test.

7. **Booklet.** Reorder pages into printer spreads for saddle-stitch folding; 2-up on landscape sheets; blank-page padding to a multiple of 4; duplex orientation. Engine test on a real fixture; Playwright test.

**Done when:** all seven steps pass the full gate (engine test on a real fixture + Playwright test in 3 browsers), each tool page stays under 100 KB of JavaScript before the engine loads (D-034), `v1.2.0` is tagged with the date in `CHANGELOG.md`. Gate passed 28 December 2026; `v1.2.0` is tagged and pushed to origin; `CHANGELOG.md` is dated 2026-12-28.

**Gate Passed:** Full v1.2.0 gate run on 28 December 2026 on top of the v1.2 working tree (6 new PDF tools: Sign, Fill forms, Edit, Redact, N-up, Booklet; redirects for the 6 new tool pages).

## v1.3: new image tools

Remove background (with the 10-photo gate), ID and passport photo, more filters, other small image tools.

**Progress:** not started.

**Done when:** set when the release starts.

## v1.4: formats and engines

OCR (image and PDF), HEIC input, AVIF input and output, own mozjpeg (upgrading both compress tools). Every tool page gets a "How to use" box with details: what it does, what inputs it accepts, and what the output looks like; so a first-time visitor can run the tool without reading anything else.

**Progress:** not started.

1. **OCR.** OCR for image and PDF inputs (Tesseract.js). Engine test on a real fixture; Playwright test.
2. **HEIC input.** Read HEIC images via libheif WASM (loaded separately, never bundled, D-023). Engine test on a real fixture; Playwright test.
3. **AVIF input and output.** Decode and encode AVIF via jSquash AVIF. Engine test on a real fixture; Playwright test.
4. **Own mozjpeg.** Build mozjpeg to WASM with Emscripten in Docker; upgrade both compress tools (PDF and image) to use it. D-022. Own build pipeline.
5. **How to use box on every page.** Each tool page gets a collapsible "How to use" box: what the tool does, accepted input types, output format, and any limits (file size, page count). Shares the same markup across all tool pages. Engine test not needed (UI only); Playwright test checks the box renders with correct text.

**Done when:** all four format/engine steps pass the full gate (engine test on a real fixture + Playwright test in 3 browsers), every tool page has a working "How to use" box, `v1.4.0` is tagged with the date in `CHANGELOG.md`.

## After v1.4: limits and mobile

Both steps moved from the end of v1.1 (D-151). Set the version and tag when this work starts.

**Progress:** not started.

1. **8 GB laptop limits test.** Moved from v1.0 M4 step 7 (D-118, D-123, D-126). Test every tool on a mid-range laptop with 8 GB RAM. Replace the estimated limits with measured values in `apps/site/src/lib/limits.ts`.
2. **Mobile pass on the v1.0 tools.** Test on an actual mid-range phone; tune limits, touch targets and file pickers only if measurements show a problem. Turn on the phone Lighthouse gate if it passes (D-119). Update the homepage FAQ desktop note and the PRD mobile note.

**Done when:** both steps pass the full gate, with the version and tag set when the work starts.

For v1.2 to v1.4, set the steps and the "done when" lines when the release starts. Run the limits and mobile steps after v1.4. Then v2 (`ROADMAP.md`).
