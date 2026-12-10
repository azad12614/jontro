import { describe, expect, test } from "bun:test";

import { findEmDashes } from "./check-em-dash";

// Built from the code point, so this test file holds no em dash itself.
const EM_DASH = String.fromCharCode(0x2014);
const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("findEmDashes", () => {
  test("reports each line that has an em dash, counted from 1", () => {
    const text = `first line\nsecond ${EM_DASH} line\nthird\nfourth${EM_DASH}`;
    expect(findEmDashes("a.md", encode(text))).toEqual(["a.md:2", "a.md:4"]);
  });

  test("passes text with no em dash, including the en dash and hyphen", () => {
    const enDash = String.fromCharCode(0x2013);
    expect(findEmDashes("a.md", encode(`a - b ${enDash} c`))).toEqual([]);
  });

  test("skips binary files", () => {
    const bytes = Uint8Array.of(0x00, ...encode(`binary ${EM_DASH}`));
    expect(findEmDashes("a.png", bytes)).toEqual([]);
  });
});
