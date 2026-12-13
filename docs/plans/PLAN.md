# Jontro: Build Plan (v1)

13 December 2026. What comes after the v1.0 build. The build itself is in `PLAN-v0.md`. The item lists and why each waits are in `ROADMAP.md`. How: `TECH.md`.

**Current: finish the v1.0 launch.**

## Rules for every release

- One step is one commit, under about 400 changed lines.
- A new tool has an engine test on a real fixture file and a Playwright test.
- Each tool page stays under 100 KB of JavaScript before the engine loads (D-034). Watermark PDF has about 1.2 KB left (13 December 2026).
- A release ends with the full gate (check, Playwright, Lighthouse), a `CHANGELOG.md` entry and a tag (D-025).

## v1.0: finish the launch

v1.0.0 is released on the `workers.dev` address (D-140). Two steps of milestone M4 are open.

1. **Limits (M4 step 7).** Test every tool on a mid-range laptop with 8 GB RAM. Replace the estimated limits with measured ones (D-118, D-123, D-126).
2. **Domain (M4 step 9).** Buy the domain, connect it, and release the move as a patch version. The steps are in `PLAN-v0.md`, M4 step 9.

**Done when:** the site is live on its domain, and `apps/site/src/lib/limits.ts` holds measured values.

## v1.1: fixes before v2, and page features

The first four ship before any v2 work starts (D-035). The order inside the release is not set.

| Step | Done when (draft, confirm before the step starts) |
|---|---|
| Compress PDF v2 (`TECH.md`, "Compress PDF v2") | Each step passes the gate in `TECH.md`: it cuts at least one kind of PDF, never makes a file bigger, and keeps the page count and text. |
| Non-Latin text in watermarks, page numbers and stamps | Bangla text is written correctly on a fixture, and the font is served from our own site. |
| Mobile pass on the v1.0 tools | Every tool runs on a mid-range phone, and the phone Lighthouse score passes a gate (D-119). |
| Service worker update path | A page that runs an old version shows "update ready", and a reload gives the new one. |
| FAQ on each tool page (D-116) | Every tool page shows the shared questions and its own. |
| "Related tools" row (D-122) | Every tool page shows the row from `DESIGN.md`. |

## v1.2: new PDF tools

Sign, Fill forms, Edit, Redact, N-up and booklet.

## v1.3: new image tools

Remove background (with the 10-photo gate), ID and passport photo, more filters, other small image tools.

## v1.4: formats and engines

OCR, HEIC input, AVIF input and output, own mozjpeg.

For v1.2 to v1.4, set the steps and the "done when" lines when the release starts. Then v2 (`ROADMAP.md`).
