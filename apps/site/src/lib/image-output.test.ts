import { describe, expect, test } from "bun:test";

import {
  DEFAULT_OUTPUT,
  formatOf,
  imageOutputNames,
  outputOptions,
  outputSummary,
} from "@/lib/image-output";

describe("outputOptions", () => {
  test("turns the picker's settings into the engine's options", () => {
    expect(outputOptions({ format: "webp", quality: 75, background: "#102030" }, "")).toEqual({
      type: "image/webp",
      quality: 0.75,
      background: "#102030",
      forceWebpFallback: false,
    });
  });

  test("?webp-fallback in the URL forces our WebP encoder (D-098)", () => {
    expect(outputOptions(DEFAULT_OUTPUT, "?webp-fallback").forceWebpFallback).toBe(true);
    expect(outputOptions(DEFAULT_OUTPUT, "?a=1&webp-fallback=").forceWebpFallback).toBe(true);
    expect(outputOptions(DEFAULT_OUTPUT, "?webp=fallback").forceWebpFallback).toBe(false);
  });
});

describe("imageOutputNames", () => {
  test("adds the suffix and the new extension, and keeps names unique", () => {
    expect(imageOutputNames(["photo.png", "photo.jpg", "scan"], "converted", "webp")).toEqual([
      "photo-converted.webp",
      "photo-converted-2.webp",
      "scan-converted.webp",
    ]);
  });
});

describe("formatOf", () => {
  test("keeps JPG, PNG and WebP, and starts BMP, GIF and unknown files at PNG", () => {
    const file = (name: string, type: string) => new File([], name, { type });
    expect(formatOf(file("a.jpg", "image/jpeg"))).toBe("jpg");
    expect(formatOf(file("a.JPG", ""))).toBe("jpg");
    expect(formatOf(file("a.webp", "image/webp"))).toBe("webp");
    expect(formatOf(file("a.gif", "image/gif"))).toBe("png");
    expect(formatOf(file("a", ""))).toBe("png");
  });
});

describe("outputSummary", () => {
  test("names the format, and the quality where it applies", () => {
    expect(outputSummary(DEFAULT_OUTPUT)).toBe("JPG, 90%");
    expect(outputSummary({ ...DEFAULT_OUTPUT, format: "webp", quality: 75 })).toBe("WebP, 75%");
    expect(outputSummary({ ...DEFAULT_OUTPUT, format: "png" })).toBe("PNG");
  });
});
