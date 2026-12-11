import { describe, expect, test } from "bun:test";

import { TOOLS } from "./tools";

describe("tool registry", () => {
  test("holds the 27 v1.0 tools: 14 PDF and 13 image (D-027)", () => {
    expect(TOOLS.filter((tool) => tool.category === "pdf")).toHaveLength(14);
    expect(TOOLS.filter((tool) => tool.category === "image")).toHaveLength(13);
  });

  test("lists each category as one block, PDF first", () => {
    const categories = TOOLS.map((tool) => tool.category);
    expect(categories.lastIndexOf("pdf")).toBeLessThan(categories.indexOf("image"));
  });

  test("slugs and names are unique", () => {
    expect(new Set(TOOLS.map((tool) => tool.slug)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((tool) => tool.name)).size).toBe(TOOLS.length);
  });

  test("slugs are lowercase words joined by single hyphens", () => {
    for (const { slug } of TOOLS) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test("descriptions are one short sentence that fits a home page cell", () => {
    for (const { description } of TOOLS) {
      expect(description).toMatch(/^[A-Z].*\.$/);
      expect(description.length).toBeLessThanOrEqual(60);
    }
  });
});
