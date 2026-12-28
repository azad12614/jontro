# Changelog

Every release gets a git tag and an entry here (D-025). Versions follow SemVer: a major version adds a tool group or a platform, a minor version adds tools to a group, and a patch fixes.

## [1.2.0] - 2026-12-28

### PDF tools (6 new)
- Sign PDF: upload, draw, or type a PNG signature; place on chosen pages
- Fill PDF forms: fill text, checkbox, dropdown, option-list, radio-group fields; flatten option
- Edit PDF: add text, rectangle, ellipse, line, arrow, image marks to pages
- Redact PDF: opaque redaction boxes with compliance report
- N-up PDF: 2/4/6/9/16 pages per sheet with margins and gutters
- Booklet PDF: printer spreads for saddle-stitch folding, padded to multiple of 4

### Tool registry and redirects
- 33 tools total (20 PDF, 13 image)
- Redirects from old /tools/<slug>/ URLs to new category paths for the 6 new PDF tools

### Performance
- JS size budget (D-034): engine subpath exports tree-shake pdf-lib/fontkit off tool pages; largest page 98.5 KB gzipped (down from ~830 KB)

## [1.1.0] - 2026-12-24

### Page features
- FAQ on the home page: shared questions in bordered, collapsible items
- Related tools row on every tool page: links to nearby tools plus an "All PDF tools"/"All image tools" link
- `llms.txt` at the site root, listing every tool and page

### PDF
- Non-Latin text (Bangla) in PDF Watermark and Page numbers, via a self-hosted Hind Siliguri font and a fontkit patch

### Compress PDF v2 (steps 1 to 3, 5 and 6; step 4 skipped)
- Inspector shows a size breakdown: bytes taken by images, fonts, page content, metadata and other
- Lossless pass: drops metadata, page thumbnails, JavaScript and OpenAction; saves with object streams 
- More image types: Flate-to-JPEG photos, downsampling by placed size, JPEG 2000 to JPEG, and a grayscale option
- Strong mode flattens a scan to pictures and warns about lost text, links, fields and bookmarks
- Presets and target size: Low/Medium/High plus a target such as 200 KB

## [1.0.0] - 2026-12-13

The first public release: 27 PDF and image tools that run in the browser. Files never leave the device. Released on the `workers.dev` address . The domain comes later, and the file and batch limits are still estimates.

### PDF tools (14)

Merge PDF, Split PDF, Compress PDF, PDF to image, Image to PDF, Protect PDF, Unlock PDF, Organize pages, Watermark PDF, Page numbers, Remove PDF metadata, Crop PDF, PDF to text, PDF inspector.

### Image tools (13)

Compress image, Resize image, Convert image, Crop image, Blur and pixelate, Remove photo metadata, Watermark image, Filters, Add text, Border and corners, Favicon maker, Image to Base64, Combine images.

### Privacy

- All processing runs in Web Workers on the device. Nothing is uploaded.
- A strict Content Security Policy lets each page talk only to its own site. There is no analytics.
- Each tool page shows a network log of every request it makes.
- The tools keep working offline after one visit.
- The privacy page explains the CSP and how to check it in DevTools. The credits page lists every shipped package and its license.

### Site

- A home page, a page per category at `/pdf/` and `/images/`, and the header menu and search.
- Old `/tools/<slug>/` links redirect to the new paths.
- Schema.org data, a sitemap, `robots.txt`, canonical links and Open Graph images.
- File and batch limits per input kind, with a warning and a named refusal.
- A preview before the run in Watermark PDF, Page numbers and Combine images.
- Light and dark themes. Bangla text in Watermark image and Add text.
- One tool layout for all 27 tools: a framed side panel that stays in view with its key, chips and two-line choices, a collapsed Output group on image tools, and a Done panel that counts the requests made during the run.
- The Photo Stage on the 6 one-image tools, with live effects in Blur and pixelate.
- PDF pages as a thumbnail grid; on phones the list is full height with a sticky row.
- Layout fixes from the critique: a drop area, the Limits line, phone rows and log.

### Quality gates

- Format, lint, typecheck, unit tests, knip, license and em dash checks, and a JS size budget of 100 KB gzipped per page before the engine loads.
- Playwright tests in Chromium, Firefox and WebKit.
- Lighthouse CI: every page scores 90+ on the desktop profile.