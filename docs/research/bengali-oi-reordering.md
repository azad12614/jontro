# Bengali ো (U+09CB) shaping and PDF text extraction

Research note for the Jontro repo. Date: 2026-12-24. Scope: investigation, then the recommended patch was applied with `bun patch` and recorded in D-154. The patch file is the source of truth; temporary scripts live in `/tmp/kilo`.

## Summary and verdict

**[Fact]** The failing test `packages/engine/test/page-numbers.test.ts:63` fails because the
stamp text is stored and extracted as `েগাপন` (U+09C7 U+0997 U+09BE U+09AA U+09A8) instead of
`গোপন`.

**[Fact]** The responsible component is fontkit's Indic shaper, specifically its unconditional
decomposition of the two-part matra ো (U+09CB) into ে + া (U+09C7 U+09BE), followed by the
correct Bengali reordering that moves ে before the base consonant. After that reorder the two
parts are no longer adjacent, so the font's GSUB rule that recombines ে + া into the single
composed glyph 354 (`bnmO`) never fires. The PDF then stores three glyphs instead of one, and
PDF.js extracts the decomposed, reordered order.

**[Fact]** The font is not at fault. It maps U+09CB to the composed glyph 354 (`bnmO`) through
its cmap and has a GSUB that recombines U+09C7 U+09BE back to 354. The input string `গোপন` is
correct logical text. PDF.js faithfully extracts whatever glyphs the PDF contains.

**[Fact]** The decomposition and the pre-base reorder are the standard OpenType behavior for
Bengali two-part matras, not a mistake in the Bengali logic. The defect is that fontkit applies
the decomposition even though the font has a composed glyph, and it does not recombine before
writing the PDF.

**[Fact]** The fix is verified: skipping the U+09CB and U+09CC decomposition in fontkit 2.0.12
makes the failing test pass (3 pass, 0 fail) and keeps Indic conjunct shaping intact
(`নমস্কার` still produces the `481:bnS_KA` ligature). This is the recommended path.

**[Fact]** Upgrading to fontkit 3.1.1 does not fix the bug (verified, same output) and 3.1.1
still does not export the `DefaultShaper` class. 3.1.1 is the latest fontkit version (npm),
so there is no fixed release to upgrade to.

## Reproduction and observed results

Environment: Bun 1.3.14, @cantoo/fontkit 2.0.12, @cantoo/pdf-lib 2.11.1, pdfjs-dist 6.5.438.
Font: `packages/engine/assets/hind-siliguri-600.ttf`.

### Direct fontkit shaping (2.0.12)

Script `/tmp/kilo/repro.ts`, run with `bun /tmp/kilo/repro.ts`:

```
"গো"  [U+0997 U+09CB]      Indic default -> 817:bnmE.init | 313:bnGA | 345:bnmAA
"গো"  DefaultShaper latn  -> 313:bnGA | 354:bnmO
"গো"  glyphsForString     -> 313:bnGA | 354:bnmO
"কে"  Indic default       -> 817:bnmE.init | 311:bnKA
"কে"  DefaultShaper latn  -> 311:bnKA | 352:bnmE
"গোপন" Indic default      -> 817:bnmE.init | 313:bnGA | 345:bnmAA | 331:bnPA | 330:bnNA
```

So the default (auto-detected Bengali) path uses the Indic shaper and returns the decomposed
`ে গ া` order. The DefaultShaper (explicit script `latn` or `zyyy`) returns the composed
`গ ো` order using glyph 354.

### The failing test end to end

```
bun test packages/engine/test/page-numbers.test.ts
```

Pristine result: 2 pass, 1 fail. The failing assertion receives:

```
Expected to contain: "গোপন"
Received: "Hello\nেগাপন · Page 1 of 1"
```

This is PDF.js reading back the stamped PDF, so the PDF content stream holds the decomposed
reordered glyphs.

### Why the two parts separate (recombine check)

Script `/tmp/kilo/recombine.ts`:

```
DefaultShaper latn "গো" (U+0997 U+09C7 U+09BE) -> 313:bnGA | 354:bnmO
Indic default    "গো" (U+0997 U+09C7 U+09BE) -> 817:bnmE.init | 313:bnGA | 345:bnmAA
Indic default    "গো" (U+0997 U+09CB)          -> 817:bnmE.init | 313:bnGA | 345:bnmAA
```

The DefaultShaper, given the decomposed characters `গো`, recombines U+09C7 U+09BE into the
composed glyph 354. That proves the font has a GSUB rule for U+09C7 U+09BE to 354. The Indic
shaper, given the same characters, does not recombine and returns `817|313|345`. The difference
is the reorder: the Indic shaper moves ে (U+09C7) before গ (U+0997), so ে and া are no longer
adjacent and the recombining GSUB cannot match.

### Trie positions (why ে moves first)

A patched copy of the fontkit dist logged the Indic trie values:

| Codepoint | Character | trie value | category | position | POSITIONS |
|---|---|---|---|---|---|
| U+09C7 | ে (E) | 0x702 | 7 | 1<<2 = 4 | Pre_M (pre-base matra) |
| U+0997 | গ (Ga) | 0x104 | 1 | 1<<4 = 16 | Base_C |
| U+09BE | া (Aa) | 0x70C | 7 | 1<<12 = 4096 | After_Post (post-base matra) |

Sources: `indic-data.js` lines 30 (Pre_M = 1<<2), 33 (Base_C = 1<<4), 44 (After_Post = 1<<12).
The Indic shaper sorts glyphs by this position (`initialReordering`, `src/opentype/shapers/IndicShaper.js:271`),
so ে (4) sorts before গ (16) and া (4096) stays last. This is the correct two-part matra
treatment (left part pre-base, right part post-base), per the OpenType Bengali shaping model
(see Sources).

### Fontkit 3.1.1

Script `/tmp/kilo/repro311b.ts` against `/tmp/kilo/fontkit-orig/node_modules/fontkit` (3.1.1):

```
"গো"      -> 817:bnmE.init | 313:bnGA | 345:bnmAA
"গোপন"    -> 817:bnmE.init | 313:bnGA | 345:bnmAA | 331:bnPA | 330:bnNA
"কে"      -> 817:bnmE.init | 311:bnKA
explicit script "latn" on "গো" -> 313:bnGA | 354:bnmO
exports: create, defaultLanguage, logErrors, open, openSync, registerFormat, registerShaper, setDefaultLanguage
has registerShaper: function, has DefaultShaper: undefined
```

3.1.1 has the same bug and also exports `registerShaper` but not `DefaultShaper`. Passing an
explicit script (`latn`/`zyyy`) selects the DefaultShaper and gives correct glyphs.

### The fix, verified on 2.0.12

**[Applied]** The patch is committed with `bun patch` to `patches/@cantoo%2Ffontkit@2.0.12.patch`, recorded in the root `package.json` and `bun.lock`, and logged as D-154. The page-numbers test passes (3/3) and the engine suite passes. The remaining checks below still apply.

I patched the @cantoo/fontkit copy that Bun actually loaded to skip the U+09CB (and U+09CC)
decomposition in `IndicShaper.assignFeatures`, then ran the real test. Result: 3 pass, 0 fail.
Layout with that patch:

```
"গো"      -> 313:bnGA | 354:bnmO
"গোপন"    -> 313:bnGA | 354:bnmO | 331:bnPA | 330:bnNA
"নমস্কার" -> 330:bnNA | 335:bnMA | 481:bnS_KA | 345:bnmAA | 337:bnRA   (conjunct kept)
"খসড়া"   -> 312:bnKHA | 341:bnSA | 359:bnDDxA | 345:bnmAA
"সৌ"      -> 341:bnSA | 355:bnmAU
"কৌ"      -> 311:bnKA | 355:bnmAU
"ৌ"       -> 427:uni25CC | 355:bnmAU   (standalone matra, dotted circle as expected)
```

The patch skips only the two-part Bengali matras U+09CB (ো) and U+09CC (ৌ). Conjuncts such as
`স্ক` in `নমস্কার` are unaffected. The cache was restored afterward and the pristine test fails
again, confirming the restore.

Practical note: patching the project store copy
(`node_modules/.bun/@cantoo+fontkit@2.0.12/...`) did not change the test result. Patching the
global Bun install-cache copy
(`/home/azad/.bun/install/cache/@cantoo/fontkit@2.0.12@@@1/dist/`) did. So verify any patch
against the exact copy Bun resolves and re-run the test. `bun patch` is the supported mechanism
for this.

## Root cause

**[Fact]** File: `@cantoo/fontkit@2.0.12`, `src/opentype/shapers/IndicShaper.js` (built into
`dist/module.mjs`, `dist/main.cjs`, `dist/browser-module.mjs`, `dist/browser.cjs`).

- `IndicShaper.assignFeatures` (src line 94) decomposes glyphs. It looks up
  `INDIC_DECOMPOSITIONS[codepoint] || decompositions[String(codepoint)]` and replaces one glyph
  with the decomposition. The `decompositions` map comes from `use.json`, whose line 1 contains
  `"2507":[2503,2494]`. In decimal, 2507 = U+09CB (ো), 2503 = U+09C7 (ে), 2494 = U+09BE (া).
  So ো is decomposed to ে + া. The sibling entry `"2508":[2503,2519]` decomposes ৌ (U+09CC) to
  ে + ৗ (U+09D7).
- `setupSyllables` (src line 174) tags each glyph with a category and a position from the Indic
  trie (`indic.trie`), via `indicCategory` and `indicPosition`.
- `initialReordering` (src line 271) reorders glyphs by that position. ে (Pre_M, 4) moves before
  গ (Base_C, 16); া (After_Post, 4096) stays after.

**[Fact]** This decomposition and reorder match the OpenType Bengali model: the OpenType shaping
documents state that Bengali has two two-part dependent vowels, O (U+09CB) and Au (U+09CC), and
that they are decomposed into a left part and a right part, then the left part is tagged
pre-base and moved to the front. The Unicode data also defines U+09CB as canonically equivalent
to U+09C7 U+09BE.

**[Fact]** The defect is the interaction, not the decomposition itself. After the reorder the
sequence is ে গ া, so ে and া are separated by গ. The font's GSUB that recombines ে + া into
the composed glyph 354 only matches adjacent ে + া (the DefaultShaper proves the rule exists).
Because they are no longer adjacent, the recombine does not fire and the PDF stores three
glyphs. The result extracts as `েগা`.

**[Fact]** The same path affects U+09CC (ৌ) to U+09C7 U+09D7.

**[Fact]** fontkit 3.1.1 has the same code and data (`dist/node/shapers/IndicShaper.js`,
`assignFeatures` around line 15059, `indicPosition` around 15076, `setupSyllables` around
15087; the decomposition is in `dist/node/chunks/use-DmLWetWO.js` line 45, `"2507":[2503,2494]`).
The bug is present there too.

## What is responsible

| Component | Responsible? | Evidence |
|---|---|---|
| The font | No | The font maps U+09CB to composed glyph 354 via cmap (`glyphsForString("গো")` gives `313:bnGA | 354:bnmO`) and has a GSUB recombining ে + া to 354 (DefaultShaper on `গো` gives `313 | 354`). |
| The input string | No | `গোপন` is correct logical Bengali text. The bug appears in the shaped glyphs and the extracted text, not the input. |
| fontkit (Indic shaper) | Yes | It decomposes U+09CB to ে + া and reorders, separating the pair, so the font's recombine does not run. Verified by patching the decomposition: the test passes. |
| PDF.js | No | It faithfully extracts the glyphs present in the PDF (`েগাপন`). It is not changing the text; the PDF holds the decomposed order. |

## Can a supported API force the DefaultShaper?

**[Fact]** @cantoo/fontkit 2.0.12 exports only `create`, `default`, `defaultLanguage`,
`logErrors`, `open`, `openSync`, `registerFormat`, `setDefaultLanguage`. It does not export
`registerShaper` or `DefaultShaper`. There is no supported public API to force the DefaultShaper
or register a custom shaper in 2.0.12.

**[Fact]** fontkit 3.1.1 exports `registerShaper` (a function) but not `DefaultShaper`. So even
in 3.1.1 you cannot easily register a default-shaper replacement through the public API, and the
bug persists with the default path (verified). Upgrading to 3.1.1 is therefore not a fix.

**[Fact]** pdf-lib calls the shaper without a script. In `@cantoo/pdf-lib` dist (`pdf-lib.esm.js`)
the draw path calls `font.layout(text, this.fontFeatures)` with no script argument, so fontkit
auto-selects the Indic shaper for Bengali. pdf-lib depends on `@cantoo/fontkit ^2.0.12`. There is
no pdf-lib option to pass a script or pre-shaped glyphs through the public `drawText` API.

## Options compared

| Option | Fixes the test? | Risks and notes |
|---|---|---|
| A. Patch the Indic shaper to skip decomposition of two-part matras the font has composed (U+09CB, U+09CC) | Yes, verified (3 pass). Keeps the Indic shaper, so conjuncts survive (`নমস্কার` keeps `481:bnS_KA`). | Must patch the copy Bun loads; use `bun patch`. Scope the skip to matras with a composed glyph so other fonts/scripts are not broken. Minor ongoing maintenance of a patched dependency. |
| B. Upgrade to fontkit 3.1.1 | No (bug persists, verified). | 3.1.1 is latest and still buggy. No `DefaultShaper` export. Not a fix. |
| C. Force the DefaultShaper via script `latn`/`zyyy` | Yes for ো, but risks conjuncts. | 2.0.12 has no API. pdf-lib passes no script, so this needs a pdf-lib patch or a shaper registration (unavailable in 2.0.12). The DefaultShaper does not apply Indic conjunct features: on `নমস্কার` it returns separate `S virama K` glyphs instead of the `481:bnS_KA` ligature. That risks broken or worse-looking conjuncts. |
| D. Pre-shape with the DefaultShaper and draw glyphs | Yes in principle. | pdf-lib exposes only `drawText`, no public glyph-draw call. You would patch pdf-lib or write raw PDF content with glyph IDs and a ToUnicode map. Complex and risky. |
| E. HarfBuzz WASM shaping | Uncertain. | The earlier subset spike failed with `Out of bounds call_indirect` (D-153). Shaping itself may work, but pdf-lib has no glyph-draw API, so you still need pdf-lib patching or raw PDF output. Integration is heavy. |
| F. Patch pdf-lib to pass script `zyyy` (DefaultShaper) | Yes for ো. | Same conjunct risk as C, plus patching a second dependency. |
| G. Fix upstream fontkit | Long term. | 3.1.1 is latest and unfixed. Would need an upstream pull request. No confirmed upstream fix or issue found in this research. |

**Conjunct and ligature risk summary.** Option A is the only option that was verified to fix the
test while preserving conjuncts. Options C and F risk losing Indic conjunct ligatures because
the DefaultShaper does not run the Indic feature set. Option D and E risk correct glyphs but
risky PDF output because of the missing glyph-draw API in pdf-lib.

## Recommendation

1. Apply option A: patch `@cantoo/fontkit@2.0.12` `IndicShaper.assignFeatures` so it does not
   decompose U+09CB (ো) and U+09CC (ৌ). More robustly, skip the decomposition when the font has
   a single composed glyph for the codepoint and that glyph is not a split matra. Keep the Indic
   shaper so conjuncts and ligatures still shape.
2. Apply the patch with `bun patch` so it is recorded and survives installs, then re-run
   `bun test packages/engine/test/page-numbers.test.ts` and confirm the patched copy is the one
   Bun loads (the project store versus the global cache distinction above).
3. Keep using the Indic shaper for the rest of Bengali. Do not switch to the DefaultShaper
   globally, because it drops conjunct ligatures.

Expected effect: `গোপন` stamps as the composed glyphs `313 | 354 | 331 | 330` and PDF.js extracts
`গোপন`. `নমস্কার` keeps its `481:bnS_KA` conjunct. `সৌ`/`কৌ` use the composed `355:bnmAU`.

## What still needs verification

- Run the full engine and site test suites plus the Playwright suite, because the watermark tool
  uses the same shaper and any Bengali watermark path changes with the patch.
- Test a Bengali watermark stamp, not only page numbers, to confirm the same fix applies.
- Decide the scope for other two-part matras and other scripts (for example Tamil ொ ோ ௌ and
  Sinhala ේ ො ෝ ෞ). The verified patch covers only Bengali U+09CB and U+09CC.
- Render the stamped page to an image and compare the composed ো (glyph 354) against the
  decomposed result, to confirm visual fidelity, not only text extraction.
- Confirm that a general "skip decomposition when the font has a composed glyph" rule behaves the
  same across fonts, since the verified patch is specific to this font and these two matras.

## Remaining uncertainty

- I did not do a pixel-level visual comparison of the decomposed and composed outputs. The
  composed path uses the font's designed glyph 354 (the same glyph the DefaultShaper uses), so it
  is expected to be visually correct, but a render check is still warranted.
- I did not fully explain why Bun loaded the global install-cache copy rather than the project
  store when the project store was patched. The safe rule is to patch the copy Bun executes and
  re-run the test.
- The verified fix is specific to this font and to U+09CB/U+09CC. A production fix should use a
  general composed-glyph condition and be tested across fonts and scripts.
- I found no tracked upstream fontkit issue or merged fix for this. 3.1.1 (latest) still shows
  the bug. The web search returned shaping specifications and similar implementations, not a
  fontkit issue tracker entry.

## Sources

- `@cantoo/fontkit@2.0.12` (the dependency the engine uses). Package root:
  `node_modules/.bun/@cantoo+fontkit@2.0.12/node_modules/@cantoo/fontkit/` and the loaded copy
  `/home/azad/.bun/install/cache/@cantoo/fontkit@2.0.12@@@1/`.
  - `src/opentype/shapers/IndicShaper.js`: `assignFeatures` line 94, `setupSyllables` line 174,
    `initialReordering` line 271.
  - `src/opentype/shapers/use.json` line 1: `"2507":[2503,2494]` and `"2508":[2503,2519]`.
  - `src/opentype/shapers/indic-data.js` lines 30, 33, 44 (Pre_M, Base_C, After_Post).
  - Built bundle `dist/module.mjs`: `IndicShaper` class line 10583, `assignFeatures` line 10620,
    `indicCategory`/`indicPosition` lines 10640/10643, `setupSyllables` line 10677, reorder and
    sort around line 10747.
  - Root export surface (no `registerShaper`/`DefaultShaper`): confirmed by importing the package.
- `fontkit@3.1.1` at `/tmp/kilo/fontkit-orig/node_modules/fontkit` (version 3.1.1, latest per
  `npm view fontkit version`). `dist/node/shapers/IndicShaper.js` (`assignFeatures` about line
  15059, `indicPosition` about 15076, `setupSyllables` about 15087) and
  `dist/node/chunks/use-DmLWetWO.js` line 45 (`"2507":[2503,2494]`). Exports `registerShaper`
  but not `DefaultShaper`.
- `@cantoo/pdf-lib@2.11.1` `dist/pdf-lib.esm.js`: the draw path calls `font.layout(text,
  this.fontFeatures)` with no script. Its `package.json` depends on `@cantoo/fontkit ^2.0.12`.
- Unicode 18.0 character chart for Bengali (U+09CB): https://www.unicode.org/Public/18.0.0/charts/nameslist/0980
  states U+09CB is equivalent to U+09C7 U+09BE and is a two-part dependent vowel sign whose parts
  follow the consonant in logical order.
- Unicode Standard Chapter 12 (pre-base matra reordering):
  https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-12
- codepoints.net U+09CB: canonical decomposition to U+09C7 U+09BE, number 2507:
  https://codepoints.net/U+09CB
- OpenType shaping documents, Bengali, Stage 2 step 2 (matra decomposition) and step 3 (tag
  pre-base matras): https://fontspec.org/opentype-shaping/opentype-shaping-bengali.html and
  https://github.com/n8willis/opentype-shaping-documents
- fontkit repository `IndicShaper.js` and `gen-indic.js` for the shaper and data generation:
  https://github.com/foliojs/fontkit/blob/master/src/opentype/shapers/IndicShaper.js