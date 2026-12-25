# Jontro: Version Roadmap

Living roadmap. v1.0 is released; v1.1 is released (`v1.1.0`, 2026-12-24); v1.2 to v1.4 are outlines. Set the steps and "done when" lines when each release starts. Decisions: D-025 (SemVer), D-026 (version map), D-027 (v1.0 list), D-151 (limits and mobile after v1.4).

**Version rules (D-025):** major = a new tool group or platform. Minor = new tools in a group. Patch = fixes. Every release gets a git tag and a `CHANGELOG.md` entry.

Feature numbers in brackets refer to N09, a private idea list. Ask the owner about N09 when you plan.

## v0.x: build (untagged)

Milestones M0 to M4 in `PLAN-v0.md`. Deployed only to the free `workers.dev` address, public since D-060. v1.0.0 is tagged on that address (D-140). The own domain comes later.

## v1.0: easy PDF and image tools (27)

Desktop first (D-018). No models, no own WASM, no new decoders. Every tool below was checked on 10 December 2026: by spike (S), by a browser test in Chromium and Firefox (B), or by a proven library (L). Details: `../research/launch-tools.md`, section "v1.0 recheck".

### PDF (14)

| # | Tool | N09 | Check |
|---|---|---|---|
| 1 | Merge | 93 | L: pdf-lib |
| 2 | Split (ranges, every N, odd/even, extract) | 94, 95, 139 | L |
| 3 | Organize pages (rotate, delete, reorder, reverse, duplicate) | 96 to 101 | L |
| 4 | Image to PDF (JPG, PNG, WebP, BMP, GIF) | 25 | L |
| 5 | PDF to image (JPG, PNG, WebP) | 104, 136 to 138 | L: PDF.js |
| 6 | Watermark | 109 | L |
| 7 | Page numbers, header and footer, date, Bates | 110, 116 to 118 | L |
| 8 | Protect (AES-256) | 141 | S |
| 9 | Unlock (known password) | 140 | S |
| 10 | Compress (re-encode JPEG images, Canvas encoder) | 92 | S |
| 11 | **New:** PDF to text | 105 | S: PDF.js `getTextContent` |
| 12 | **New:** Remove PDF metadata (Info and XMP) | 107 | S |
| 13 | **New:** Crop, resize, margins | 146 to 148 | S |
| 14 | **New:** PDF inspector (version, pages, sizes, fonts, encryption) | 106, 120 to 126 | S |

### Image (13)

| # | Tool | N09 | Check |
|---|---|---|---|
| 15 | Compress (quality, or a target size) | 3, 10, 14, 578 | B: Canvas JPEG quality works |
| 16 | Resize (batch) | 5, 12 | B |
| 17 | Convert to JPG, PNG, WebP (from JPG, PNG, WebP, BMP, GIF) | 4, 13, 63 to 68, 71, 72 | B. Safari cannot encode WebP from Canvas (see notes) |
| 18 | Crop, rotate, flip, circle crop | 6, 7, 49, 50, 55 | B |
| 19 | Remove metadata (own segment walker, lossless) | 9 | S |
| 20 | Watermark | 24 | B |
| 21 | Blur and pixelate (manual boxes) | 15, 16, 42 | B |
| 22 | **New:** Filters (grayscale, sepia, invert, brightness, contrast, saturation; D-092) | 26 to 46 | B. Own pixel code, because Safari lacks `ctx.filter` |
| 23 | **New:** Add text and caption | 83, 84 | B: `fillText` works in a Worker |
| 24 | **New:** Border and rounded corners | 53, 54 | B: `roundRect` works |
| 25 | **New:** Favicon and ICO maker | 74 to 76 | S: own ICO writer |
| 26 | **New:** Image to Base64 | 88 | Trivial |
| 27 | **New:** Combine and stitch screenshots | 18, 56, 57 | B: 72 MP canvas OK in Chromium and Firefox. Safari has a lower limit (see notes) |

### Notes from the recheck

- **WebP output on Safari:** Safari returns PNG when asked for WebP [Claim, caniuse and WebKit bug 226950]. Decided (D-028): `@jsquash/webp` (Apache-2.0) as a fallback, loaded only when needed.
- **Always check `blob.type`** after `convertToBlob`. Browsers silently fall back to PNG (AVIF did in both tested browsers [Fact, B]).
- **Filters:** write them as own pixel loops, not `ctx.filter`. Safari does not support it, especially on `OffscreenCanvas` [Claim, caniuse, WebKit bug 275436]. Own code also gives the same result in every browser.
- **Stitch:** Safari's canvas area limit is lower, reported between 16 MP and 268 MP depending on version [Claim, conflicting sources]. Test the limit at runtime, show the output size, and scale the result down to fit (D-095). M3 step 1b [Fact, Playwright browsers on Linux]: the longest side is 65,535 in Chromium and Firefox and over 131,071 in WebKit; one pixel over 268,435,456 pixels fails in Chromium and WebKit but works in Firefox. `canvasFits` allocates the canvas it tests, so Stitch tests a size once, not on every layout change.
- **WebKit was not tested in this research.** It runs locally since M0 step 7 (D-042), so each tool is now tested in WebKit.

## v1.x: the rest of PDF and image

One minor release per section, in this order (D-142).

### v1.1: fixes before v2, and page features

The gaps come from the devil's advocate review (D-035). One release, `v1.1.0`; the service worker update path stays deferred (D-150). Order inside v1.1: Non-Latin PDF stamps, then Compress PDF v2 steps 3 to 6. The 8 GB laptop limits test and the mobile pass moved to after v1.4 (D-151).

| Item | Why | Plan |
|---|---|---|
| Compress PDF v2: works on text, mixed and screenshot PDFs, not only scans | The most-searched PDF tool. v1.0 re-encodes JPEG images only, so most text PDFs barely shrink [Guess] | `TECH.md`, "Compress PDF v2". Steps 1 to 3, 5, 6 shipped 2026-12-24 (size breakdown, lossless pass, Flate-to-JPEG, downsampling by placed size, JPEG 2000 to JPEG, grayscale, strong mode, presets and target size). Step 4 skipped after HarfBuzz spike failed (D-153). |
| Unicode text in PDF watermark, page numbers and stamps | pdf-lib's standard fonts are WinAnsi only, so Bangla and other non-Latin text fails [Claim] | Shipped in v1.1.0. Embed a self-hosted OFL TTF or OTF with `@pdf-lib/fontkit`, subset. Hind Siliguri 600, the same family as the image tools. Fontkit patch for Bengali ো/ৌ (D-154). |
| Service worker update path | A bad service worker can keep visitors on a broken old version | Deferred (D-150). The kill switch ships in v1.0 (D-036). Revisit on an actual stale-version report or a broken worker |

Page features (shipped 2026-12-24):

| Item | N09 | Status |
|---|---|---|
| FAQ on homepage | | Shipped. D-116. Shared questions live on the home page; tool pages keep their how-to. |
| "Related tools" row on each tool page | | Shipped. D-122. The design is in `DESIGN.md` (Related Tools). |
| `llms.txt` | | Shipped. Static file at the site root. Verification of `sitemap.xml` and OG tags on the live domain still waits for the domain move (PLAN.md M4 step 9). |

### v1.2: new PDF tools

| Item | N09 | Why it waits |
|---|---|---|
| Sign PDF (draw, type, place) | 103 | Signature pad and placement UI |
| Fill PDF forms | 589 | Form field UI |
| Edit PDF (add text and shapes) | 89, 102 | Editor UI |
| Redact PDF (real removal) | 115 | Must remove the text, not cover it |
| N-up and booklet | 144, 145 | Page imposition maths |

### v1.3: new image tools

| Item | N09 | Why it waits |
|---|---|---|
| Remove background (with the 10-photo gate) | 78 | Models. Desktop allows ISNet or BiRefNet on WebGPU |
| ID and passport photo | 579 | Country presets |
| Other image tools: colour extractor, meme, mockups, image to SVG, sprite sheet, ... | 20, 58 to 62, 82, 86, 593 | Lower demand |
| More image filters: hue, warmth, sharpen, presets | 26 to 46 | v1.0 ships six (D-092). Own pixel code, same result in every browser |

### v1.4: formats and engines

| Item | N09 | Why it waits |
|---|---|---|
| OCR, image and PDF | 614 | Tesseract.js download |
| HEIC input | 583 | libheif, LGPL handling (D-023) |
| AVIF input and output | 69, 70 | jSquash AVIF |
| Own mozjpeg (C to WASM), upgrading both compress tools | | D-022. Own build pipeline |

### After v1.4: limits and mobile

Moved from v1.1 (D-151). Set the version and tag when this work starts.

| Item | Why | Plan |
|---|---|---|
| 8 GB laptop limits test | Limits in `limits.ts` are estimates (D-126); a file known to crash the tab must be refused (D-118, D-123) | Test every tool on a mid-range laptop with 8 GB RAM and replace the estimates. Moved from v1.0 M4 step 7 |
| Mobile pass on the v1.0 tools | Searches such as "compress image to 20kb" are often made on phones [Guess] | Test and tune on a mid-range phone: memory limits, touch targets, file pickers. Turn on the phone Lighthouse gate if it passes (D-119) |

## v2: developer tools

About 90 N09 features (JSON, regex, JWT, hashes, encoders, SQL, ...). IT-Tools (GPL) is the strongest competitor, used for ideas only (D-008).

## v3: math and utilities

Calculators, unit converters, QR and barcodes, timers, generators.
- `unaware-solver`: reconsider moving into jontro as a math/utilities tool when v3 planning starts (housekeeping stays out of v1.1; no archiving).

## v4: Office conversion

PDF to Word, Excel, PowerPoint, and the reverse. The highest search demand in the research. Needs LibreOffice WASM or similar, which is very large, so it suits desktop (D-018). Needs its own spike before it is planned.

## Later (no order)

- Full mobile version beyond the v1.x mobile pass (D-018)
- Video and audio tools (WebCodecs, COOP/COEP)
- More own codecs (AVIF, PNG optimizer)
- Publish `@jontro/engine` on npm (D-014)
- Bangla UI
- Ads (D-002)
