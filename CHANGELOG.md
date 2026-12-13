# Changelog

Every release gets a git tag and an entry here (D-025). Versions follow SemVer: a major version adds
a tool group or a platform, a minor version adds tools to a group, and a patch fixes.

## [1.0.0] - 2026-12-13

The first public release: 27 PDF and image tools that run in the browser. Files never leave the
device. Released on the `workers.dev` address (D-140). The domain comes later, and the file and
batch limits are still estimates (D-126).

### PDF tools (14)

Merge PDF, Split PDF, Compress PDF, PDF to image, Image to PDF, Protect PDF, Unlock PDF, Organize
pages, Watermark PDF, Page numbers, Remove PDF metadata, Crop PDF, PDF to text, PDF inspector.

### Image tools (13)

Compress image, Resize image, Convert image, Crop image, Blur and pixelate, Remove photo metadata,
Watermark image, Filters, Add text, Border and corners, Favicon maker, Image to Base64, Combine
images.

### Privacy

- All processing runs in Web Workers on the device. Nothing is uploaded.
- A strict Content Security Policy lets each page talk only to its own site (D-033). There is no
  analytics (D-144).
- Each tool page shows a network log of every request it makes.
- The tools keep working offline after one visit (D-054).
- The privacy page explains the CSP and how to check it in DevTools. The credits page lists every
  shipped package and its license (D-125).

### Site

- A home page, a page per category at `/pdf/` and `/images/`, and the header menu and search.
- Old `/tools/<slug>/` links redirect to the new paths (D-121).
- Schema.org data, a sitemap, `robots.txt`, canonical links and Open Graph images (D-115, D-117).
- File and batch limits per input kind, with a warning and a named refusal (D-126).
- A preview before the run in Watermark PDF, Page numbers and Combine images (D-135, D-137).
- Light and dark themes. Bangla text in Watermark image and Add text.
- One tool layout for all 27 tools: a framed side panel that stays in view with its key, chips and
  two-line choices, a collapsed Output group on image tools, and a Done panel that counts the
  requests made during the run (D-129).
- The Photo Stage on the 6 one-image tools, with live effects in Blur and pixelate (D-128).
- PDF pages as a thumbnail grid; on phones the list is full height with a sticky row (D-133).
- Layout fixes from the critique: a drop area, the Limits line, phone rows and log (D-131, D-132).

### Quality gates

- Format, lint, typecheck, unit tests, knip, license and em dash checks, and a JS size budget of
  100 KB gzipped per page before the engine loads.
- Playwright tests in Chromium, Firefox and WebKit.
- Lighthouse CI: every page scores 90+ on the desktop profile (D-119).
