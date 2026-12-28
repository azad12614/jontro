# Product

<!-- impeccable:product-schema 1 -->

All facts below come from decisions the user confirmed in `DECISIONS-v0.md` (D-001 to D-028). Nothing here is a visual decision.

## Platform

web

## Stack

Astro (static) + React islands, Tailwind v4 + shadcn/ui on Radix, Bun, Cloudflare Workers static assets (D-005, D-006, D-012, D-017).

## Users

Global, English-speaking desktop users (D-003, D-018) who have a sensitive file, such as an ID scan, a contract, a bank statement or a personal photo, and need one quick job done on it (merge, compress, convert, remove metadata) without trusting an unknown server. They arrive from a search for the task ("merge pdf", "compress image to 20kb"), do the job once, and leave.

## Product Purpose

Free PDF and image tools that run entirely in the browser. v1.0 has 27 tools (14 PDF, 13 image, D-027); v1.1.0 added fixes and page features on top, no new tools; v1.2.0 adds six new PDF tools (Sign, Fill forms, Edit, Redact, N-up, Booklet) for 33 total (20 PDF, 13 image, D-027). The goal for the first 6 months is a portfolio project, with no ads at launch (D-002). No success metrics are set (D-015).

## Positioning

**The file never leaves the device, and the site proves it.** A strict Content Security Policy makes the browser block background requests to any other site, anyone can watch the network tab in DevTools, and the tools work with Wi-Fi off (D-011). Competitors that upload (iLovePDF, TinyWow) cannot claim this. Competitors that run locally (Jellykit, PicConv) do not prove it, and PicConv loads ads and trackers.

## Operating Context

- One task per visit, started from a search result, usually on a laptop or desktop.
- Files: PDFs from banks, employers and governments, scans, phone photos (JPEG, PNG, WebP).
- The work runs in a Web Worker with a progress bar and cancel. The output downloads at once, as a ZIP when there are many files.
- Works offline after the first visit.

## Capabilities and Constraints

- v1.0 tools and their "done when" lines: `plans/PRD.md` section 6. Later versions: `plans/ROADMAP.md`.
- Desktop first. Pages must render on a phone, but tools are not tuned there (D-018).
- Tool page JS under 100 KB gzipped before the engine loads, Lighthouse 90+ (D-013).
- Accessible: keyboard and screen reader support on every control.
- Open: domain (chosen at the last M4 step, D-113), the final logo. Max file sizes and batch limits: 8 GB laptop test after v1.4 (D-118, D-123, D-151). Visual style: settled (D-029).

## Brand Commitments

- Name: **Jontro** (যন্ত্র, Bangla for "machine" or "instrument"). D-001.
- Honest limits: a tool says what it cannot do.
- Visual system: `docs/DESIGN.md` (D-029): colours, type, and the crosshair mark with the JONTRO wordmark (D-087). The final logo is confirmed.

## Evidence on Hand

- Spike results (compression ratios, encryption checks, browser tests): `research/launch-tools.md`.
- No users, testimonials, usage numbers or press exist. Do not invent any.

## Product Principles

1. Nothing leaves the device, and the visitor can verify it.
2. One task, done fast: the tool is the page.
3. Ship only what works, and say clearly what a tool cannot do.
4. Light and fast on an ordinary laptop.
5. Calm about privacy: proof, not fear.

## Accessibility & Inclusion

Keyboard operable, screen reader labels on every control, visible focus, sufficient contrast. WCAG 2.2 AA as the target [Guess, not yet confirmed by the user].
