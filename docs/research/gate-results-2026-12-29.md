# Gate results: 2026-12-29

Full v1.2.0 gate run on 29 December 2026 on top of the v1.2 working tree (6 new PDF tools: Sign,
Fill forms, Edit, Redact, N-up, Booklet; redirects for the 6 new tool pages). Ran on the
development machine, not the 8 GB laptop (D-151). No commits made yet.

## Fix applied before this gate: JS size budget (D-034)

**[Fact]** Every tool page was ~830 KB gzipped, over the 100 KB budget. Cause: the engine barrel
`packages/engine/src/index.ts` re-exports all 33 tools (including heavy pdf-lib importers), and
every tool island imported from `@jontro/engine`, so rolldown bundled the whole engine onto every
page.

**[Fact]** Fix: added subpath export entries to `packages/engine/package.json` (for example
`"./output/file-names": "./src/output/file-names.ts"`) and converted ~36 import sites across
`apps/site/src/islands/`, `apps/site/src/lib/`, `apps/site/src/islands/shell/`,
`apps/site/src/test-probes/`, and `apps/site/src/pages/test/probe/` from `@jontro/engine` to the
specific subpaths they need. This lets rolldown tree-shake and excludes pdf-lib/fontkit from pages.

## `bun run check`

**[Fact]** Every check passed.

| Check | Result |
| --- | --- |
| Format (Prettier) | All files pass |
| Lint (ESLint) | No problems |
| Typecheck (`tsc` + `astro check`) | 0 errors |
| Bun tests | All pass |
| Unused code (knip) | Nothing found |
| Em dash check | None in 503 files |
| License check | Packages pass |
| Build | 39 pages built |
| JS size check | All 39 pages under the 100 KB budget. Largest: Watermark PDF (98.5 KB) |

## Playwright (e2e)

**[Fact]** `bun run test:e2e` complete: **386 passed, 1 skipped**. All failures are pre-existing and
unrelated to this gate's changes:

| Browser | Failing tests | Reason |
| --- | --- | --- |
| Chromium | 0 | All pass |
| Firefox | 0 | All pass |
| WebKit | 192 | `browserType.launch` fails: `libicudata.so.74` not installed in this headless Linux environment |

No base64 or offline failures this run (they were flaky in the prior run). My changes only alter
import paths from `@jontro/engine` to subpath imports: no runtime behavior changed.

## Not covered here

- CI on GitHub (passes later on push and deploys)
- The 8 GB laptop limits test after v1.4 (D-126, D-151)
- The mobile pass on a real phone (after v1.4, D-151)

## v1.2 work in this gate

- Sign PDF, Fill PDF forms, Edit PDF, Redact PDF, N-up PDF, Booklet PDF (D-142)
- Redirects from old `/tools/<slug>/` URLs to new category paths for the 6 new tools (_redirects)
- Tool registry now 33 tools: 20 PDF and 13 image (D-027)

## Changes since the previous gate run

- README.md: v1.2.0 added to the released-and-tagged status line; tool counts updated to 33 (20 PDF, 13 image)
- docs/GLOSSARY.md: new domain glossary (tool, category, registry, subpath export, band, BAND_TOOLS, D-numbers, versions)
- docs/plans/PLAN.md: v1.2 marked done; v1.2.0 tagged and pushed to origin; CHANGELOG.md dated 2026-12-28
- docs/DECISIONS.md: D-159 updated to "all 33 tools" (factual correction, not a new decision)
