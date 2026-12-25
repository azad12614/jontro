# Jontro: Build Plan (v1)

13 December 2026. What comes after the v1.0 build. The build itself is in `PLAN-v0.md`. The item lists and why each waits are in `ROADMAP.md`. How: `TECH.md`.

**Current: v1.1.**

## Rules for every release

- One step is one commit, under about 400 changed lines.
- A new tool has an engine test on a real fixture file and a Playwright test.
- Each tool page stays under 100 KB of JavaScript before the engine loads (D-034). Watermark PDF has about 1.2 KB left (13 December 2026).
- A release ends with the full gate (check, Playwright, Lighthouse), a `CHANGELOG.md` entry and a tag (D-025).

## v1.0: finish the launch

v1.0.0 is released on the `workers.dev` address (D-140). One step of milestone M4 is open.

**Progress:** M4 step 9 (domain) open. The 8 GB laptop limits test (M4 step 7) moved to after v1.4 (D-151). Next: v1.1.

1. **Domain (M4 step 9).** Buy the domain, connect it, and release the move as a patch version. The steps are in `PLAN-v0.md`, M4 step 9.

**Done when:** the site is live on its domain.

## v1.1: fixes before v2, and page features

The PDF gaps come from the devil's advocate review (D-035). All work stays under one `v1.1.0` release (D-150). Do the steps in this order.

**Progress:** v1.1 done. Steps shipped: Non-Latin text, Compress PDF v2 (steps 1, 2, 3, 5, 6; step 4 skipped), FAQ on homepage, Related tools row, llms.txt, edits and fixes (wrong-password match in open.ts). Service worker update path deferred (D-150). Ready to tag `v1.1.0`.

**[Estimate]** Each step is one commit and under about 400 changed lines; split a step that grows past that.

1. **Non-Latin text in PDF watermarks, page numbers and stamps.** Done. Bangla text is written correctly on a PDF fixture in PDF Watermark and Page numbers (header, footer, date, Bates); the font is served from our own site; output reopens in pdf-lib and PDF.js with the same page count and text (poppler reopen check in CI). Engine tests, lint, typecheck, knip pass. The `@cantoo/fontkit` 2.0.12 patch skips decomposition of Bengali ো/ৌ so conjuncts survive (D-154).
2. **Compress PDF v2** (`TECH.md`, "Compress PDF v2"). Steps 1 and 2 shipped 2026-12-24 (size breakdown, lossless pass). Step 3 shipped: Flate to JPEG, downsample by placed size, JPEG 2000 to JPEG, and the grayscale option (3a/3b/3c/3d, 2026-12-24); grayscale means gray pixels in a normal colour JPEG (D-152). Step 4 is skipped after the HarfBuzz spike failed (D-153). Steps 5 (strong mode) and 6 (presets and target size) shipped 2026-12-24: strong mode flattens a scan to pictures and warns about lost text/links/fields/bookmarks; presets and target size cover Low/Medium/High and a target such as 200 KB. The compress engine tests are 16/16 and the compress e2e is 18/18 across Chromium, Firefox and WebKit. Each step passes the gate in `TECH.md`: it cuts at least one kind of PDF, never makes a file bigger, and keeps the page count and text.
3. **Edits and fixes after testing.** Any fix found while running the v1.1 steps and the gate lands here, one step at a time.
4. **FAQ on homepage.** Shipped 2026-12-24. Every tool page keeps its how-to; the shared FAQ lives on the home page only.
5. **"Related tools" row (D-122).** Shipped 2026-12-24. Every tool page shows the row from `DESIGN.md`.
6. **`llms.txt`.** Shipped 2026-12-24. `llms.txt` exists at the site root, and the three share images have alt text checked.
7. **Service worker update path.** Deferred in v1.1 (D-150). The kill switch is already deployed (`sw.js`, D-036). Revisit on an actual stale-version report or a broken worker.

**Done when:** every active step above passes the full gate, and `v1.1.0` is tagged with the date in `CHANGELOG.md`.

## v1.2: new PDF tools

Sign, Fill forms, Edit, Redact, N-up and booklet.

**Progress:** not started.

**Done when:** set when the release starts.

## v1.3: new image tools

Remove background (with the 10-photo gate), ID and passport photo, more filters, other small image tools.

**Progress:** not started.

**Done when:** set when the release starts.

## v1.4: formats and engines

OCR, HEIC input, AVIF input and output, own mozjpeg.

**Progress:** not started.

**Done when:** set when the release starts.

## After v1.4: limits and mobile

Both steps moved from the end of v1.1 (D-151). Set the version and tag when this work starts.

**Progress:** not started.

1. **8 GB laptop limits test.** Moved from v1.0 M4 step 7 (D-118, D-123, D-126). Test every tool on a mid-range laptop with 8 GB RAM. Replace the estimated limits with measured values in `apps/site/src/lib/limits.ts`.
2. **Mobile pass on the v1.0 tools.** Test on an actual mid-range phone; tune limits, touch targets and file pickers only if measurements show a problem. Turn on the phone Lighthouse gate if it passes (D-119). Update the homepage FAQ desktop note and the PRD mobile note.

**Done when:** both steps pass the full gate, with the version and tag set when the work starts.

For v1.2 to v1.4, set the steps and the "done when" lines when the release starts. Run the limits and mobile steps after v1.4. Then v2 (`ROADMAP.md`).
