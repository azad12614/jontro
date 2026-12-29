# Jontro: Domain Glossary

Shared vocabulary for the codebase, DESIGN.md, DECISIONS.md, and architecture reviews. Terms here are the names of concepts; modules, files, and decision records should use them, not invented synonyms.

## Core domain

- **tool**: one browser-only PDF or image job, e.g. "Merge PDF", "Compress image". Defined in `apps/site/src/lib/tools.ts` as a `Tool` entry: slug, name, category, description, relatedTools.
- **category**: a tool group: `pdf` or `image` in v1.x. `dev`, `math`, `office` are upcoming (not built yet). Each category owns one ink colour and one folder.
- **registry**: the single `TOOLS` list in `tools.ts`, the source of truth read by the menu, search, home page, category pages, sitemap, and redirects.
- **subpath export**: an entry in `packages/engine/package.json` `exports` (e.g. `./output/file-names`) so each tool page tree-shakes to only the engine modules it needs. The `.` barrel still exports all tools for tests.
- **band**: a full-width category section on the home page: heading, tool count in mono, "See all N tools" link, then the first 8 tools as numbered cells.
- **BAND_TOOLS**: the band cap of 8 (`min(tools, 8)`), set in `CategoryBand.astro`. Not a registry count; a band shows at most 8 tools even when a category has more.
- **Most used**: the home page's top-8 band: the top 4 of each live category, taken in turn (D-120). Hardcoded count 8 in `home.e2e.ts` is this band cap, not a registry count.
- **key**: the one amber primary-action button per screen state (The One Key Rule). Never used for selection, links, progress, or focus on light surfaces.
- **network log**: the signature collapsible strip on every tool page showing every request the page makes, proving the "never uploads" claim honestly.
- **island**: a React component hydrated on an Astro page (`apps/site/src/islands/`). Tool UI lives in islands; the shell is Astro.
- **worker**: a Web Worker that runs heavy engine processing (`packages/engine/src/*/worker.ts`). Buffers are transferred, not copied.
- **fixture**: a real input file under `packages/engine/` used by engine tests and Playwright tests. Fixtures and tests live in the engine package.

## Decisions

- **D-number**: a recorded decision in `docs/DECISIONS.md` (or `DECISIONS-v0.md` for v1.0 history). One line per decision; never rewrite a committed record, add a new line instead.
- **D-027**: v1.0 scope: 27 tools (14 PDF, 13 image). Historical; v1.2 is 33 (20 PDF, 13 image).
- **D-034**: JS size budget: each page under 100 KB gzipped before the engine loads.
- **D-068**: PDF.js handshake exception to the engine "no network" rule; PDF.js files come from `/pdfjs/` on our own origin.
- **D-120**: tool ordering: demand then privacy value from `docs/research/launch-tools.md`; menu shows first 7 of each category.
- **D-121**: each category page and its tools live under its own folder (`/pdf/`, `/images/`).
- **D-124**: the home page has no search field of its own; header search is the one search.
- **D-159**: JS size budget fixed by tree-shaking engine subpath exports instead of the barrel.

## Version numbers

- **v1.0**: 27 tools (14 PDF, 13 image). Released and tagged.
- **v1.1.0**: fixes and page features (FAQ, Related tools, llms.txt, Non-Latin stamps, Compress PDF v2). No new tools. Released and tagged.
- **v1.2.0**: six new PDF tools (Sign, Fill forms, Edit, Redact, N-up, Booklet): 33 total (20 PDF, 13 image). Tagged and pushed to origin; `CHANGELOG.md` dated 2026-12-28.
- **v1.x**: future compress upgrade, HEIC, AVIF, own mozjpeg, etc.
- **v2 / v3 / v4**: upcoming categories: Developer, Math and utilities, Office conversion.

## License

- MIT for everything shipped to the browser. Dev/build tools may use the broader list in AGENTS.md section "Dependencies". Never GPL or AGPL.
