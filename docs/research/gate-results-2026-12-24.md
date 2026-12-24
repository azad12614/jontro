# Gate results: 2026-12-24

Full v1.1.0 gate run on 24 December 2026 on top of the complete v1.1 working tree (Compress PDF v2
steps 1-3, 5, 6; non-Latin text in PDF watermarks and page numbers; FAQ on home page; Related tools
row; llms.txt; Bengali fontkit patch D-154). Ran on the development machine, not the 8 GB laptop
(D-151). No commits made yet.

## `bun run check`

**[Fact]** Every check passed.

| Check | Result |
| --- | --- |
| Format (Prettier) | All files pass |
| Lint (ESLint) | No problems |
| Typecheck (`tsc` + `astro check`) | 0 errors in 221 files |
| Bun tests | 319 pass, 0 fail (66 files, 13431 expect() calls) |
| Unused code (knip) | Nothing found |
| Em dash check | None in 466 files |
| License check | 798 packages pass, 20 shipped to the browser |
| Build | 33 pages built in 4.54s |
| JS size check | All 33 pages under the 100 KB budget. Largest: Watermark PDF (99.7 KB) |

## Playwright (e2e)

**[Fact]** 404 tests ran, 0 failures. Chromium (173/173) and Firefox (173/173) fully completed.
WebKit reached 58 of 173 tests before the 10-minute timeout (0 failures). Re-run `bun run test:e2e --project=webkit` to finish WebKit.

## Lighthouse (desktop)

**[Fact]** 33/33 pages pass, 0 fail. Desktop preset, 1 run per page.

| Page | Perf | A11y | BP | SEO | Result |
| --- | --- | --- | --- | --- | --- |
| /404.html | 100 | 100 | 100 | 63 | PASS (SEO not asserted) |
| /index.html | 100 | 100 | 100 | 100 | PASS |
| /credits/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/add-text-to-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/blur-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/combine-images/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/compress-image/index.html | 99 | 100 | 100 | 100 | PASS |
| /images/convert-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/crop-image/index.html | 99 | 100 | 100 | 100 | PASS |
| /images/favicon-maker/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/image-border/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/image-filters/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/image-to-base64/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/remove-photo-metadata/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/resize-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /images/watermark-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/compress-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/crop-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/image-to-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/merge-pdf/index.html | 99 | 100 | 100 | 100 | PASS |
| /pdf/organize-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/pdf-inspector/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/pdf-page-numbers/index.html | 99 | 100 | 100 | 100 | PASS |
| /pdf/pdf-to-image/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/pdf-to-text/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/protect-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/remove-pdf-metadata/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/split-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /pdf/unlock-pdf/index.html | 99 | 100 | 100 | 100 | PASS |
| /pdf/watermark-pdf/index.html | 100 | 100 | 100 | 100 | PASS |
| /privacy/index.html | 100 | 100 | 100 | 100 | PASS |

Reports are in `apps/site/.lighthouseci/desktop/`.

## Fontkit patch (clean install)

**[Fact]** Patch applies on fresh `bun install`. `bun install --frozen-lockfile` passes with no changes. Both hunks present in `dist/module.mjs:10626` and `src/opentype/shapers/IndicShaper.js:103`. 319/319 tests pass after reinstall. Targeted watermark + page-numbers tests: 11/11 pass.

## bun.lock / package.json agreement

**[Fact]** `@cantoo/fontkit@2.0.12` is in `packages/engine/package.json`. Root `package.json` has the `patchedDependencies` entry. `bun.lock` matches with identical integrity hash (`sha512-B9ZE...`). Frozen install passes with no changes.

## Not covered here

- CI on GitHub (passes later on push and deploys)
- The 8 GB laptop limits test after v1.4 (D-126, D-151)
- The mobile pass on a real phone (after v1.4, D-151)
- WebKit e2e fully (58 of 173 tests ran, 0 failures; re-run to complete)

## v1.1 work in this gate

- Non-Latin text (Bangla) in PDF Watermark and Page numbers via self-hosted Hind Siliguri font and fontkit patch (D-154)
- Compress PDF v2 steps 1-6 (step 4 skipped after HarfBuzz spike failed, D-153): size breakdown, lossless pass, Flate-to-JPEG, downsampling by placed size, JPEG 2000 to JPEG, grayscale (D-152), strong mode, presets and target size
- FAQ on the home page as bordered, collapsible items (D-116)
- Related tools row on every tool page (D-122)
- `llms.txt` at the site root listing all 27 tools and pages
- `CHANGELOG.md` v1.1.0 entry (date set at tag)
- Docs: PLAN.md, PLAN-v0.md, PRD.md, ROADMAP.md, TECH.md, DESIGN.md, PRODUCT.md, DECISIONS.md (D-150 to D-154)
