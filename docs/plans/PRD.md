# Jontro: Product Requirements

Version 1, 10 December 2026. Source idea: N09, a private idea list. Ask the owner about N09 when you plan. Decisions: `../DECISIONS-v0.md`, then `../DECISIONS.md`. How it is built: `TECH.md`. Build order: `PLAN-v0.md` (v1.0), then `PLAN.md`.

## Tags

- **[Fact]** A source, a decision, or a test I ran says this.
- **[Claim]** Seen in a source I did not check in depth.
- **[Estimate]** Worked out from stated assumptions.
- **[Guess]** Judgment. Not in a source.

## 1. Summary

Jontro (যন্ত্র, "machine") is a free website of PDF and image tools that run inside the browser. A visitor drops in a file, and the result is made on their own device. No sign-up, no upload, no server.

The promise is **"your file never leaves your device"**, and the site proves it: a strict Content Security Policy makes the browser block background requests to any other site, anyone can watch the network tab, and the tools work with Wi-Fi off. The claim stays this narrow on purpose: no CSP can block a page navigating away, so we never say "the browser makes an upload impossible" (D-033).

## 2. Goal

- **[Fact, D-002]** For the first 6 months: a portfolio project. No ads at launch. Ads may come once traffic exists.
- **[Fact, D-015]** No success metrics. Ship and see.

## 3. Audience

- **[Fact, D-003]** Global, English only.
- **[Guess]** The core user has a sensitive file (an ID scan, a contract, a bank statement, a personal photo) and needs a quick job done without trusting an unknown server.

## 4. Why Jontro, not the others

| Site | How it works | Gap Jontro fills |
|---|---|---|
| iLovePDF, iLoveIMG, Smallpdf | Upload to a server [Claim, not checked] | Jontro never uploads |
| TinyWow | Laravel site with ads (pub.network) and Stripe [Fact, page code]. Files are processed on its server [Claim] | Same |
| PicConv | In the browser, but loads Google ads and analytics [Fact] | Jontro's CSP blocks every other host, and there is no analytics |
| Jellykit | In the browser, Next.js, about 2,100 URLs [Fact] | Its background removal is colour-based, not AI [Fact]. Jontro aims for real background removal. |

**[Guess]** Jontro will not beat these on the number of tools. It competes on **provable privacy, speed, and quality of the few tools it ships**.

## 5. Principles

1. **Nothing leaves the device.** Files are read, processed and saved in the browser. The CSP enforces it.
2. **Works offline** after the first visit.
3. **Ship only what works.** A tool ships when it passes its tests on Chromium, Firefox and WebKit. Weak tools wait.
4. **Light pages.** Each tool page loads only its own code. CI blocks a page that goes over the budget.
5. **Honest limits.** A tool says what it cannot do (for example "works best on scanned PDFs").

## 6. v1.0 scope: 27 tools

**[Fact, D-027]** Revises D-010. PDF and image tools that need no model, no own WASM and no new decoder. The full version list, with the check behind each tool: `ROADMAP.md`. Feature numbers refer to N09.

### PDF (14)

| # | Tool | N09 | Done when |
|---|---|---|---|
| 1 | Merge | 93 | Many PDFs in, reorder them, one PDF out. Page count equals the sum. Says before the run if form fields, bookmarks or a signature will be lost. |
| 2 | Split | 94, 95, 139 | By ranges, every N pages, or odd/even. Extract chosen pages. Files or a ZIP out. Says before the run if form fields, bookmarks or a signature will be lost. |
| 3 | Organize pages | 96 to 101 | Page preview: choose pages, then rotate, delete, move or duplicate them; reverse the order (D-070, D-073). |
| 4 | Image to PDF | 25 | JPG, PNG, WebP, BMP, GIF in. Page size, margins and order adjustable. Phone photos come out the right way up (EXIF orientation). |
| 5 | PDF to image | 104, 136 to 138 | Every page or chosen pages to JPG, PNG or WebP at a chosen DPI. ZIP for many pages. |
| 6 | Watermark | 109 | Text or image, opacity, angle, position, page range. |
| 7 | Page numbers and stamps | 110, 116 to 118 | Page numbers, header and footer, date, Bates numbers. Position, format, start number, page range. |
| 8 | Protect | 141 | AES-256. User password, optional owner password and permissions. |
| 9 | Unlock | 140 | The user gives the known password: the user or owner password, and the owner password for a PDF that only limits printing or copying (D-066). The output opens with no password. No cracking. |
| 10 | Compress | 92 | Re-encodes JPEG images at a chosen level. Shows the size before and after. Says "already small" when it cannot help. |
| 11 | PDF to text | 105 | Text from every page, copy or download as `.txt`. Says "no text found, this looks scanned" for image-only PDFs. |
| 12 | Remove PDF metadata | 107 | Shows, then removes, the Info fields, the XMP block, annotation authors (`/T`), embedded files and the document ID. The output has no title, author, creator or producer, and no old saved version inside it. |
| 13 | Crop, resize, margins | 146 to 148 | Crop by margins, change page size (content scaled), or add margins. Per page or all pages. |
| 14 | PDF inspector | 106, 120 to 126 | Shows version, page count, page sizes, fonts, encryption, file size. Read only. |

### Image (13)

| # | Tool | N09 | Done when |
|---|---|---|---|
| 15 | Compress | 3, 10, 14, 578 | Quality slider, or a **target size** (for example 20 KB): quality first, then a smaller pixel size if needed, shown on the page (D-091). Batch. Before and after preview. Transparent areas become white (or a chosen colour) in JPEG. |
| 16 | Resize | 5, 12 | By pixels, percent or preset. Keeps the aspect ratio. Batch. |
| 17 | Convert | 4, 13, 63 to 68, 71, 72 | JPG, PNG, WebP out (WebP on Safari through a fallback encoder, D-028). JPG, PNG, WebP, BMP, GIF in. Batch. Transparent areas become white (or a chosen colour) in JPEG. Animated GIF and WebP: says only the first frame is used. |
| 18 | Crop, rotate, flip | 6, 7, 49, 50, 55 | Free crop, ratio presets, circle crop, rotate, flip. |
| 19 | Remove metadata | 9 | Shows EXIF and GPS data, then removes it **without re-encoding** (pixels unchanged). Keeps the colour profile and the orientation, so the photo stays the right way up. Removes the PNG `tIME` chunk too. Batch. |
| 20 | Watermark | 24 | Text or image, opacity, position, tile. Batch. Latin and Bangla text (D-090). |
| 21 | Blur and pixelate | 15, 16, 42 | Draw boxes to blur, pixelate or black out. The original pixels are gone in the output. |
| 22 | Filters | 26 to 46 | Grayscale, sepia, invert, brightness, contrast, saturation (D-092). Live preview. Same result in every browser. |
| 23 | Add text | 83, 84 | Text with font, size, colour, outline and position. Caption bar above or below. Latin and Bangla text (D-090). |
| 24 | Border and rounded corners | 53, 54 | Border width and colour, corner radius, transparent corners in PNG. |
| 25 | Favicon and ICO maker | 74 to 76 | One image in. ICO (16, 32, 48, 256) plus PNG sizes and the HTML snippet out. |
| 26 | Image to Base64 | 88 | Data URL and raw Base64, copy buttons, size shown. |
| 27 | Combine and stitch | 18, 56, 57 | Stack images vertically or horizontally, or in a grid, with a gap and background colour. Shows the output size as the layout changes, warns past the browser's canvas limit, and scales the result down to fit (D-095). |

### Common to every tool

- Drag and drop, file picker, and paste.
- Processing runs in a Web Worker, so the page never freezes. A progress bar and a cancel button.
- A clear error for a broken or wrong-type file. Every PDF tool but Unlock refuses an encrypted PDF, including one that opens without a password but limits printing or copying (an owner password), and points to Unlock (D-066).
- **Never a bigger file.** If a compress or convert output is not smaller than the input where size is the goal, the tool keeps the original and says so (D-037).
- **File names:** the original name plus a suffix (`scan-compressed.jpg`). Names inside a ZIP are unique (`scan.jpg`, `scan-2.jpg`) and stored as UTF-8 (D-037).
- File type comes from magic bytes. A PDF header is accepted anywhere in the first 1024 bytes (D-037).
- Output downloads at once. Several outputs come as a ZIP.
- The tool works offline after the first visit.

## 7. Out of scope for v1.0

| Item | Why |
|---|---|
| Remaining PDF and image tools: Sign, OCR, Remove background, HEIC, AVIF, own mozjpeg, Fill forms, Edit PDF, ID photo, Redact, N-up, booklet | v1.x (`ROADMAP.md`) |
| PDF to Word, Excel, PowerPoint, and the reverse | v4. The highest demand of all, but LibreOffice WASM is very large [Fact, N09]. Needs its own spike. |
| AI writing tools, AI upscale | Closed in N09 (heavy AI models) |
| Anything that needs a server (URL fetch, web page to PDF) | Breaks principle 1 |
| Accounts, cloud storage, sync | Not needed for a free local tool |
| Ads, paid tier | D-002 |
| Bangla UI | D-003 (English only) |
| Developer tools, math and utilities | v2 and v3 (D-026) |

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Privacy | A strict CSP. `connect-src` allows only the site itself and, from v1.x, the model/WASM file host. No cookies. [D-011, D-144] |
| Analytics | None. [D-144] |
| Speed | Each tool page: JS under 100 KB gzipped before the engine loads. Lighthouse 90+ (desktop profile) in CI from M4. [D-013, D-034, D-119] |
| Browsers | Last 2 versions of Chrome, Edge, Firefox and Safari, **on desktop** [D-018]. Mobile is a later version: pages must render on a phone, but tools are not tuned there until the mobile pass after v1.4 (D-151). |
| Large files | Large files show a warning instead of crashing. Limits are set on a mid-range laptop (8 GB RAM) [Guess]. |
| Accessibility | Keyboard use and screen reader labels on every control (Radix handles the hard parts). [D-012] |
| Offline | A service worker caches the site after the first visit. [D-011] |
| License | MIT. No GPL or AGPL code or dependency. Models must have permissive licenses. [D-008] |

## 9. Risks

| Risk | Status |
|---|---|
| JS budget (100 KB gzipped) is tight | **[Fact, spike]** React alone is about 69 KB. **[Estimate]** One Radix Dialog or Popover adds about 10 to 15 KB. Measured at the end of M1, before the tools are built (D-032). **[Fact, M1]** The test tool page is 80.9 KB, the home page 75.5 KB, with no Radix part yet (D-056). |
| The hour estimate is optimistic | **[Estimate]** About 190 to 220 h, not 140 to 150 h. No dates are set, so this moves the finish, not the scope. |
| Compress PDF only helps scanned (JPEG) PDFs | **[Fact, spike]** 94% cut on a synthetic scan. Screenshot-type and text-only PDFs are not handled yet. |
| WebKit (Safari) gaps | WebKit runs locally and in CI from M0 (D-042). Known Safari gaps: WebP encoding, `ctx.filter`, a lower canvas size limit [Claim]. |
| The pdf-lib fork for encryption stops being maintained | **[Fact, spike]** Works today. Backup: qpdf as WASM (Apache-2.0). |
| Background removal quality | Moved to v1.x. Gated by the 10-photo test there. |
| A crowded market, a new domain | **[Guess]** Search traffic will be slow. Accepted under D-002 and D-015. |
| Memory limits with large PDFs or photos | Open. Soft and hard limits per category ship with estimated values (D-118, D-126). The 8 GB laptop test after v1.4 in `PLAN.md` confirms or replaces them (D-151). |

## 10. Open questions

Settle these while building, and log each answer in `DECISIONS.md`.

1. Domain: `jontro.app`, `jontro.dev` or `jontro.tools` (all looked free on 10 December 2026, and `jontro.com` is taken). Chosen at the last M4 step (D-113).
2. Max file size per tool, and what happens above it. Settled: a soft (warn) and a hard (refuse) limit per category, measured in the 8 GB laptop test after v1.4 (D-118, D-151). Shipped with estimated values until the laptop test (D-126).
3. Batch limits (how many files at once). Settled: a measured file count and total size per category, from the 8 GB laptop test after v1.4 (D-123, D-151). Shipped with estimated values until the laptop test (D-126).
4. Text on each tool page for search (a how-to, an FAQ, a "how it stays private" box). Settled: the how-to and the box ship in v1.0, the FAQ on the home page in v1.1 (D-116).
5. Visual style: settled (D-029, `../DESIGN.md`). Logo: a crosshair mark and the JONTRO wordmark, with no Bangla word in the header (D-087); a final logo is still open.
6. Team and hours (left open on purpose).
7. The language for further custom WASM beyond mozjpeg. mozjpeg itself is C, built with Emscripten (D-022). Others stay open (D-007).
8. When the mobile version comes, and what it changes (D-018). Planned for after v1.4 (D-151).
