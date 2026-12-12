import { describe, expect, test } from "bun:test";

import { DEFAULT_RESIZE, sizeOption } from "./resize";
import { readWhole, wholeError } from "./whole-number";

describe("readWhole", () => {
  test("reads a whole number in range, blank as null", () => {
    expect(readWhole(" 800 ", 1000)).toBe(800);
    expect(readWhole("", 1000)).toBeNull();
    expect(readWhole("  ", 1000)).toBeNull();
  });

  test("refuses anything else", () => {
    for (const text of ["0", "1001", "12.5", "-3", "1e3", "abc", "8 00"]) {
      expect(readWhole(text, 1000)).toBeUndefined();
    }
    expect(wholeError("0", 1000)).toBe("Type a whole number from 1 to 1000.");
    expect(wholeError("", 1000)).toBeUndefined();
  });
});

describe("sizeOption", () => {
  test("pixels: one side or both, never none", () => {
    expect(sizeOption({ ...DEFAULT_RESIZE, width: "800" })).toEqual({
      by: "fit",
      width: 800,
      height: null,
    });
    expect(sizeOption({ ...DEFAULT_RESIZE, width: "800", height: "600" })).toEqual({
      by: "fit",
      width: 800,
      height: 600,
    });
    expect(sizeOption(DEFAULT_RESIZE)).toBeUndefined();
    expect(sizeOption({ ...DEFAULT_RESIZE, width: "800", height: "x" })).toBeUndefined();
  });

  test("percent and preset", () => {
    expect(sizeOption({ ...DEFAULT_RESIZE, mode: "percent" })).toEqual({
      by: "percent",
      percent: 50,
    });
    expect(sizeOption({ ...DEFAULT_RESIZE, mode: "percent", percent: "" })).toBeUndefined();
    expect(sizeOption({ ...DEFAULT_RESIZE, mode: "preset", preset: 1280 })).toEqual({
      by: "fit",
      width: 1280,
      height: 1280,
    });
  });
});
