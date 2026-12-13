# Jontro: Agents

Free PDF and image tools that run in the browser. **Nothing leaves the user's device.** Desktop first (D-018).

Stack: Bun, Astro (static) + React islands, Tailwind v4 + shadcn/ui (Radix), a framework-free TypeScript engine in Web Workers, Cloudflare Workers static assets. TypeScript is **pinned to 6.0.3**: do not upgrade to 7 (typescript-eslint and `astro check` do not support it yet).

Status: the current milestone and its "done when" line are in `docs/plans/PLAN.md`.

## Read when

- `docs/plans/PRD.md`: what a tool must do (the "done when" lines), scope, out of scope.
- `docs/plans/TECH.md`: how it is built, what each package and config file is for (section 1), the libraries per tool, the CSP setup, the spike recipes.
- `docs/plans/PLAN.md`: what to build next (the v1 releases). `docs/plans/PLAN-v0.md` is the history of the v1.0 build.
- `docs/plans/ROADMAP.md`: what belongs in which version. Do not build a v1.x tool during v1.0.
- `docs/DESIGN.md`: the visual system (tokens, components, rules). Mockups: `docs/mockups/`.
- `docs/DECISIONS.md`: why something is the way it is. Log every new decision there, one line. D-001 to D-141 are in `docs/DECISIONS-v0.md`.
- `docs/research/`: demand data and spike results.

## Layout

- `apps/site/`: Astro pages, React islands, shadcn parts (only when a tool needs one, D-056), styles and design tokens, Playwright tests (`e2e/`).
- `packages/codecs/` (from v1.x): own C/C++ codecs built to WASM with Emscripten in Docker (mozjpeg first). Built `.wasm` files are committed.
- `packages/engine/`: plain TypeScript processing. One folder per tool. Fixtures and tests live here.
- `scripts/`: the repo check scripts (em dash, licenses, JS size).
- `.github/workflows/`: CI.

## Commands

- `bun install`, `bun run dev`, `bun run build`
- `bun run format`: fix formatting (Prettier, code only)
- Deploy: only CI deploys, on a push to `main` after all checks pass (`bun run deploy` in `apps/site`). The Cloudflare token lives in GitHub secrets only
- `bun run check`: format check, lint, typecheck, tests, knip, the em dash and license checks, the build and the JS size check. Run it before every push (the `lefthook` pre-push hook runs it too).
- Single checks: `bun run lint`, `bun run typecheck`, `bun run knip`, `bun run check:em-dash`, `bun run check:licenses`, `bun run check:js-size` (after a build).
- `bun test` (engine, site and check script tests, `*.test.ts`), `bun run test:e2e` (Playwright, 3 browsers, `*.e2e.ts`)

## Rules

Each rule names its enforcer after the arrow. If a rule has no enforcer yet, add one in the same PR.

### TypeScript

- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax` → `tsconfig.json`
- **No `as` type assertions** (`as const` is allowed). Narrow with a real check instead → `@typescript-eslint/consistent-type-assertions` (`never`)
- **No non-null `!`** → `@typescript-eslint/no-non-null-assertion`
- **No `any`**, no unsafe values → `no-explicit-any`, `no-unsafe-*`
- No `@ts-ignore`. `@ts-expect-error` only with a reason → `@typescript-eslint/ban-ts-comment`
- Parse input once at the boundary (file type from magic bytes, Worker messages through a schema). Errors are typed values, never strings → review, tests
- **Fail safe.** An unknown file type, Worker message or option is rejected with a typed error (one named exception: the PDF.js handshake, D-062). Never guess, never fall through to a default that allows it → review, tests

### Architecture

- The engine imports no React, Astro or UI code → `packages/engine/package.json` has no such dependency
- **The engine never touches the network** (`fetch`, `globalThis.fetch`, `self.fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`), and engine source uses no `Bun` API. Two named exceptions, both static files from our own origin and never user data: PDF.js's files from `/pdfjs/`, in `src/pdf/pdfjs.ts` (D-068), and the `.wasm` file that `@jsquash/webp`'s own glue loads, behind `src/image/webp.ts` (D-096) → `no-restricted-globals` and `no-restricted-properties` for `packages/engine/src` in `eslint.config.js`
- The site contacts only the hosts in the CSP → Astro CSP meta (with `default-src 'self'`) + `_headers`, and a Playwright test that fetch, image, audio, iframe and font loads to another host are blocked (D-033)
- Never put `script-src`, `style-src` or `default-src` in `_headers`. They override Astro's hashes and break every island → review (`TECH.md` section 5)
- Heavy work runs in a Worker. Buffers are transferred, not copied → review
- Wrap every third-party library in an engine function. Tests mock our functions, never the library → review
- A tool merges only with an engine test on a real fixture file and a Playwright test → CI

### Dependencies

- Exact versions, `bun.lock` committed → review, frozen install in CI
- Every new package, tool or config file gets a line in the `TECH.md` section 1 tables, saying what it is for → review
- New packages and updates at least 7 days old → `bunfig.toml` `minimumReleaseAge`. Updates are manual, no update bot (D-044)
- **Read the installed API first.** Astro 7, TypeScript 6, Tailwind v4 and Bun 1.3 are newer than most training data. Before writing code against a library, read its installed types or docs in `node_modules`, not a remembered API → review
- **Licenses (SPDX IDs, D-038)** → license check in CI:
  - Shipped to the browser: `MIT`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `ISC`, `Zlib`, `0BSD`. Fonts: `OFL-1.1`.
  - Dev and build tools only: the list above, plus `CC0-1.0`, `CC-BY-4.0`, `BlueOak-1.0.0`, `Python-2.0`, `MPL-2.0` (D-039), `LGPL-3.0-or-later` (D-040), `PSF-2.0` and `FSL-1.1-Apache-2.0` (D-127).
  - Anything else needs a line in `docs/DECISIONS.md`. The one exception so far: `libheif-js` (`LGPL-3.0`), loaded as a separate unmodified WASM file, never bundled (D-023).
  - **Never GPL or AGPL**, in either list, and never copy their code (D-008).
- Models need a permissive license. Banned: RMBG-1.4/2.0, the AGPL ISNet copy → review

### Code health

- No unused files, exports or dependencies → `knip` in CI
- **No em dash (U+2014) in any file** → `scripts/check-em-dash.ts` in `bun run check`
- Tool pages: JS under 100 KB gzipped before the engine loads, Lighthouse 90+ → JS size check in CI from M0, Lighthouse CI from M4 (D-034)
- Format with Prettier (Astro and Tailwind plugins). Lint with ESLint 10 + typescript-eslint → CI, pre-push hook (`lefthook`)

### Processes

- Start a dev server or watcher as a tracked background task, never with `&` or `nohup`. Check first that one is not already running.

### Git

- Never commit or push unless the user asks in that message.
- Never add a `Co-Authored-By` or any other co-author line.
- Conventional commit titles. Short messages. One decision or one spike per commit.
- PRs under about 400 changed lines. Split bigger work into stacked PRs.
- PR description: title under 70 characters, then Closes, Summary (1 to 3 bullets), Known gaps, Test. Under 500 words. No file-by-file list.
- Before a push: format, lint, typecheck and tests must pass.

## Writing

- Docs use plain words and short sentences.
- Tag claims in plans and research: **[Fact]**, **[Claim]**, **[Estimate]**, **[Guess]**.
