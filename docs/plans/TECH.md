# Jontro: Technical Design

Version 1, 10 December 2026. What and why: `PRD.md`. Decisions: `../DECISIONS-v0.md`, then `../DECISIONS.md`. Spike data: `../research/launch-tools.md`.

Tags as in `PRD.md`: **[Fact]**, **[Claim]**, **[Estimate]**, **[Guess]**.

## 1. Stack

| Layer | Choice | Decision |
|---|---|---|
| Runtime, package manager | Bun (1.3.14 on this machine) | Global rule, D-005 |
| Site | Astro, static output | D-005 |
| Interactive parts | React islands | D-005 |
| Styling and UI parts | Tailwind v4 + shadcn/ui on Radix | D-012 |
| Processing | Framework-free TypeScript engine in Web Workers | D-005, D-007 |
| Hosting | Cloudflare Workers static assets | D-006 |
| Large files (WASM, models over 25 MB) | jsDelivr or Cloudflare R2, from v1.x only. Not in the v1.0 CSP | D-006, D-031 |
| Analytics | None | D-144 |
| Tests | Bun test, Playwright, Lighthouse CI | D-013 |
| License | MIT | D-008 |

**[Fact, spike 10 December 2026]** Astro 7.4.14 with `@astrojs/react` 7.1.9 and React 19.3.1 builds on Bun 1.3.14 (`bun --bun run build`, about 1.3 s for one page). Astro 7.5.0 came out the same day; its 7-day wait has passed but the site is still on 7.4.14.

**[Fact, spike]** JS on a page with one tiny React island: **about 69 KB gzipped** (React runtime 65.6 KB, Astro glue 3 KB, island 0.4 KB). The same page with Preact in compat mode: **about 12 KB gzipped**. See section 10 and D-017.

### What each tool is for (kept current)

Versions are exact pins. The source of truth is each `package.json` and `bun.lock`.

**Shipped to the browser** (`apps/site` `dependencies`, strict license list):

| Package | What it is for |
|---|---|
| `react`, `react-dom` | Runs the interactive islands |
| `@fontsource/barlow`, `barlow-condensed`, `chivo-mono`, `hind-siliguri` | The four self-hosted fonts (D-029, D-041) |

**Build** (`apps/site` `devDependencies`, never shipped):

| Package | What it is for |
|---|---|
| `astro` | Builds the static pages, file-based routing, the meta CSP. Its usage data is off in CI (`ASTRO_TELEMETRY_DISABLED`). Locally: `bunx astro telemetry disable` once |
| `@astrojs/react` | Lets Astro render and hydrate React islands |
| `tailwindcss`, `@tailwindcss/vite` | Turns Tailwind classes and the design tokens into CSS |

**Type checking:**

| Package | What it is for |
|---|---|
| `typescript` (pinned 6.0.3) | The compiler, used for type checks only (`tsc`, no output) |
| `@astrojs/check` | Type checks `.astro` files (`astro check`) |
| `@types/bun`, `@types/react`, `@types/react-dom` | Type definitions for Bun (scripts, tests) and React |

**Lint and format** (root `devDependencies`):

| Package | What it is for |
|---|---|
| `eslint`, `@eslint/js` | The linter and its base rules |
| `typescript-eslint` | Type-aware rules: no `as`, no `!`, no `any` |
| `eslint-plugin-astro` | Lints `.astro` files |
| `prettier` | Formats code (Markdown is skipped on purpose) |
| `prettier-plugin-astro`, `prettier-plugin-tailwindcss` | Format `.astro` files, sort Tailwind classes |

**Quality gates** (all run by `bun run check`):

| Tool | What it is for |
|---|---|
| `knip` | Finds unused files, exports and dependencies |
| `lefthook` | Git hook manager: runs `bun run check` before every push |
| `scripts/check-em-dash.ts` | Fails on any em dash in a tracked file |
| `scripts/check-licenses.ts` | Checks every installed package against the two license lists (section 9) |
| `apps/site/scripts/copy-pdfjs-assets.ts` | Copies PDF.js's fonts, cmaps and WASM decoders from `pdfjs-dist` to `public/pdfjs/` (git-ignored) before `dev` and `build`, without the GPL Liberation fonts and QuickJS (D-068) |
| `scripts/check-js-size.ts` | Fails when a page loads over 100 KB gzipped JS (D-034). It counts only files from our own site |

**Tests:**

| Tool | What it is for |
|---|---|
| `bun test` (built into Bun) | Unit tests (`*.test.ts`): the engine on real fixture files, and the check scripts |
| `@playwright/test` | Browser tests in Chromium, Firefox and WebKit (native, D-042) |
| `@lhci/cli` | Lighthouse CI: scores every built page, desktop gate and mobile log (M4 step 8, D-119). Pinned to 0.16.1, the newest release past the 7-day wait |
| Ghostscript (system program, not a dependency) | Made the `hello.pdf` fixture once. No code is copied |
| `qpdf` 11.9.0 (system program from apt, not a dependency, M2) | Makes the encrypted PDF fixtures, so pdf-lib is not tested only against its own output (D-059). Also rebuilds the index of the hand-written fixture PDFs and adds the embedded file |
| Python Pillow 10.2 (system program, not a dependency) | Made the image fixtures, and the JPEG 2000 image inside `jpx-image.pdf`. The one-off fixture scripts are not committed; `fixtures/README.md` records how each file was made |

**CI and hosting:**

| Tool | What it is for |
|---|---|
| GitHub Actions (`.github/workflows/ci.yml`) | Runs the same gates and Playwright on every push and pull request |
| `actions/checkout`, `oven-sh/setup-bun`, `actions/upload-artifact` | Get the code, install the pinned Bun, keep the test report on failure. Pinned to commit SHAs |
| `wrangler` (`apps/site` dev dependency) | Deploys `dist/` to Cloudflare from CI. Its usage metrics are off (`WRANGLER_SEND_METRICS=false`) |
| `fflate` (engine dependency, and `apps/site` dev dependency for tests) | Writes the ZIP of several outputs, wrapped by `zipFiles` in the engine. The site reads ZIPs with it in Playwright tests. MIT. 0.8.3, because 0.8.4 was under 7 days old when added |
| `@cantoo/pdf-lib` (engine dependency, M2) | Opens, edits and saves PDFs (every PDF tool but PDF to image and PDF to text), wrapped in `src/pdf/open.ts`. MIT. It brings `culori`, `html-entities` and `node-html-better-parser` (all MIT) for its SVG drawing |
| `@jsquash/webp` (engine dependency, M3) | Encodes WebP where the canvas cannot (Safari, D-028), wrapped in `src/image/webp.ts`. Its glue loads its own `.wasm` file from our origin (D-096). Apache-2.0, with `libwebp` inside (BSD-3-Clause). Brings `wasm-feature-detect` (Apache-2.0) to pick the SIMD build |
| `pdfjs-dist` (engine dependency, M2) | Reads, draws and extracts text from PDF pages, inside the engine Worker, wrapped in `src/pdf/pdfjs.ts`. Apache-2.0. Its optional dependency `@napi-rs/canvas` (MIT, native) is used only by Bun and Node; the browser build never loads it |
| `@jontro/engine` (`apps/site` dependency, `workspace:*`) | The engine package. The site imports the runner, the output rules and each tool's worker file from it |

**Config files:**

| File | What it sets |
|---|---|
| `bunfig.toml` | Exact pins, 7-day minimum release age |
| `packages/engine/package.json` | `exports` subpaths (for example `./output/file-names`) so each tool page tree-shakes to only the engine modules it needs, keeping pre-engine JS under the 100 KB gzipped budget (D-034). The `.` barrel still exports all tools for tests. |
| `tsconfig.base.json` | The strict TypeScript flags shared by every package |
| `apps/site/src/env.d.ts` | Loads Astro's client types (`?worker` imports) without a build first. `.astro/` is generated and git-ignored, and CI lints before it builds |
| `eslint.config.js` | Lint rules, including the engine network ban |
| `.prettierrc.json`, `.prettierignore` | Format rules, and what Prettier skips |
| `knip.json` | Where knip starts looking, and what it skips |
| `lefthook.yml` | The pre-push hook |
| `apps/site/astro.config.ts` | Astro, React, Tailwind, the meta CSP, and no Markdown highlighting (Shiki adds inline styles the CSP blocks) |
| `apps/site/wrangler.jsonc` | The Cloudflare Worker: name `jontro`, static files from `dist/` only, `workers.dev` on, preview URLs off |
| `patches/` | `bun patch` set for `@cantoo/fontkit` 2.0.12 (skip Bengali ো/ৌ decomposition), recorded in root package.json and bun.lock (D-154) |
| `apps/site/components.json` | Where shadcn/ui parts go when a tool needs one (none in use since D-056) |
| `apps/site/playwright.config.ts` | Browsers, the test port 4329, the test servers. On CI: one retry with a trace, and the HTML report (D-086). Firefox gets an empty `browser.download.viewableInternally.enabledTypes`: it saves a WebP and then opens it in a tab, and Playwright reports no download (M3 step 4a) |
| `apps/site/lighthouserc.desktop.json`, `lighthouserc.mobile.json` | Lighthouse CI on every page in `dist/`: the desktop profile fails under 90 in any category, the phone profile only warns (D-119). The 404 page skips the SEO check, since it is `noindex` on purpose. Reports go to `.lighthouseci/`, never to a public upload |
| `apps/site/public/_headers` | Cloudflare response headers, including the rest of the CSP, and `no-cache` for `sw.js` |
| `apps/site/public/_redirects` | Cloudflare 301 redirects from the old `/tools/<slug>/` URLs to the category paths (D-121), checked against the registry by `src/lib/redirects.test.ts` |
| `apps/site/public/favicon*`, `apple-touch-icon.png`, `android-chrome-*.png`, `site.webmanifest` | The browser tab and home screen icons: the logo symbol, amber on a transparent background, made once from the header logo with a Chromium screenshot; linked in `BaseLayout.astro` |
| `apps/site/public/og/` | The three Open Graph images, 1200 x 630 PNG: the site, PDF tools, image tools (D-115). Made once from the design tokens and fonts, with a Chromium screenshot |
| `apps/site/src/pages/sitemap.xml.ts`, `robots.txt.ts` | Build the sitemap and robots.txt from `src/lib/seo.ts`, on the `site` URL (D-113) |
| `apps/site/public/sw.js` | The service worker: offline use after one visit (D-054) |
| `apps/site/public/sw-kill-switch.js` | The kill switch: copy it over `sw.js` and deploy to clear every cache (D-036, D-054) |

## 2. Repo layout

**[Fact, D-014]** Bun workspaces.

```
jontro/
  apps/site/              Astro + React islands + shadcn/ui
    src/pages/            index.astro (home), 404.astro, pdf/ and images/ (one page per tool, static HTML, D-121),
                          test/ (tool shell test pages, and probe/ spike pages, built only with JONTRO_TEST_PAGES=1, D-048)
    src/layouts/          BaseLayout.astro: the page frame (SiteHeader, the footer, the theme script),
                          ToolLayout.astro: the shared tool page (M1 step 5) and its Schema.org data (D-117)
    src/islands/          React islands: ThemeSwitch, one per tool (ReverseBytesTool is the test tool), CombinePreview (the layout before the run, D-137),
                          shell/ (shared tool parts: InputTray, SidePanel, RunPanel, useToolRunner, RadioGroup (chips, two-line
                          radio or dropdown, D-129), OutputFormatPicker (the Output group), PhotoStage (D-128), RegionSelector,
                          TextField, and for PDFs useSinglePdf (one PDF in the tray, inspected on add), PageRangeField,
                          PageList (the page grid, D-133), MarkPreview and usePageCanvas (the watermark and page number preview, D-135), PasswordField, PositionGrid and CopyLossNote). PdfShellTool is the M2 test tool
    src/components/       SiteHeader.astro (the rail header: All tools menu and search), NetworkLog.astro (the network log strip), CategoryPage.astro and ToolIndex.astro (the category pages and their numbered tool grid, D-121), ui/ (shadcn parts, copied in only when a tool needs one, D-056; none yet)
    src/lib/              small shared helpers: tools.ts (the tool registry in demand order, its paths and category leads; M1 step 2, D-120, D-121), schema.ts (Schema.org JSON-LD for tool pages, D-117), seo.ts (sitemap, robots.txt and share images, D-115), search.ts (header search), network-log.ts (log rows and summary text), pdf-text.ts (page range and "will be lost" sentences), download.ts, zip.ts
                          (loads the ZIP code on idle), limits.ts (the file and batch limits per input kind, D-126)
    src/scripts/          plain scripts with no React: site-header.ts (menu and search behaviour), network-log.ts (fills the log live),
                          offline.ts (registers the service worker, D-054)
    src/styles/           global.css (Tailwind theme), tokens.css (copy of the design tokens)
    public/_headers       CSP and other headers for Cloudflare
    public/_redirects     301s from the old /tools/<slug>/ URLs (D-121)
    public/og/            the three Open Graph images (D-115)
    public/sw.js          the service worker, and sw-kill-switch.js (D-054)
    src/test-probes/      Worker code for spike probe pages (test build only, D-048)
    e2e/                  Playwright tests
  packages/codecs/        own C/C++ codecs built to WASM (mozjpeg, v1.x, D-022)
  packages/engine/        plain TypeScript, no React, no Astro
    src/pdf/              pdfjs.ts: the PDF.js wrapper (renderPage, readPageText, M2 step 1); open.ts: openPdf (refuses encrypted PDFs),
                          openWithPassword (Unlock) and copyLosses; page-ranges.ts: parsePageRanges (M2 step 3); mark-layout.ts (where a mark lands, shared with the preview, D-135); orientation.ts (draws an EXIF-turned JPG upright); then merge, split, compress, protect, ...
                          stamp-font.ts and stamp-text.ts: Bangla/WinAnsi stamping for PDF Watermark and Page numbers (D-154); image-placements.ts: image mark layout; watermark.ts: mark layout shared with preview (D-135)
    src/image/            shared image parts: encode.ts (encodeImage fails if the browser returns another type), decode.ts (decodeImage), encode-output.ts (encodeOutput: JPEG background, WebP fallback), webp.ts, font.ts, canvas-limit.ts
    src/worker/           message protocol, runner (page side), serveTool (Worker side)
    src/output/           shared output rules: file names (suffix, unique, safe in a ZIP), preferSmaller (D-037),
                          zipFiles (its own export, @jontro/engine/zip, so pages load it outside the JS budget)
    src/read-bytes.ts     readBytes: a file the browser cannot read gives undefined, never a throw (D-085)
    src/<tool>/           one folder per tool, with its own worker.ts entry:
                            reverse-bytes: the M1 dummy tool
                            pdf-shell: the M2 step 4 test tool (D-048)
                            merge: Merge PDF; split: Split PDF; organize: Organize pages
                            pdf-to-text: PDF to text; pdf-to-image: PDF to image; image-to-pdf: Image to PDF
                            unlock: Unlock PDF; protect: Protect PDF; crop: Crop PDF
                            watermark: Watermark PDF; page-numbers: Page numbers
                            inspector: PDF inspector and the hidden data reader
                            remove-metadata: Remove PDF metadata
                            compress: Compress PDF and the browser JPEG re-encoder, plus strong mode and the target-size search (`strong.ts`, `reencode.ts`)
                            convert: Convert image
                            crop-image: Crop image, with the turn and flip maths the page shares
                            resize: Resize image
                            compress-image: Compress image, with the target-size search
                            remove-photo-metadata: Remove photo metadata
                            image-border: Border and rounded corners, with the frame drawing the page shares
                            combine: Combine and stitch, with the layout maths the page shares
                            filters: Filters, with its own pixel code and the Worker preview
                            blur: Blur and pixelate, with its own box blur, pixelate and black box
                            watermark-image: Watermark image, with the `drawMark` the page preview shares
                            add-text: Add text, with the `renderText` the page preview shares
                            favicon: Favicon and ICO, with our own ICO writer
                            base64: Image to Base64, our own encoder, run on the page
    fixtures/             real sample files for tests; README.md says how each one was made, and its license
    test/
  scripts/                repo check scripts: em dash, licenses, JS size
  .github/workflows/      CI
  docs/                   plans/, research/, mockups/, DECISIONS.md, DECISIONS-v0.md, DESIGN.md, PRODUCT.md
```

The engine's `package.json` lists no React or Astro, so importing them fails. That enforces the boundary.

## 3. Engine design

### Shape

Every tool is one plain async function: bytes and options in, bytes out. No DOM and no framework, so Bun tests can run it directly.

```ts
export async function mergePdf(files: Uint8Array[]): Promise<Uint8Array>
export async function compressPdf(file: Uint8Array, options: CompressPdfOptions): Promise<CompressResult>
```

- **Parse, don't validate** (global rule 23). The input is parsed once at the boundary into a strict type. For example, the file type comes from magic bytes, not the file name, and a wrong type fails fast with a typed error.
- **No `as` casts** (global rule 6). Narrow with real checks, for example `instanceof PDFRawStream`.
- Errors are typed values (`WrongFileType`, `PasswordRequired`, `TooLarge`, ...), so the UI can show a clear message.

### Worker protocol

- One Worker per tool page. It starts loading when the page is idle, before any file is added, so no request happens after a file arrives and the network log can show 0 (D-052).
- Messages: `run` (job id, tool, options, transferable buffers), `progress` (job id, 0 to 1), `done` (job id, output buffers), `error` (job id, typed error). `inspect` (job id, tool, one file) reads a file before the run and is answered by `inspected` (job id, page count, copy losses) or `error`, in the same Worker and one-job slot (D-067). A PDF is then read twice, by inspect and by the run: about 74 ms each for the 1.4 MB `scanned.pdf` in Bun [Fact, M2 step 4]. Cache the opened PDF in the Worker only if large files make this slow. Both sides parse every message and reject what does not match (`src/worker/protocol.ts`). `render` (job id, tool, `{ page, width, rotation }`, the file or nothing) draws one PDF page as a thumbnail and is answered by `rendered` (job id, a transferred `ImageBitmap`), in the same slot. The Worker keeps the last PDF open in PDF.js, and the runner sends a file's bytes only when the current Worker does not hold that file yet (D-068).
- `requests` (URL, type, time) goes from the Worker to the page ahead of an answer: the Worker's own requests, which the page's Resource Timing list does not have, so the network log and the Done panel can count them (D-138). A cancelled or crashed Worker never reports.
- Buffers are **transferred**, not copied, to save memory on phones.
- Cancel is not a message: the runner terminates the Worker, and the next run starts a new one (`src/worker/runner.ts`).
- Each tool has its own worker file that serves only that tool (`src/<tool>/worker.ts`), so a page loads only its own code.
- The runner runs one job at a time. A second run while one is active gets a `busy` error.
- PDF.js runs in the same thread as the tool's Worker code (M2 step 1). Its worker code starts itself and posts one handshake; the runner skips exactly that message, and every other unknown message still fails the job (D-062).
- `prepare()` starts the Worker early. The page calls it when idle (D-052). The site loads a tool's worker file with a Vite `?worker` import of its package export, for example `@jontro/engine/reverse-bytes/worker`.

### Libraries per tool

Versions read from npm on 10 December 2026 **[Fact]**. Pin exact versions at setup and check each release's age (global rule 22).

| Tool | Library | License | Note |
|---|---|---|---|
| Merge, split, organize, image to PDF, watermark, page numbers and stamps, remove metadata, crop/resize/margins, inspector | `@cantoo/pdf-lib` 2.11.1 | MIT | A maintained pdf-lib fork. One PDF library for everything. |
| Protect, unlock | `@cantoo/pdf-lib` 2.11.1 | MIT | `encrypt()`, AES-256. See the unlock gotcha below. |
| Compress PDF | `@cantoo/pdf-lib` + Canvas JPEG encoder (v1.0), own mozjpeg (v1.x) | MIT, BSD-style | Re-encode `DCTDecode` images |
| PDF to image, thumbnails, PDF to text | PDF.js (`pdfjs-dist` 6.5.438) | Apache-2.0 | `getTextContent` for text [Fact, spike]. WebP output waits for the M3 fallback (D-058) |
| Image compress (JPEG) | Canvas `convertToBlob` with quality (v1.0). **Own mozjpeg build** (v1.x, D-022) | Browser, BSD-style | Quality changes size as expected in Chromium and Firefox [Fact, browser test] |
| AVIF encode and decode (v1.x) | `@jsquash/avif` 2.1.1 | Apache-2.0 | Canvas returned PNG when asked for AVIF in Chromium and Firefox [Fact, browser test] |
| HEIC input (v1.x) | `libheif-js` 1.23.7, a separate unmodified WASM file | **LGPL-3.0** [Fact] | D-023. Never bundled into our code. Notice on the credits page. The only license exception. |
| Resize, crop, rotate, blur, watermark, convert, add text, border, rounded corners, stitch | Canvas / `OffscreenCanvas` | Browser | Jellykit does the same [Fact]. `fillText` and `roundRect` work in a Worker [Fact, browser test]. Bangla text with Hind Siliguri from bytes the page hands over, through `addFont`: the Worker draws the main thread's glyphs in all 3 [Fact, M3 step 1b, D-090]. Add the font before a font string names it, and draw on a fresh canvas |
| Filters | Own pixel loops on `ImageData` | | Not `ctx.filter`: Safari lacks it, especially on `OffscreenCanvas` [Claim] |
| Favicon and ICO | Own ICO writer (PNG entries) | | About 30 lines. `file` and Pillow read it [Fact, spike] |
| WebP output on Safari | `@jsquash/webp` 1.5.0, loaded only when Canvas cannot encode WebP | Apache-2.0 | D-028. Safari returns PNG for WebP [Claim]. `?webp-fallback` in a tool page's URL forces it, so CI runs it in all 3 browsers (D-089, D-098). Encodes in our Worker in all 3 [Fact, M3 step 1] |
| Remove metadata | Own segment walker: delete EXIF, XMP, IPTC, comments and unknown chunks from JPEG, PNG and WebP, keep the profile and the orientation. Lossless, no re-encode | | Built in M3 step 6 (`src/image/*-metadata.ts`). D-020, D-104 |
| OCR (v1.x) | Tesseract.js 7.0.0 | Apache-2.0 | Engine about 3.5 MB + 3 MB English data [Fact, N09] |
| Remove background (v1.x, gated) | `@huggingface/transformers` 4.3.2 or `onnxruntime-web` 1.31.1, u2netp (4.6 MB) + SlimSAM (13.8 MB) | Apache-2.0, MIT | Quality test first |
| Non-Latin PDF stamps (v1.1) | `@cantoo/pdf-lib` 2.11.1 with `@pdf-lib/fontkit` 2.0.12 | MIT | Subsets Hind Siliguri (OFL-1.1); patched to skip Bengali ো/ৌ decomposition (D-154). Hind Siliguri TTF bytes fetched from our own origin and handed to the Worker (D-090). |
| ZIP output | `fflate` 0.8.3 | MIT | 0.8.4 was under 7 days old in M1 (global rule 22) |
| High-quality resize | Canvas, halving step by step (`@jsquash/resize` not used, D-097) | Browser | One direct `drawImage` makes moiré in Firefox and WebKit; halving matches a box filter in all 3 [Fact, M3 step 1b] |
| Read EXIF (to show it before removing) | Own reader, `src/image/exif.ts` | | Reads the fields we show (GPS, camera, lens, dates, software, author, copyright) and the orientation. `exif-reader` 2.0.3 was planned, but it needs Node's `Buffer` (D-104). `exifr` dropped (no release since 2021). D-020 |

**Banned:** Ghostscript (AGPL), MuPDF / `mupdf` (AGPL), `@imgly/background-removal` (AGPL), RMBG models (non-commercial), the onnx-community ISNet copy (tagged AGPL). [D-008]

### Spike learnings to keep

1. **Compress PDF** [Fact, spike]: find `PDFRawStream` objects with `/Subtype /Image` and `/Filter /DCTDecode`. Decode, downscale, re-encode, then update `/Width` and `/Height`. Skip the image if the new one is not smaller. Save with `useObjectStreams: true`. Result: 14.09 MB to 0.82 MB at 150 dpi, quality 70. Decode with `createImageBitmap(blob, { colorSpaceConversion: "none" })`: a PDF reader ignores a profile inside the JPEG. Skip a JPEG with an EXIF orientation: a PDF reader ignores it, but the browser turns the pixels by it (D-084).
2. **Unlock PDF** [Fact, spike]: load with `{ password, ignoreEncryption: true }`. Before saving, delete every `PDFInvalidObject` (the old encrypted cross-reference stream) and the `/Filter /Standard` dictionary. Otherwise the output keeps a stale `/Encrypt` and pdf-lib refuses to reopen it.
3. **Remove PDF metadata** [Fact, spike]: pdf-lib writes every object it read, linked or not. So unlinking is not enough: after the cleaning, delete every object the catalog does not reach. That removes the orphaned XMP block, a removed attachment and the Info of an old saved version. Then set `largestObjectNumber` to the largest number left, or the trailer `/Size` is too big. Load with `updateMetadata: false`, or pdf-lib adds its own Producer. Save without object streams, so a byte search can prove a value is gone (D-083).
4. **Image metadata segment walker** [Fact, spike]: walk the JPEG markers up to Start of Scan, drop APP1 (EXIF, XMP), APP13 (IPTC) and COM, keep APP0 and APP2 (ICC colour profile), copy the rest. **Then write back a minimal APP1 with only the Orientation tag** when the original had one, or the photo shows sideways (D-037). Result: no EXIF or GPS, identical pixels, colour profile kept. PNG (`eXIf`, `tEXt`, `iTXt`, `zTXt`, `tIME` chunks) and WebP (`EXIF`, `XMP ` chunks) follow the same idea, built in M3 step 6 (D-104).
5. **Crop, resize, margins** [Fact, spike]: `setCropBox` for crop, `page.scale` for a new size with scaled content, `setSize` plus `translateContent` for margins. `pdfinfo -box` confirms the boxes.
6. **Browser encoders** [Fact, browser test]: check `blob.type` after every `convertToBlob`, because browsers silently return PNG for types they cannot encode.

### File format claims to verify (D-037)

Each one is a [Claim] until a spike or a test confirms it. Confirm it in the milestone that builds the tool.

| Claim | Check | Milestone |
|---|---|---|
| PDF.js renders a page and reads its text inside our own Worker, with `OffscreenCanvas`, in all 3 browsers | Render `hello.pdf` page 1 and read its text from the engine Worker in Playwright | M2 step 1. **Confirmed** in all 3 (`e2e/pdfjs.e2e.ts`). Needs an `OffscreenCanvas` factory, a no-op filter factory and `disableFontFace` (no `document` in a Worker). PDF.js's worker code then starts itself and posts a handshake, which the runner skips (D-062) |
| PDF.js loads WASM decoders (JPX, JBIG2), so the CSP needs `'wasm-unsafe-eval'` | Render a JPX page under the CSP in all 3 browsers | M2 step 1. **Not needed** (D-063). PDF.js uses WASM for JBIG2, JPX, ICC colour and PostScript functions, each with a JS fallback [Fact, source]. The page's meta CSP does not cover our Worker: WASM compiles there in all 3 browsers (`e2e/pdfjs.e2e.ts`). The JPX and JBIG2 decoders still load their files from `wasmUrl`, served by us (step 5) |
| pdf-lib `embedJpg` ignores EXIF orientation, so image to PDF needs its own rotation | Embed an orientation-6 JPEG, render with PDF.js | M2 step 7c. **Confirmed**: pdf-lib embeds the stored size. Image to PDF reads the EXIF tag and turns the drawing with a matrix, so the JPG is not encoded again. All 8 orientations, drawn by poppler, match Pillow's upright view (D-076) |
| Many bank PDFs carry an owner password, which pdf-lib refuses; `@cantoo/pdf-lib` can decrypt them with an empty user password | A restricted fixture through merge, then reopen in poppler | M2 step 3. **Confirmed** for AES-256 and RC4 128-bit, but not used: the saved copy is no longer encrypted, so it would lose its print and copy limits. Every tool but Unlock refuses an encrypted PDF, and Unlock needs the owner password for a restricted one (D-066, `test/pdf-open.test.ts`). Also found: pdf-lib loads a file with a PDF header but no valid catalog and fails only on first use, so the open functions read the page count at once |
| `copyPages` drops form fields, bookmarks and links | Merge a form PDF and a bookmarked PDF, inspect the output | M2 |
| A full rewrite by pdf-lib drops old saved versions (incremental updates) | Save a PDF with an incremental update that holds old metadata, clean it, grep the bytes | M2 |
| Readers accept `%PDF-` within the first 1024 bytes | Open a fixture with 100 junk bytes first in PDF.js and poppler | M1 (magic bytes). **Poppler confirmed:** `pdfinfo` reads `fixtures/junk-before-header.pdf`. **PDF.js confirmed** in M2 step 1 (`test/pdfjs.test.ts`) |
| Canvas fills transparent pixels with black when encoding JPEG | Encode a transparent PNG to JPEG in all 3 browsers | M1 (encoder helper). **Confirmed** in Chromium, Firefox and WebKit (`e2e/canvas-claims.e2e.ts`). Tools must paint a background first |
| `createImageBitmap` applies EXIF orientation by default in all 3 browsers | Decode an orientation-6 JPEG and check the width and height | M1. **Confirmed** in all 3 (`fixtures/orientation-6.jpg`, `e2e/canvas-claims.e2e.ts`) |
| Safari cannot encode WebP from a canvas (D-028) | Encode WebP and check `blob.type` | M1 found: Playwright's WebKit on Linux **does** encode WebP, so CI cannot test the Safari fallback without a switch that forces it (`?webp-fallback`, D-089, D-098). Safari on macOS stays unchecked [Claim]. `encodeImage` fails on any fallback, so a wrong guess shows as an error, not a PNG |
| `fflate` stores UTF-8 file names readable by Windows and macOS unzip | Zip a file named in Bangla, open it on both | M1 (ZIP download). **Partly confirmed:** fflate sets the UTF-8 flag (bit 11) for every non-ASCII name (its source, and an engine test), and a Bangla name round-trips in Playwright. Not yet opened in Windows or macOS unzip |

### Own WASM codecs (D-022, v1.x)

- **Where:** `packages/codecs/mozjpeg/` as a third workspace package. It has its own small C wrapper (`encode(rgba, width, height, quality) -> jpeg bytes`) and a typed TypeScript loader. The engine imports it like any other package.
- **Source:** mozjpeg, pinned to a release tag, fetched by the build script. Not vendored into git [Guess].
- **Build:** Emscripten in a pinned Docker image (`emscripten/emsdk:<version>`), so CI and laptops produce the same `.wasm`. The built `.wasm` and JS glue are committed, so a site build does not need Emscripten. A CI job rebuilds and fails if the output differs.
- **Lint:** `clang-tidy` and `clang-format` on the C wrapper.
- **Tests:** the encoder's output decodes. Its size at quality 75 is within 2% of `@jsquash/jpeg` on 5 fixture photos (a regression guard).
- **Benchmark:** speed and size against Canvas `convertToBlob` and `@jsquash/jpeg`. The numbers go into the README and the write-up.
- **When:** v1.x, as the upgrade for both compress tools (D-027). v1.0 uses the Canvas encoder.
- **Effort:** about 15 to 25 hours [Estimate].

### Compress PDF v2 (v1.x, D-035)

**Problem.** **[Fact, spike]** v1.0 re-encodes only `DCTDecode` (JPEG) images: 94% cut on a synthetic scan. Text PDFs, slide exports and screenshot PDFs gain little or nothing. Ghostscript, the usual tool, is AGPL and banned (D-008).

**Steps, in order of value per hour.** Each step ships alone, and each one passes the gate below. Steps 1 to 3 shipped 2026-12-24 (size breakdown, lossless pass, Flate to JPEG by placed size, JPEG 2000 to JPEG and the grayscale option). Step 4 was skipped after its spike failed (D-153). Steps 5 (strong mode) and 6 (presets and target size) shipped 2026-12-24 (D-150).

1. **Size breakdown first.** Reuse the PDF inspector: bytes taken by images, fonts, page content, metadata and the rest. Show it before compressing, with what can shrink. If nothing can, say "already small" instead of producing a 0% file. Low effort.
2. **Lossless pass, for every PDF.**
   - Save with object streams (`useObjectStreams: true`).
   - Flate-compress streams that have no filter, with `fflate` at level 9. Re-compress weak Flate streams and keep the result only if it is smaller.
   - Deduplicate identical objects by hash. Merged PDFs often hold the same font or logo many times.
   - Drop unused objects, page thumbnails (`/Thumb`), `/PieceInfo`, document JavaScript and metadata (reuse remove-metadata).
   - Keep the structure tree (accessibility), form fields, links and bookmarks.
   - Plan B: qpdf as WASM (Apache-2.0) with `--object-streams=generate --recompress-flate` [Claim].
3. **More image types.**
   - Flate images that look like photos (screenshots, PNG exports) become JPEG when that is smaller. Keep a soft mask (`/SMask`) as its own Flate stream.
   - Downsample by **placed size**, not pixel size: work out each image's effective DPI from its transform on the page. PDF.js's operator list gives the transforms [Claim].
   - JPEG 2000 (`JPXDecode`) images: decode with PDF.js, re-encode as JPEG [Claim, to spike].
   - Option: convert to grayscale.
4. **Font subsetting.** Fully embedded fonts can be most of a text PDF. Subset with HarfBuzz `hb-subset` as WASM (`harfbuzzjs`, MIT [Claim]). It needs the glyphs each font actually uses, read from the page content streams. The highest effort and the highest risk: spike first, and skip it if the spike fails.
5. **Strong mode (opt-in only).** Render each page with PDF.js to JPEG at a chosen DPI and rebuild the PDF. The text is no longer selectable, and the tool says so before it runs. Once OCR exists (v1.x), add an invisible text layer back.
6. **Presets and target size.** Low, medium and high (for example 72, 150 and 220 DPI), plus "target size", which searches the quality like the image compress tool.

**Benchmark corpus.** Five kinds of PDF, with no personal data: a text report, a slide export, a screenshot or mixed PDF, a scan, and a form. Record the cut per kind for every step. Ghostscript `/ebook` serves as a reference number only: run it by hand outside the repo, never as a dependency.

**Gate per step.** The step cuts at least one kind measurably, never makes a file bigger (the original is kept if so), and the output reopens in pdf-lib, PDF.js and poppler with the same page count and text.

**Effort.** Steps 1 to 3: about 15 to 20 h. Step 4: about 10 to 15 h, after its spike. Steps 5 and 6: about 5 to 8 h [Estimate]. Own mozjpeg (D-022) makes every JPEG step smaller again.

### Non-Latin text in PDF stamps (v1.1, D-035)

**Problem.** **[Fact]** pdf-lib's standard fonts cover WinAnsi only. PDF Watermark and Page numbers reject text outside WinAnsi with the `non-latin-text` error (D-036). Image tools already write Bangla with Hind Siliguri (D-090).

**Plan.** Embed a self-hosted OFL TTF or OTF with `@pdf-lib/fontkit` (MIT) and subset it (`embedFont` with `subset: true`). Use Hind Siliguri 600, the same family as the image tools. `@fontsource/hind-siliguri` ships woff2, which fontkit does not read, so add a TTF or OTF source under our own assets. The page fetches the font from our own origin and hands its bytes to the Worker, as image tools do (D-090), so the engine makes no request. Check the font against the license allowlist (OFL-1.1). Keep the `non-latin-text` guard for any PDF text tool without the font.

**Tests.** A Bangla fixture through PDF Watermark and Page numbers (header, footer, date, Bates). Reopen the output in pdf-lib, PDF.js and poppler with the same page count and text. Playwright tests on both pages.

**Effort.** About 4 to 6 h [Estimate].

### Library plan B

Every library sits behind the engine's own functions (global rule 25), so a swap touches one folder.

| Current | Plan B | When to switch |
|---|---|---|
| `@cantoo/pdf-lib` | `@libpdf/core` (MIT, 0.5.x in December 2026: encryption, PAdES digital signatures, forms, incremental save) | After its 1.0, or if the fork stalls, or for real digital signatures |
| PDF.js | `@embedpdf/pdfium` (MIT, PDFium in WASM, better rendering) | If PDF.js rendering is not good enough |
| Own mozjpeg WASM | `@jsquash/jpeg` (Apache-2.0, the same codec, prebuilt) | If our build breaks and blocks a release |

## 4. Site design

- One static page per tool at `/pdf/<slug>/` or `/images/<slug>/`, by its category (D-121), with a title, a description, a how-to and Schema.org `WebApplication` and `BreadcrumbList` data (D-117). The FAQ lives on the home page in v1.1 (D-116). **[Guess]** for the exact content (PRD open question 4).
- The page HTML holds the text for search. The React island holds the tool.
- The engine Worker and its WASM files load when the page is idle, after first paint and before any file is added (D-052). The JS budget counts only what loads before the engine.
- The service worker caches the shell, the islands and the engine after the first visit. Large models are cached only once used. Built in M1 (D-054): `apps/site/public/sw.js`, the kill switch `sw-kill-switch.js`, registration in `src/scripts/offline.ts`, tests in `e2e/offline.e2e.ts`.

## 5. Privacy enforcement

The CSP comes from **two places**, and the browser enforces both:

1. **Astro writes a `<meta>` CSP** for `script-src` and `style-src`, with a hash for every inline script and style (`security: { csp: true }`, **[Fact, Astro 7.4.14, M0 step 3]**).
   - No `'wasm-unsafe-eval'`: WASM runs only in our Workers, which the meta policy does not cover (D-063).
   - **Also set `default-src 'self'` in this meta policy** (D-033). Without any `default-src`, the directives nobody names (`font-src`, `media-src`, `frame-src`, `manifest-src`) allow every host, so an audio, iframe or font load could carry data out. In the meta policy it is safe: that policy has its own `script-src` with Astro's hashes.
   - **[Fact, M0 spike 10 December 2026]** Astro 7.4.14, Chromium and Firefox: the island hydrates, and fetch, image, audio, iframe and font loads to another origin are all blocked (`apps/site/e2e/csp.e2e.ts`). A control run with the CSP bypassed reaches the other origin, so the probes are real. WebKit passed the same test in M0 step 7 (D-042).
2. **Cloudflare `_headers` sends the rest.** A meta tag cannot set `frame-ancestors`, and the header has no access to Astro's hashes.

```
/*
  Content-Security-Policy: connect-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Content-Type-Options: nosniff
```

**[Fact, spike 10 December 2026]** Tested in headless Chromium against an Astro 7.4 build with a React island:

| Setup | Island works | `fetch` POST to another site |
|---|---|---|
| The first draft (`script-src 'self'` in the header) | **No.** Astro's inline hydration scripts are blocked | Blocked |
| The split above (Astro meta + header without `script-src`/`default-src`) | Yes | **Blocked** |

- **Rule:** never put `script-src`, `style-src` or `default-src` in the header. Each would override Astro's hashes and break every island.
- `connect-src` names every host the page may contact. A Playwright test checks that a tool run makes no request outside that list. A second test tries to reach another host by `fetch`, an image, an audio element, an iframe and a font, and checks that each one is blocked (D-033).
- **Limit of the proof** [Fact, CSP spec]: no CSP can block top-level navigation (`navigate-to` was removed from the spec), so a page could still leave with data in a URL. The CSP stops background requests, not our own code. The privacy page says exactly this and tells the reader to watch the network tab.
- **[Fact, live site, M0 step 12]** Cloudflare Workers static assets read `_headers`: the live page returns the header CSP, `Referrer-Policy`, `Permissions-Policy` and `X-Content-Type-Options`, next to the meta CSP. The island works and fonts load in Chromium, Firefox and WebKit with 0 CSP violations.
- **PDF.js under the CSP** [Fact, `pdfjs-dist` 6.5.438 source, M2 steps 1 and 5]: it has no `eval` path left (the `isEvalSupported` option is gone), so it needs no `unsafe-eval`. Its worker code is bundled into our tool Worker, not served as a separate file (D-062). Its own files are served from `/pdfjs/` under `'self'` (D-068): `standard_fonts` (text in fonts a PDF does not embed, without the GPL Liberation Sans), `cmaps` (CJK text) and `wasm/` (the JPX, JBIG2 and colour decoders and their JS fallbacks, D-063). `OwnAssetFactory` in `src/pdf/pdfjs.ts` fetches them, because PDF.js's default fetch reads `document.baseURI`, which a Worker lacks. Each file loads only when a PDF needs it, so it can show in the network log after a file is added.
- **No analytics** (D-144). The site lists no host but its own, so no script or beacon from another site can load.
- **COOP/COEP** (needed for multi-threaded WASM) are **not set at launch**. No launch tool needs them, and they block cross-origin files without CORP headers. Revisit for video tools.

## 6. Hosting

- **[Fact, D-006]** Cloudflare Workers static assets. The build output is a plain `dist/` folder, so a move to Render or Pages stays easy.
- **[Fact]** Cloudflare's per-file limit is 25 MB. The large files (ffmpeg core, big models) go to jsDelivr or R2 from v1.x. Add that host to `connect-src` only then (D-031).
- Deploy from CI on a push to `main`, after the pre-push gate passes (global rule 14).

## 7. Testing

**[Fact, D-013]**

| Layer | Tool | What it checks |
|---|---|---|
| Engine | `bun test` on `packages/engine/fixtures/` | The output is valid (reopens, page count, size, encryption flag). Spike checks become tests. |
| Browser | Playwright: Chromium, Firefox, WebKit | Per tool: drop a file, run, check the download. Plus the "no request outside the CSP list" check. |
| Speed | JS size check from M0, Lighthouse CI from M4 (D-034) | Tool page JS under 100 KB **gzipped** before the engine loads (size check), score 90+ on the desktop profile (Lighthouse, D-119). A pull request fails over budget. React alone uses about 69 KB of it [Fact, spike]. |
| Licenses | A license check in CI | Two SPDX allowlists (D-038): a strict one for code shipped to the browser (plus `OFL-1.1` for fonts) and a wider one for dev tools. Fails on GPL, AGPL or any license on neither list |

Fixtures: real files (a scanned PDF, an encrypted PDF, a form PDF, a phone HEIC with GPS data, a large PNG). No personal data in fixtures.

**Tests that exist (M0 to M2 step 10c):**

| File | What it checks |
|---|---|
| `packages/engine/src/read-bytes.test.ts` | `readBytes` returns the bytes, and undefined (not a throw) for a file the browser can no longer read (D-085) |
| `packages/engine/test/file-type.test.ts` | `detectFileType` on a real PDF fixture, PNG and JPEG signatures, and the typed error for unknown, short and empty input |
| `apps/site/e2e/csp.e2e.ts` | The theme switch island works under the meta CSP. Fetch, image, audio, iframe and font loads to another origin are blocked. A control run without the CSP reaches that origin. The CSP allows no host but our own, and a page asks no other. |
| `apps/site/e2e/design.e2e.ts` | The four page fonts load under the CSP (Hind Siliguri loads only in Watermark and Add text, D-130). Colours follow the system scheme, and `data-theme` overrides it. An unknown address returns 404 with the branded page and a link home. The theme switch cycles system, light and dark, and a saved choice survives a reload |
| `scripts/check-licenses.test.ts` | License expressions: single IDs, OR, AND, the build-only licenses kept out of shipped code, GPL and AGPL rejected, unknown shapes rejected. Reading `license` and the old `licenses` forms |
| `packages/engine/test/fixture.ts` | Not a test: the one `fixture(name)` helper the engine tests share |
| `packages/engine/test/worker.test.ts` | Protocol parsing, the Worker side, the runner (one job at a time, cancel, crash, unreadable message), the PDF.js handshake skip (D-062), `inspect` and its answer parser (D-067), `render` (bad requests, the file sent once per Worker), the pdf-shell test tool, and reverse-bytes in a real module Worker; a render that loses the Worker to a run while it reads its file keeps the open file known |
| `packages/engine/test/output.test.ts` | Output names (suffix, unique, NFC, no folder separators), "never a bigger file", and UTF-8 names in a ZIP |
| `packages/engine/test/decode.test.ts` | `decodeImage` with a fake browser decoder: the type and the animation flag from the real fixtures, a PDF and an unknown file refused before decoding, a failed decode is `broken-image` |
| `packages/engine/test/image-fixtures.test.ts` | The M3 image fixtures have their stated type, orientation 6 reads behind XMP and IPTC segments, each metadata chunk is present, and only `animated.webp` is animated |
| `packages/engine/test/encode.test.ts` | `encodeImage` fails with a typed error when the browser returns another type |
| `packages/engine/test/pdf-open.test.ts` | `openPdf` on the fixtures: plain PDFs open, every encrypted one is refused, broken files fail, metadata is left alone. `openWithPassword`: user or owner password, owner only for a restricted PDF, missing and wrong passwords. `copyLosses` finds form fields, bookmarks and a signature |
| `packages/engine/test/page-ranges.test.ts` | `parsePageRanges`: single pages, ranges, open ranges, order kept, and each typed error; `pagesInRanges` lists each page once, in page order |
| `packages/engine/test/merge.test.ts` | Merge PDF: the page count is the sum, pages keep input order (by page size), a protected or broken input fails the whole merge, fewer than 2 files or any option is refused |
| `packages/engine/test/pdfjs.test.ts` | PDF.js reads page text, opens a PDF whose header comes after junk bytes, refuses every encrypted PDF (D-066), and fails a non-PDF |
| `packages/engine/test/split.test.ts` | Split PDF on a 5-page source of A4 and square pages: keep (in typed order), one PDF per range, every N, odd and even, a 1-page odd and even, options that do not fit refused, a protected PDF refused |
| `packages/engine/test/organize.test.ts` | Organize pages: one plan reorders, duplicates, deletes and turns pages; a turn adds to the page's own rotation; a plan that does not fit the file is refused; a protected PDF refused, even one that opens with no password |
| `packages/engine/test/pdf-to-text.test.ts` | PDF to text: one entry per page; a short text page without an image is text, a scan with only a watermark is marked scanned; protected, non-PDF and options refused; inspect with PDF.js alone |
| `packages/engine/test/convert.test.ts` | The shared output options: the four settings read, anything else refused; Convert refuses bad options and an empty run; its inspect refuses a PDF and reports an animated WebP |
| `packages/engine/test/crop-image.test.ts` | Crop image: every turn and flip sends the source corners where the person sees them, the region moves to (0, 0); bad options, none or two images refused |
| `packages/engine/test/resize.test.ts` | Resize image: the new size by percent, by one side or by a box, always keeping the shape and never 0 pixels; bad sizes, bad options and an empty run refused |
| `packages/engine/test/compress-image.test.ts` | Compress image: the target-size search with a fake encoder (one encode when it fits, quality first, then pixels at the floor, PNG by pixels only, an unreachable target ends at 1 pixel); bad goals and options refused |
| `packages/engine/test/image-metadata.test.ts` | The JPEG, PNG and WebP walkers and the EXIF reader: every field the fixtures carry is found; the cleaned file has none of it, the same image bytes, its profile and its orientation (a new `eXIf` with a valid CRC, VP8X flags and RIFF size fixed); data after the image dropped; damaged files refused |
| `packages/engine/test/remove-photo-metadata.test.ts` | Remove photo metadata: the rows shown before the run, kept parts marked; a batch run; GIF, BMP, PDF, a damaged JPEG and any option refused |
| `packages/engine/test/image-border.test.ts` | Border and rounded corners: the border goes outside the image; the frame parser takes whole pixels and a colour only; bad options, no image and two images refused |
| `packages/engine/test/combine.test.ts` | Combine and stitch: the layout of a stack (aligned across) and a grid (centred in cells), each image at its own size; the largest scale under a side or an area limit; bad layouts, a bad colour and fewer than two images refused |
| `packages/engine/test/filters.test.ts` | Filters: each of the six on one pixel against values worked out by hand, the fixed order with a clamp between steps, alpha left alone, ties rounded to even; the settings parser; bad options and a preview before any image refused |
| `packages/engine/test/blur.test.ts` | Blur and pixelate: strength from the box size, black and pixelate exact on small images, blur stays inside its box and leaves one colour alone; the box parser and bad options refused |
| `packages/engine/test/watermark-image.test.ts` | Watermark image: the mark parser (the PDF tool's choices plus tile), Latin and Bangla allowed and other scripts refused, tile centres past every edge and capped on huge images, bad inputs refused |
| `packages/engine/test/add-text.test.ts` | Add text: the eight settings parsed exactly, the line wrap at spaces and between graphemes (a Bangla conjunct stays whole), bad options and the wrong number of font files refused |
| `packages/engine/test/favicon.test.ts` | Favicon: the ICO writer byte by byte (header, entries, 256 written as 0, PNGs in order); the background option refused unless see-through or #rrggbb |
| `packages/engine/test/base64.test.ts` | Image to Base64: the RFC 4648 vectors, each padding case, and Node's Base64 on a real photo across many chunks; the data URL type |
| `packages/engine/test/pdf-to-image.test.ts` | PDF to image options and refusals (drawing needs OffscreenCanvas, so it is proven in the browser test) |
| `packages/engine/test/image-to-pdf.test.ts` | Image to PDF: EXIF orientation and animation read from headers, page sizes for same as image (96 pixels per inch), A4 turned to suit and margins, the orientation matrix, refusals (a PDF, no inputs, bad options, a damaged image) |
| `packages/engine/test/unlock.test.ts` | Unlock: the qpdf fixtures (AES-256, RC4) with the user or owner password, a pdf-lib-protected PDF that pdf-lib reopens after the unlock (the spike's stale `/Encrypt`), wrong and empty passwords, an unprotected PDF and bad options refused |
| `packages/engine/test/protect.test.ts` | Protect: AES-256 with the open password, a round trip through Unlock, the permission bits written for limits (print only, none), the owner password opens, refusals (empty or equal owner password, bad options, a protected PDF), only a signature named as lost. Poppler confirmed the output by hand |
| `packages/engine/test/crop.test.ts` | Crop PDF: a crop as shares of the page with a per-page exception, resize to Letter scaled and centred, margins grow the page, other pages untouched, shown sides mapped onto a turned page, refusals (crop over 90%, bad sides, an exception on a page not chosen, margin over 200 mm, unknown size, a protected PDF) |
| `packages/engine/test/watermark.test.ts` | Watermark: the Latin guard matches pdf-lib's Helvetica character set (U+0020 to U+2FFF), a text mark only on chosen pages (read back with PDF.js), PNG and JPG image marks, placement on the page as shown (centre, corner, shrink to fit, a page turned 90), refusals (Bangla text, bad opacity or angle, blank text, a missing image, a GIF, a protected PDF). Poppler drew the 45 degree mark centred on a normal and a turned page by hand; overlapping ranges stamp a page once; `place` keeps a positive size on a page too small for the edge |
| `packages/engine/test/page-numbers.test.ts` | Page numbers: the line (text, number in each format, Bates with its prefix, date), chosen pages counted from the start number and read back with PDF.js, other pages untouched, refusals (non-Latin text, a prefix outside Bates, a middle place, a bad date or start, a protected PDF). Poppler drew the line at bottom centre on a normal and a turned page by hand |
| `packages/engine/test/inspector.test.ts` | PDF inspector: version, page sizes, fonts, no encryption; hidden data (Info fields, XMP, document ID, embedded files, comment authors, old versions) on `rich-metadata.pdf` and `incremental-update.pdf`; a protected PDF shows File and Security only, with AES-256 or RC4 and whether it needs a password; a subset tag dropped and a font file read as embedded; PDF dates; refusals; a `startxref` inside a stream is not an old version |
| `packages/engine/test/remove-metadata.test.ts` | Remove PDF metadata: every old value is gone from the bytes (Info, XMP, comment author, attachment, ID) on `rich-metadata.pdf`; the old saved version goes too, with a correct trailer `/Size`; attachments kept on request, the comment kept without its author; form field names stay; inspect gives the hidden data rows; protected PDF and bad options refused |
| `packages/engine/test/compress.test.ts` | Compress PDF with a stand-in re-encoder (our own `Reencode`): every JPEG of `scanned.pdf` re-encoded, capped by the page size at the level's DPI, with the new pixel size written; each level's DPI and quality; under a 5% cut the input comes back unchanged; a JPEG 2000 image left alone; protected PDF and bad options refused; a JPEG used as a soft mask never re-encoded |
| `apps/site/src/lib/*.test.ts` | The tool registry, the file and batch limits and their refusals, the Schema.org data, the sitemap (it lists every public page in `src/pages`), robots.txt, search, network log text, file sizes, run error messages, the resize size fields, the compress result line and names, the border slider ranges, and the page range and "will be lost" sentences |
| `apps/site/e2e/header.e2e.ts`, `network-log.e2e.ts` | The menu and search, and the network log (D-051, D-055) |
| `apps/site/e2e/input-tray.e2e.ts`, `run-panel.e2e.ts`, `download.e2e.ts`, `tool-page.e2e.ts` | The tool shell on the reverse-bytes test page: add, run, cancel, errors, download one file or a ZIP, the page template, the size warning and each limit refusal (D-126), and no request after a file is added, with the Done panel's proof line (D-129) |
| `apps/site/e2e/offline.e2e.ts` | The tool works with the network off after one visit, and the kill switch clears every cache (D-054) |
| `apps/site/e2e/canvas-claims.e2e.ts` | Browser facts: black JPEG fill under transparency, EXIF orientation in `createImageBitmap`, WebP encoding |
| `apps/site/e2e/merge.e2e.ts` | The real Merge PDF page: reorder, the output name and a download of the summed pages, the warning naming each file, a protected PDF refused on add and named in the Error panel, one PDF not enough |
| `apps/site/e2e/pdf-shell.e2e.ts` | The shared PDF parts on the pdf-shell test page: the "will be lost" warning, the page count, the page range field and its errors, and a protected PDF refused on add (D-066, D-067); the page grid (D-133): a real page drawn in our Worker in its own shape (A4 stays 1.414 tall), only pages near the view drawn (`long.pdf`, 40 pages), the "Page N of M" tag up to the last page, zoom from 100% to 400%, and a run that waits for a drawing page instead of failing busy |
| `apps/site/e2e/split.e2e.ts` | The real Split PDF page: pages chosen by click and Space stay in step with the field, a download name, every N with its field error and a ZIP of 4, odd and even with the warning and a read-only preview, a protected PDF refused on add |
| `apps/site/e2e/organize.e2e.ts` | The real Organize page: chosen pages turn (drawn turned, A4 on its side), duplicate and move, the save and its download name; delete keeps one page; reverse and start over; the warning |
| `apps/site/e2e/pdf-to-text.e2e.ts` | The real PDF to text page: text by page in a scroll box and a TXT download, a watermarked scan named scanned with no download, a protected PDF refused on add |
| `apps/site/e2e/convert.e2e.ts` | The real Convert image page: a transparent PNG to JPG with white behind it; `?webp-fallback` makes an upright WebP with no EXIF through our encoder (D-098); a batch as a ZIP with unique names; the first-frame note and a refused PDF; the format picker shows only what the format uses; before and after show sizes |
| `apps/site/e2e/crop-image.e2e.ts` | The real Crop image page: the fields crop the upright photo exactly; turn right and flip across move the pixels as the preview shows; a circle locks 1:1 with transparent corners; a ratio sets the box; the box moves by drag and arrow keys, and a corner by drag and arrow keys (D-094); `?webp-fallback`, and a refused PDF added after Remove, as the Photo Stage holds the tray's place (D-128) |
| `apps/site/e2e/resize.e2e.ts` | The real Resize image page: a width alone, a box with an upright photo, a percent on a batch into one ZIP, a preset with transparency kept; a bad number blocks Run, and a size past the canvas limit gives `image-too-large` |
| `apps/site/e2e/compress-image.e2e.ts` | The real Compress image page: a quality cut at the same pixel size; a 20 KB target met by a smaller pixel size; a PNG target met by pixels alone; an image that cannot get smaller stays unchanged, by name and bytes, alone and in a ZIP; a bad target blocks Run |
| `apps/site/e2e/remove-photo-metadata.e2e.ts` | The real Remove photo metadata page: the phone photo shows its GPS, then comes out without it, with the same decoded pixels, its profile and the right way up (the M3 done-when line); a PNG and a WebP clean in one ZIP; GIF and PDF refused |
| `apps/site/e2e/image-border.e2e.ts` | The real Border and rounded corners page: a red border outside the photo with see-through round corners in PNG; no border and no radius give the photo at its own size; JPG corners get the background colour, and the page says so |
| `apps/site/e2e/combine.e2e.ts` | The real Combine images page: a vertical stack keeps each size, centred, with the gap and transparent areas in the background colour; the tray order and top alignment in a row; a grid's size as columns change; a 4 x 70,000 px stack is warned about and scaled down to fit in Chromium and Firefox, and comes out whole in WebKit (D-106) |
| `apps/site/e2e/filters.e2e.ts` | The real Image filters page: grayscale and a contrast slider give exact bytes in all three browsers, alpha kept; the preview is the 800 px copy, follows Invert and comes back on Reset |
| `apps/site/e2e/blur-image.e2e.ts` | The real Blur and pixelate page: a black box covers its pixels and the rest is unchanged; two boxes with their own effects, a click selects, delete works |
| `apps/site/e2e/watermark-image.e2e.ts` | The real Watermark image page: centred Latin text, Bangla with our own font loaded and other scripts caught as typed, an image mark tiled into every quarter, a batch of two as a ZIP |
| `apps/site/e2e/add-text.e2e.ts` | The real Add text page: outlined white text at the bottom centre, a Bangla caption bar below that leaves the image alone, Chivo Mono at the top left, other scripts caught as typed |
| `apps/site/e2e/favicon.e2e.ts` | The real Favicon page: the ZIP holds the ICO (four sizes), five PNGs and the manifest; a wide image fits with see-through or a chosen colour around it; the Apple icon is white there; the HTML is shown |
| `apps/site/e2e/base64.e2e.ts` | The real Image to Base64 page: exact Base64 and a PNG data URL; the type comes from the bytes, not the name; a non-image is refused |
| `apps/site/e2e/pdf-to-image.e2e.ts` | The real PDF to image page: a PNG at 72 DPI is 595 x 842 pixels for A4, a WebP through our own encoder with `?webp-fallback` (D-058), chosen pages become a ZIP of JPGs, an A0 poster at 300 DPI is drawn under Safari's canvas area in its own shape and the Note says so (`poster.pdf`) |
| `apps/site/e2e/image-to-pdf.e2e.ts` | The real Image to PDF page: JPG, PNG, WebP, BMP and GIF in one PDF in the order set, one image named after itself, an animated GIF's first-frame Note, a damaged image and a PDF refused on add |
| `apps/site/e2e/unlock.e2e.ts` | The real Unlock page: a wrong password refused and the file kept, the owner password unlocks with Enter or the button, a PDF with no password refused on add |
| `apps/site/e2e/protect.e2e.ts` | The real Protect page: passwords must match, limits need a different owner password, a protected PDF refused on add, a signed one warned about |
| `apps/site/e2e/crop.e2e.ts` | The real Crop page: an edge dragged with the mouse and moved with the keys, a page with its own crop while the others keep the shared one, resize and margins runs, a bad margin caught |
| `apps/site/e2e/watermark.e2e.ts` | The real Watermark page: a red text mark at the top right of chosen pages, Bangla caught as it is typed, a PNG image mark and a GIF refused on pick |
| `apps/site/e2e/page-numbers.e2e.ts` | The real Page numbers page: the example line follows the pages, start number, text and Bates prefix; the numbered PDF downloads; non-Latin text and a bad start number caught before the run |
| `apps/site/e2e/inspector.e2e.ts` | The real Inspector page: the report shows on add with hidden data, a protected PDF shows two sections, a non-PDF refused |
| `apps/site/e2e/remove-metadata.e2e.ts` | The real Remove metadata page: hidden data shown on add, removed, what is left shown, the download holds no author; no keep checkbox without attachments; a protected PDF refused |
| `apps/site/e2e/compress.e2e.ts` | The real Compress page with each browser's own JPEG encoder: the scan shrinks by more than half and downloads as `scanned-compressed.pdf`; a PDF that cannot shrink is kept, with no download |
| `apps/site/e2e/canvas-worker.e2e.ts` | In our Worker, in all 3 browsers: Bangla in Hind Siliguri draws the main thread's glyphs, not the fallback's (D-090); `canvasFits` finds the longest side and passes an 8192 x 8192 canvas (D-095); halving step by step downscales without moiré (D-097) |
| `apps/site/e2e/webp.e2e.ts` | Through `encodeOutput`, in our Worker in all 3 browsers: the forced `@jsquash/webp` fallback keeps colour and transparency and loads one `.wasm` file from our own origin (M3 step 1, D-089, D-096); a JPEG gets white behind transparent areas (M3 step 3, D-037) |
| `apps/site/e2e/pdfjs.e2e.ts` | PDF.js draws and reads a page inside our Worker in all 3 browsers, and that Worker may compile WASM (D-062, D-063); Helvetica without Liberation makes no request; JPEG 2000 decodes with `openjpeg.wasm` from `/pdfjs/`; a restricted PDF is refused (D-066, D-068) |
| `apps/site/e2e/category.e2e.ts`, `home.e2e.ts`, `privacy-credits.e2e.ts` | The M4 pages: each category page lists its tools in registry order, the tool page breadcrumb links to its category, and each tool page carries its Schema.org data (D-117); the home page bands; the privacy page shows the sent CSP and the credits list every license (D-125) |
| `apps/site/e2e/phone.e2e.ts` | Every page in the sitemap at 360px wide: an `h1` shows and nothing scrolls sideways (M4 step 7; mobile pass after v1.4, D-151) |
| `apps/site/e2e/layout.e2e.ts` | The M4 step 8b layout: the Photo Stage takes the tray's place on the 6 one-image tools and Remove brings it back (D-128); the side panel keeps its key in view on a 1366 x 768 screen (D-129); pages show 4 or more across, and on a phone the list has no inner scroll and its sticky row leads to the options (D-133) |
| `apps/site/e2e/seo.e2e.ts` | A tool page's canonical link and Open Graph tags with its category image; the share images, the sitemap and robots.txt are served (D-115) |
| `scripts/check-em-dash.test.ts` | Em dash lines are found and numbered, en dash and hyphen pass, binary files are skipped |
| `scripts/check-js-size.test.ts` | Script URLs, inline scripts and static imports are found. A dynamic `import()` (the engine) is not counted |

Unit tests end in `.test.ts` and run with `bun test`. Playwright tests end in `.e2e.ts`, so `bun test` skips them (D-045).

## 8. Code quality tooling

**[Fact, D-019]** ESLint 10 + `typescript-eslint` (type-aware) + `eslint-plugin-astro`, and Prettier + `prettier-plugin-astro` + `prettier-plugin-tailwindcss`.

- **Pin TypeScript 6.0.3.** [Fact, npm] TypeScript 7 is `latest`, but `typescript-eslint` 8.74 (installed) needs TypeScript below 6.1, and `@astrojs/check` needs 5 or 6.
- `knip` for unused files, exports and dependencies.
- `lefthook` for the pre-push hook, which runs the full `bun run check`. `husky` has had no release since 2024.
- No update bot (D-044). Update by hand with `bun update`; `minimumReleaseAge` in `bunfig.toml` still enforces the 7-day wait. Action SHAs in `.github/workflows/` are updated by hand too.
- **[Fact, clean local copy, M0 step 11]** Playwright runs under Bun, so CI installs Bun only. **[Fact, M4 step 8]** `lhci` starts with a `node` shebang, so its CI job uses the runner's own Node and Chrome.

### CI (GitHub Actions)

- **Pull request:** frozen install, format check, lint, typecheck (`astro check` + `tsc`), `bun test`, build, Playwright (3 browsers), JS size check, Lighthouse CI (desktop gate, mobile log, D-119), license check, knip, em dash check.
- **Push to `main`:** the same, then `wrangler deploy`. Lighthouse is a CI job, not part of `bun run check`: it runs Chrome on every page and takes minutes (D-034).

## 9. Supply chain

- Commit `bun.lock` (global rule 21).
- New packages must be at least 7 days old (global rule 22). **[Fact, Bun docs]** Set it in the repo's `bunfig.toml`, in seconds:

```toml
[install]
minimumReleaseAge = 604800  # 7 days
```
- Pin exact versions, with no `^`.

### License check (D-038 to D-041)

`scripts/check-licenses.ts` reads the `license` field of every installed package. Packages reached from the `dependencies` of `apps/site` and `packages/engine` use the shipped list. Everything else uses the dev list. So build tools (Astro, Tailwind) belong in `devDependencies`.

**Limits.** It cannot see what is not an npm license field:
- Files added by hand (a font, a committed `.wasm`). Fonts therefore come from `@fontsource` packages (D-041).
- Fixture files from elsewhere. They never ship, but they sit in this public repo: `signed.pdf` (pyHanko test data, MIT, full notice in `fixtures/signed.pdf.LICENSE`, D-061) and `scanned.pdf` (the user's scan of a book's covers, D-064).
- Code bundled inside a package under another license. **[Claim]** `@jsquash/webp` (Apache-2.0) contains `libwebp` (BSD-3-Clause). **[Fact, M2 step 5]** PDF.js files served from `/pdfjs/`: Foxit fonts BSD-3-Clause (PDFium), Adobe cmaps BSD-3-Clause, the JBIG2 decoder BSD-3-Clause and Apache-2.0, OpenJPEG BSD-2-Clause, qcms MIT. Their license files are served next to them. Not served: Liberation Sans (GPLv2 with a font exception, D-068) and QuickJS (not needed). The license check reads npm fields only, so this list is checked by review; the M4 credits page lists them.
- **Done (M4 step 4, D-125):** `/credits/` lists the shipped packages and the code above with their license texts, from `apps/site/src/lib/credits.ts`. Add `libheif-js` there in v1.x (D-023). Own mozjpeg (v1.x) adds the IJG license, which is not on the shipped list and needs its own decision.

## 10. Later, not now

- Preact instead of React was measured (12 KB vs 69 KB gzipped) and declined in D-017. Revisit only if the page budget becomes a problem.

- Custom WASM for 1 or 2 hot paths, after a benchmark. Language by research (C++, Rust or Python) [D-007].
- Publish `packages/engine` to npm as `@jontro/engine` [D-014], if wanted.
- Video tools (WebCodecs, Mediabunny MPL-2.0, ffmpeg.wasm), with COOP/COEP.
