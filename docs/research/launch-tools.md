# Launch tools: research and shortlist

Done on 10 December 2026 for decision D-009. Scope is PDF and image tools only (D-004). PDF comes first.

## How to read the tags

- **[Fact]** A page or API I opened says this.
- **[Claim]** Seen in a source I did not check in depth.
- **[Estimate]** Worked out from stated assumptions.
- **[Guess]** My judgment. Not in a source.

## Method

1. **Demand.** Google autocomplete (US, English) for seed words such as `pdf `, `pdf to`, `compress `, `image `, `jpg to`, `remove `. Autocomplete lists the most common searches first, so the position is a rough popularity signal. It gives no volumes. **[Fact]** for the lists, **[Guess]** that the order tracks volume.
2. **Competitor order.** The tool order on the iLovePDF and iLoveIMG home pages. **[Guess]** These sites put their most-used tools first.
3. **Score.** Each tool gets three scores from 1 to 3:
   - **Demand (D):** 3 = in the top suggestions of a broad seed, or in the first row of iLovePDF or iLoveIMG.
   - **Privacy (P):** 3 = people often use it on IDs, contracts, bank papers or personal photos.
   - **Effort (E):** 1 = a proven permissive library does it, 3 = no good browser library, or it needs a model.

Free signals only. No paid keyword tool was used, so no search volumes are known.

## Demand signals

### Google autocomplete [Fact]

| Seed | Suggestions, in order |
|---|---|
| `pdf ` | pdf editor, pdf to word, pdf converter, pdf combiner, pdf to jpg, pdf merger, pdf to png, pdf compressor, pdf filler |
| `pdf to` | pdf to word, pdf to jpg, pdf to png, pdf to docx, pdf to epub, pdf to excel, pdf to image |
| `compress ` | compress pdf, compress video, compress image, compress file, compress gif, compress png, compress jpg |
| `image ` | image search, image resizer, image generator, image to pdf, image editor, image compressor, image to text, image upscaler |
| `image to` | image to pdf, image to text, image to gif, image to video, image to svg |
| `jpg to` | jpg to pdf, jpg to png, jpg to svg, jpg to jpeg, jpg to ico, jpg to webp |
| `png to` | png to pdf, png to jpg, png to svg, png to ico, png to jpeg, png to webp |
| `convert ` | convert pdf to word, convert cm to inches, convert pdf to jpg, convert heic to jpg, convert kg to lbs |
| `remove ` | remove bg, remove background, remove background from image, remove watermark |
| `pdf page` | pdf page remover, pdf page extractor, pdf page splitter, pdf page editor, pdf page rearrange |
| `image compress` | image compressor, ..., **image compressor to 20kb** |
| `heic to` / `webp to` / `avif to` | heic to jpg, heic to png, heic to pdf / webp to png, webp to jpg / avif to jpg, avif to png |

Each of `merge `, `split pdf`, `sign pdf`, `edit pdf`, `unlock pdf`, `protect pdf`, `rotate pdf`, `resize image` and `crop image` returns itself first, plus "online free" variants.

### Competitor home page order [Fact]

- **iLovePDF:** Merge, Split, Compress, PDF to Word, PDF to PowerPoint, PDF to Excel, Word to PDF, PowerPoint to PDF, Excel to PDF, Edit, PDF to JPG, JPG to PDF, Sign, Watermark, Rotate, HTML to PDF, Unlock, Protect, Organize, PDF/A, Repair, Page numbers, Scan to PDF, OCR, Compare, Redact, Crop, Forms, ...
- **iLoveIMG:** Compress, Resize, Crop, Convert to JPG, Convert from JPG, Photo editor, Upscale, Remove background, Watermark, Meme generator, Rotate, HTML to image, Blur face.

## Scores

### PDF

| Tool | N09 features | D | P | E | Note |
|---|---|---|---|---|---|
| Merge PDF | 93 | 3 | 3 | 1 | pdf-lib |
| Split / extract pages | 94, 95, 139 | 3 | 3 | 1 | pdf-lib |
| Compress PDF | 92 | 3 | 3 | **3** | See risk 1 |
| PDF to JPG / PNG / WebP | 104, 136 to 138 | 3 | 2 | 1 | PDF.js renders, Canvas encodes |
| Image to PDF | 25 | 3 | 3 | 1 | pdf-lib |
| Sign PDF | 103 | 3 | 3 | 2 | Draw or type a signature, place it |
| Organize pages (rotate, delete, reorder, duplicate) | 96 to 101, 113 | 2 | 2 | 1 | One screen of page thumbnails |
| Protect PDF (add password) | 141 | 2 | 3 | 2 | See risk 2 |
| Unlock PDF (known password) | 140 | 2 | 3 | 2 | See risk 2 |
| Watermark PDF | 109 | 2 | 2 | 1 | pdf-lib |
| Page numbers | 110 | 2 | 1 | 1 | pdf-lib |
| Fill PDF forms | 589 | 2 | 3 | 2 | "pdf filler" is in the `pdf ` list. pdf-lib reads AcroForm fields |
| Edit PDF (add text, shapes) | 89, 102 | 3 | 3 | 3 | True text editing is hard. Adding text on top is E2 |
| Redact PDF | 115 | 1 | 3 | 3 | Real redaction must remove the text, not cover it |
| OCR PDF | 614 | 2 | 3 | 3 | Tesseract.js, slow on phones |
| Remove PDF metadata | 107 | 1 | 3 | 1 | Strong privacy story, low demand |
| Crop PDF | 146 | 1 | 1 | 1 | |
| PDF to Word / Excel / PowerPoint | 584 to 586 | 3 | 3 | **3** | High demand, poor in the browser. After launch |
| Word / Excel / PowerPoint to PDF | 129 to 131 | 3 | 3 | **3** | LibreOffice WASM is very large. After launch |

### Image

| Tool | N09 features | D | P | E | Note |
|---|---|---|---|---|---|
| Compress image (incl. to a target size, e.g. 20 KB) | 3, 10, 14, 578 | 3 | 2 | 1 | jSquash codecs. "to 20kb" shows up in autocomplete |
| Resize image | 5, 12 | 3 | 2 | 1 | Canvas or a WASM resizer |
| Convert (JPG, PNG, WebP, AVIF, HEIC) | 4, 13, 63 to 72, 583 | 3 | 2 | 2 | HEIC needs a decoder (libheif). AVIF via jSquash |
| Crop, rotate, flip | 6, 7, 49, 50, 55 | 3 | 2 | 1 | |
| Remove background | 78 | 3 | 3 | **3** | See risk 3 |
| Image to text (OCR) | 614 | 3 | 3 | 2 | Tesseract.js, Apache-2.0 |
| Blur or pixelate faces and areas | 15, 16, 42 | 2 | 3 | 2 | Manual box first. Face detection with MediaPipe later |
| Remove metadata (EXIF, GPS) | 9 | 2 | 3 | 1 | The clearest privacy story on the site |
| Watermark image | 24 | 2 | 1 | 1 | |
| Photo editor | 1 | 3 | 2 | 3 | Large. After launch |
| ID / passport photo | 579 | 2 | 3 | 2 | Size presets per country |
| Image to SVG | 593 | 2 | 1 | 2 | |
| Upscale | 582 | 3 | 2 | closed | Heavy AI model, closed in N09 |

## Proposed launch 20 (superseded: D-010, then D-027 and `plans/ROADMAP.md`)

Ranked by D + P, minus effort, with PDF first. **[Guess]** for the ranking itself.

**PDF (11)**

1. Merge PDF
2. Split PDF (and extract pages)
3. Compress PDF (spike first, risk 1)
4. PDF to image (JPG, PNG, WebP)
5. Image to PDF
6. Sign PDF
7. Organize pages (rotate, delete, reorder)
8. Protect PDF
9. Unlock PDF
10. Watermark PDF
11. Page numbers

**Image (9)**

12. Compress image (with target size)
13. Resize image
14. Convert image (incl. HEIC, WebP, AVIF)
15. Crop, rotate, flip
16. Remove metadata (EXIF, GPS)
17. Blur and pixelate (manual areas)
18. Image to text (OCR)
19. Watermark image
20. Remove background (people, plus click to select)

**First in line after launch:** Fill PDF forms, Edit PDF (add text), ID photo, Remove PDF metadata, OCR PDF, then the Office conversions.

## Risks: spike results (10 December 2026)

Spike code lives in the session scratchpad, not in this repo. It ran on Bun 1.3.14 with `@cantoo/pdf-lib` 2.11.1 (MIT) and `sharp` 0.35.6. In the browser, sharp is replaced by jSquash or Canvas. The PDF logic stays the same.

### 1. Compress PDF: works for scanned (JPEG) PDFs [Fact, my spike]

Method: open the PDF, find every JPEG image (`DCTDecode`), downscale it, re-encode it, and save with object streams.

| Setting | Size (from 14.09 MB) | Cut | Time |
|---|---|---|---|
| 300 dpi, quality 70 | 3.19 MB | 77% | 2.3 s |
| 150 dpi, quality 70 | 0.82 MB | 94% | 0.8 s |
| 150 dpi, quality 50 | 0.60 MB | 96% | 0.7 s |
| 120 dpi, quality 60 | 0.48 MB | 97% | 0.6 s |

- The output reopens, and a crop at 150 dpi, quality 70 reads cleanly.
- **Limit:** the test file was a synthetic 4-page A4 scan at 300 dpi with added noise, so the cuts are higher than on real scans [Guess]. Retest on real files.
- **Not covered yet:** Flate images (screenshots, PNG-like), JBIG2 and CCITT scans, and text-only PDFs. Those need more work, or the tool should say "already small".
- Ghostscript stays out (AGPL). It is not needed for the main case.

### 2. Protect and Unlock: work with `@cantoo/pdf-lib` [Fact, my spike]

- The fork (MIT, last release 15 September 2026) adds `encrypt()`. That means no qpdf is needed.
- **Protect:** AES-256 with user and owner passwords and permissions. poppler `pdfinfo` confirms `Encrypted: yes (print:yes copy:no change:no algorithm:AES-256)`. A wrong password is refused.
- **Unlock** (the user knows the password): load with `{ password, ignoreEncryption: true }`, then save. **Gotcha:** the file keeps a stale encrypt marker (the old cross-reference stream, an unreadable object), and pdf-lib then refuses to reopen it. Fix: delete `PDFInvalidObject` entries and the `/Filter /Standard` dictionary before saving. After that, poppler shows `Encrypted: no`, the text extracts, and pdf-lib reopens it.
- Backup engine if the fork stalls: `qpdf-wasm-esm-embedded` (Apache-2.0, about 1.8 MB unpacked). qpdf itself is Apache-2.0 [Fact].

### 3. Remove background: options found, quality not tested [Fact for licenses and sizes]

| Model | License | Download | Handles |
|---|---|---|---|
| MediaPipe selfie segmenter | Apache-2.0 | 0.25 MB (+ runtime) | People only |
| MediaPipe interactive segmenter | Apache-2.0 | about 6 MB (+ runtime) | Click to select |
| SlimSAM 77 (quantized) | Apache-2.0 | 8.9 + 4.9 = 13.8 MB | Click to select, any object |
| U2-Net small (u2netp) | Apache-2.0 | 4.6 MB | Any object, automatic, rough edges [Claim] |
| MODNet (quantized) | Apache-2.0 | 6.6 MB | Portraits only |
| ISNet general (int8) | Original DIS repo: Apache-2.0. The onnx-community copy is tagged AGPL, so convert from the original weights ourselves | 44.3 MB | Any object, automatic |
| BiRefNet lite (fp16) | MIT | 114.5 MB | Any object, best quality, too big |
| RMBG-1.4, RMBG-2.0 | Custom (non-commercial) | | Out |

Runtimes: `onnxruntime-web` (MIT), `@huggingface/transformers` (Apache-2.0), `@mediapipe/tasks-vision` (Apache-2.0).

**[Guess]** A good free path is: automatic with u2netp (small), then click to refine with SlimSAM. ISNet int8 is an optional "high quality" download for desktop. This needs a browser spike that compares quality on 10 real photos (people, products, pets, hair) before it ships.

### 4. Office conversion

No change. It stays out of the launch.

## v1.0 recheck (10 December 2026)

D-027 changed the launch to 27 easy tools. The 7 new tools and the Canvas-based image tools were rechecked.

### PDF, in Bun with `@cantoo/pdf-lib` and `pdfjs-dist` 6.5.438 [Fact, spike]

| Tool | Result |
|---|---|
| PDF to text | PDF.js `getTextContent` returned the exact text of all 3 test pages |
| Remove PDF metadata | First try **failed**: the author's name stayed, inside the orphaned XMP object. After deleting the XMP object itself and the Info dictionary: no title, author, creator or producer left, and `pdfinfo` shows only the page count |
| Crop, resize, margins | `setCropBox`, `scale` (A4 to Letter) and `setSize` + `translateContent` all confirmed by `pdfinfo -box` |
| PDF inspector | Version from the header, page count, page sizes, font names and the encryption flag all read correctly |

### Image, own code [Fact, spike]

| Tool | Result |
|---|---|
| Remove metadata (JPEG segment walker) | EXIF and GPS gone, colour profile kept, **pixels identical**, 3,982 to 3,616 bytes |
| Favicon and ICO | Own writer (PNG entries, 16/32/48/256). `file` and Pillow both read all 4 sizes |

### Canvas in real browsers [Fact, headless Chromium and Firefox via Playwright 1.65.2]

| Check | Chromium | Firefox |
|---|---|---|
| `ctx.filter = "grayscale(1)"` on OffscreenCanvas | Works | Works |
| Encode JPEG / WebP / PNG | Works | Works |
| Encode AVIF | **Returns PNG** | **Returns PNG** |
| JPEG quality 0.3 vs 0.9 | 4,600 vs 9,995 bytes | 5,923 vs 20,075 bytes |
| Canvas 1200 x 60000 (72 MP) | Works | Works |
| `fillText` in a Worker | Works | Works |
| `roundRect` clip | Works | Works |
| Decode BMP and GIF | Works | Works |

**WebKit not tested:** its test browser needs system libraries this machine lacks (installing them needs sudo). From docs and bug trackers [Claim]:

- Safari returns PNG when asked for WebP ([caniuse](https://caniuse.com/mdn-api_offscreencanvas_converttoblob_option_type_parameter_webp), [WebKit bug 226950](https://bugs.webkit.org/show_bug.cgi?id=226950)).
- Safari lacks `ctx.filter`, at least on `OffscreenCanvas` ([caniuse](https://caniuse.com/mdn-api_offscreencanvasrenderingcontext2d_filter), [WebKit bug 275436](https://bugs.webkit.org/show_bug.cgi?id=275436)).
- Safari's canvas area limit is lower and varies by version: 4096 x 4096 on older iOS, raised in iOS 18, and a different value on macOS ([PQINA](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/), [WebKit bug 230855](https://bugs.webkit.org/show_bug.cgi?id=230855)).

**Consequences:** filters are written as own pixel loops; every encode checks `blob.type`; stitch detects the canvas limit at runtime; WebP output on Safari uses a `@jsquash/webp` fallback (D-028); CI must run WebKit from M0.

### Slug check, 11 December 2026 [Fact]

Google autocomplete (English, US) for the seed words behind the 27 tool slugs in `apps/site/src/lib/tools.ts`. Autocomplete shows that a term is searched, not how often.

| Seed | First suggestions | Result |
|---|---|---|
| `remove exif`, `remove metadata`, `remove photo` | remove exif data, remove metadata from photo, remove photo metadata | "remove photo data" is not searched. Slug changed to `remove-photo-metadata` |
| `stitch`, `combine images` | stitch fix, stitch (cartoon) / combine images, combine images into one | "stitch" means other things. Slug changed to `combine-images` |
| `add page numbers`, `pdf page num` | add page numbers to pdf, pdf page numbering | `pdf-page-numbers` kept |
| `blur image`, `blur face` | blur image, blur image online free, blur face in photo | `blur-image` kept |
| `organize pdf`, `crop pdf`, `pdf to text`, `image to base64`, `add text to`, `favicon`, `image border`, `image filter`, `pdf metadata`, `pdf inspector` | each returns its own term first, or the slug's words (organize pdf pages, add text to image, favicon maker, pdf metadata remover) | kept |

## Sources

- Google autocomplete endpoint `suggestqueries.google.com`, queried 10 December 2026 and 11 December 2026 (slug check)
- https://www.ilovepdf.com/ and https://www.iloveimg.com/ home pages, 10 December 2026
- npm registry: `@cantoo/pdf-lib`, `qpdf-wasm-esm-embedded`, `@jsquash/*`, `@mediapipe/tasks-vision`, `onnxruntime-web`, `@huggingface/transformers`, `mupdf` (AGPL, out)
- qpdf, DIS and U-2-Net LICENSE files on GitHub
- Hugging Face model API: `Xenova/slimsam-77-uniform`, `onnx-community/BiRefNet_lite-ONNX`, `Xenova/modnet`, `onnx-community/ISNet-ONNX`, `briaai/RMBG-1.4`, `briaai/RMBG-2.0`
- N09, a private idea list (feature numbers, MediaPipe sizes). Ask the owner about N09 when you plan.
