# Jontro

**Jontro** (যন্ত্র) means "machine" or "instrument" in Bangla.

Free PDF and image tools that run inside your browser. Your file never leaves your device: no sign-up, no upload, no server.

> Status: **v1.0.0 is released. v1.1 is in progress and not tagged yet: FAQ, Related tools and `llms.txt` are live; Non-Latin PDF stamps and Compress PDF v2 steps 3 to 6 remain.** M4 (launch) stays open for the domain. The file limits are estimates until the 8 GB laptop test after v1.4 (D-126, D-151). A push to `main` deploys to https://jontro.azad-jishan2003.workers.dev after the checks pass: the home page, a page per category, the privacy and credits pages, and all 27 tools under `/pdf/` and `/images/`. See [`docs/plans/PLAN.md`](docs/plans/PLAN.md).

## Why Jontro

Most free tool sites upload your file to their server. Jontro does all the work on your device, and it proves it:

- **The browser blocks background uploads.** A strict Content Security Policy lets the page load from and send to only its own site. There is no analytics. You can watch the network tab in DevTools while a tool runs.
- **It works offline.** After the first visit, turn Wi-Fi off and the tools still work.

## Tools (27)

| PDF (14) | Image (13) |
|---|---|
| Merge, Split, Organize pages, Image to PDF, PDF to image, Watermark, Page numbers and stamps, Protect, Unlock, Compress, PDF to text, Remove metadata, Crop / resize / margins, Inspector | Compress (with target size), Resize, Convert, Crop / rotate / flip, Remove metadata, Watermark, Blur and pixelate, Filters, Add text, Border and rounded corners, Favicon and ICO, Image to Base64, Combine and stitch |

Next versions: [`docs/plans/ROADMAP.md`](docs/plans/ROADMAP.md) (v1.x more PDF and image, v2 developer tools, v3 math, v4 Office conversion).

## Stack

| Part | Choice |
|---|---|
| Runtime | [Bun](https://bun.sh) |
| Site | [Astro](https://astro.build) (static) + React islands |
| UI | Tailwind v4 + shadcn/ui (Radix) |
| Processing | Framework-free TypeScript engine in Web Workers (own mozjpeg WASM build in v1.x) |
| Hosting | Cloudflare (Workers static assets) |
| Tests | Bun test, Playwright (Chromium, Firefox, WebKit), Lighthouse CI |

## Repo layout

```
apps/site/          Astro site, React islands, shadcn/ui parts (when a tool needs one)
packages/codecs/    own C/C++ codecs built to WASM (mozjpeg, from v1.x)
packages/engine/    plain TypeScript processing, Workers, fixtures, tests
docs/plans/         PRD, technical design, build plan
docs/research/      demand research and spike results
docs/mockups/       visual system mockups (click-through prototype)
docs/DECISIONS.md   decisions since v1.0 (DECISIONS-v0.md: the build)
docs/DESIGN.md      visual design system
docs/PRODUCT.md     product context for design work
```

## Getting started

Run it locally:

```bash
bun install
cp .env.example .env    # fill in values; see comments in the file
bun run dev
```

## Docs

- [`AGENTS.md`](AGENTS.md): rules for AI agents and contributors
- [`docs/plans/PRD.md`](docs/plans/PRD.md): what and why
- [`docs/plans/TECH.md`](docs/plans/TECH.md): how it is built
- [`docs/plans/PLAN.md`](docs/plans/PLAN.md): what comes next, release by release. The v1.0 build is in [`PLAN-v0.md`](docs/plans/PLAN-v0.md)
- [`docs/plans/ROADMAP.md`](docs/plans/ROADMAP.md): versions after v1.0
- [`docs/DESIGN.md`](docs/DESIGN.md): visual system and components
- [`docs/PRODUCT.md`](docs/PRODUCT.md): product context
- [`docs/DECISIONS.md`](docs/DECISIONS.md): decisions since v1.0, one line each. The build's decisions are in [`DECISIONS-v0.md`](docs/DECISIONS-v0.md)
- [`CHANGELOG.md`](CHANGELOG.md): release notes
- [`docs/research/launch-tools.md`](docs/research/launch-tools.md): demand research and spike results

## License

MIT (see `LICENSE`). No GPL or AGPL code or dependencies.
