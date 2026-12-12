# Jontro

**Jontro** (যন্ত্র) means "machine" or "instrument" in Bangla.

Free PDF and image tools that run inside your browser. Your file never leaves your device: no sign-up, no upload, no server.

> Status: **milestones M0 (foundation), M1 (tool shell), M2 (PDF set) and M3 (image set) done.** CI deploys `main` to https://jontro.azad-jishan2003.workers.dev, which shows an "under construction" home page for now. Merge PDF, Split PDF, Organize pages, PDF to text, PDF to image, Image to PDF, Unlock PDF, Protect PDF, Crop PDF, Watermark PDF, Page numbers, PDF inspector, Remove PDF metadata, Compress PDF, Convert image, Crop image, Resize image, Compress image, Remove photo metadata, Border and rounded corners, Combine images, Image filters, Blur and pixelate, Watermark image, Add text, Favicon and ICO, and Image to Base64 are live under `/tools/`. See [`docs/plans/PLAN.md`](docs/plans/PLAN.md).

## Why Jontro

Most free tool sites upload your file to their server. Jontro does all the work on your device, and it proves it:

- **The browser blocks background uploads.** A strict Content Security Policy lets the page load from and send to only its own site and one cookieless analytics endpoint. You can watch the network tab in DevTools while a tool runs.
- **It works offline.** After the first visit, turn Wi-Fi off and the tools still work.

## v1.0 tools (27)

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

## Repo layout (planned)

```
apps/site/          Astro site, React islands, shadcn/ui parts (when a tool needs one)
packages/codecs/    own C/C++ codecs built to WASM (mozjpeg, from v1.x)
packages/engine/    plain TypeScript processing, Workers, fixtures, tests
docs/plans/         PRD, technical design, build plan
docs/research/      demand research and spike results
docs/mockups/       visual system mockups (click-through prototype)
docs/DECISIONS.md   every decision, one line each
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

- [`docs/plans/PRD.md`](docs/plans/PRD.md): what and why
- [`docs/plans/TECH.md`](docs/plans/TECH.md): how it is built
- [`docs/plans/PLAN.md`](docs/plans/PLAN.md): v1.0 milestones in order
- [`docs/plans/ROADMAP.md`](docs/plans/ROADMAP.md): versions after v1.0
- [`docs/DECISIONS.md`](docs/DECISIONS.md): every decision, one line each
- [`docs/research/launch-tools.md`](docs/research/launch-tools.md): demand research and spike results

## License

MIT (see `LICENSE`). No GPL or AGPL code or dependencies. See D-008 in `docs/DECISIONS.md`.
