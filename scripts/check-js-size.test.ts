import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { inlineScripts, measurePage, pageScriptUrls, staticImports } from "./check-js-size";

describe("pageScriptUrls", () => {
  test("finds module scripts, island components and renderers", () => {
    const html = `<script type="module" src="/_astro/page.js"></script>
      <astro-island component-url="/_astro/Island.js" renderer-url="/_astro/client.js"></astro-island>`;
    expect(pageScriptUrls(html)).toEqual([
      "/_astro/page.js",
      "/_astro/Island.js",
      "/_astro/client.js",
    ]);
  });

  test("ignores scripts from another host", () => {
    expect(pageScriptUrls(`<script src="https://cdn.example/x.js"></script>`)).toEqual([]);
  });
});

describe("inlineScripts", () => {
  test("returns inline code and skips external scripts", () => {
    const html = `<script>a()</script><script src="/x.js"></script><script type="module">b()</script>`;
    expect(inlineScripts(html)).toEqual(["a()", "b()"]);
  });
});

describe("staticImports", () => {
  test("finds minified static imports and re-exports", () => {
    const code = `import{a}from"./react.js";import"./side.js";export*from"../lib.js";`;
    expect(staticImports(code)).toEqual(["./react.js", "./side.js", "../lib.js"]);
  });

  test("leaves out dynamic import(), so the engine does not count", () => {
    expect(staticImports(`const e = await import("./engine.js");`)).toEqual([]);
  });

  test("leaves out bare package names", () => {
    expect(staticImports(`import x from "react";`)).toEqual([]);
  });
});

describe("measurePage", () => {
  let dist = "";

  beforeAll(async () => {
    dist = await mkdtemp(join(tmpdir(), "js-size-"));
    await Bun.write(
      join(dist, "tools/hello/index.html"),
      `<script>inline()</script><astro-island component-url="/_astro/Island.js"></astro-island>`,
    );
    await Bun.write(join(dist, "_astro/Island.js"), `import"./shared.js";import("./engine.js");`);
    await Bun.write(join(dist, "_astro/shared.js"), `export const shared = 1;`);
    // Random bytes do not compress, so counting the engine by mistake would push the total far over 500.
    await Bun.write(join(dist, "_astro/engine.js"), crypto.getRandomValues(new Uint8Array(20_000)));
  });

  afterAll(async () => {
    await rm(dist, { recursive: true, force: true });
  });

  test("counts the island and its static imports, not the engine", async () => {
    const { files, gzipped } = await measurePage(dist, "tools/hello/index.html");
    expect(files.sort()).toEqual(["_astro/Island.js", "_astro/shared.js"]);
    expect(gzipped).toBeGreaterThan(0);
    expect(gzipped).toBeLessThan(500);
  });
});
