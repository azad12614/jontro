import { describe, expect, test } from "bun:test";

import { searchTools } from "./search";

function names(query: string): string[][] {
  return searchTools(query).map((group) => group.tools.map((tool) => tool.name));
}

describe("searchTools", () => {
  test("an empty or blank query finds nothing", () => {
    expect(searchTools("")).toEqual([]);
    expect(searchTools("   ")).toEqual([]);
  });

  test("groups results by category, PDF first, with the group label", () => {
    const groups = searchTools("compress");
    expect(groups.map((group) => group.label)).toEqual(["PDF tools", "Image tools"]);
    expect(names("compress")).toEqual([["Compress PDF"], ["Compress image"]]);
  });

  test("ignores case and needs every word", () => {
    expect(names("WATERMARK photos")).toEqual([["Watermark image"]]);
    expect(names("watermark nothing")).toEqual([]);
  });

  test("puts name matches before description matches", () => {
    const tools = [
      {
        slug: "a",
        name: "Alpha",
        category: "pdf",
        description: "Works on a scan.",
        relatedTools: [],
      },
      {
        slug: "b",
        name: "Scan tool",
        category: "pdf",
        description: "Reads pages.",
        relatedTools: [],
      },
    ] as const;
    const [group] = searchTools("scan", tools);
    expect(group?.tools.map((tool) => tool.name)).toEqual(["Scan tool", "Alpha"]);
  });

  test("finds a tool by a word in its description", () => {
    expect(names("gps")).toEqual([["Remove photo metadata"]]);
  });
});
