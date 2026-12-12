import { describe, expect, test } from "bun:test";

import { TOOLS, toolPath } from "./tools";

// Cloudflare reads public/_redirects. Astro's preview server ignores it, so this test, not
// Playwright, keeps the list in step with the registry (D-121).
const REDIRECTS_FILE = new URL("../../public/_redirects", import.meta.url);

describe("_redirects", () => {
  test("sends each old /tools/<slug>/ URL to the tool's page with a 301", async () => {
    const text = await Bun.file(REDIRECTS_FILE).text();
    const rules = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"));
    const expected = TOOLS.map((tool) => `/tools/${tool.slug}/ ${toolPath(tool)} 301`);
    // Rule order does not matter here: every rule matches one exact path.
    expect([...rules].sort()).toEqual([...expected].sort());
  });
});
