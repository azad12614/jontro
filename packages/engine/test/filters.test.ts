// Filters (M3 step 8, D-092): our own pixel code, checked against values worked out by hand. Bun has
// no OffscreenCanvas, so the tool's drawing is proven in all three browsers (apps/site/e2e/filters.e2e.ts).
import { describe, expect, test } from "bun:test";

import { filtersTool } from "../src/filters/filters";
import { applyFilters, NO_FILTERS, parseFilterSettings } from "../src/filters/pixels";
import { fixture } from "./fixture";

/** One pixel through the filters: its RGBA after. */
function filtered(rgba: readonly number[], settings: Partial<typeof NO_FILTERS>): number[] {
  const pixels = Uint8ClampedArray.from(rgba);
  applyFilters(pixels, { ...NO_FILTERS, ...settings });
  return [...pixels];
}

describe("applyFilters", () => {
  test("no filters leave the pixel as it is", () => {
    expect(filtered([12, 200, 99, 128], {})).toEqual([12, 200, 99, 128]);
  });

  test("each filter on its own", () => {
    expect(filtered([10, 20, 30, 77], { invert: true })).toEqual([245, 235, 225, 77]);
    // Rec. 709 luma of pure red: 0.2126 x 255 = 54.2.
    expect(filtered([255, 0, 0, 255], { grayscale: true })).toEqual([54, 54, 54, 255]);
    expect(filtered([255, 0, 0, 255], { saturation: -100 })).toEqual([54, 54, 54, 255]);
    // The sepia matrix on mid grey: 0.393 + 0.769 + 0.189 = 1.351, and so on.
    expect(filtered([100, 100, 100, 255], { sepia: true })).toEqual([135, 120, 94, 255]);
    expect(filtered([100, 200, 50, 255], { brightness: 100 })).toEqual([200, 255, 100, 255]);
    expect(filtered([100, 200, 50, 255], { brightness: -100 })).toEqual([0, 0, 0, 255]);
    expect(filtered([0, 255, 40, 255], { contrast: -100 })).toEqual([128, 128, 128, 255]);
    // 72.5, 192.5 and 128.5: Uint8ClampedArray rounds a half to the even number, by spec in every engine.
    expect(filtered([100, 160, 128, 255], { contrast: 100 })).toEqual([72, 192, 128, 255]);
  });

  test("steps run in order and clamp between them", () => {
    // Brightness first: 200 doubles past 255 and clamps, then invert gives 0.
    expect(filtered([200, 50, 0, 255], { brightness: 100, invert: true })).toEqual([
      0, 155, 255, 255,
    ]);
  });

  test("alpha is never changed", () => {
    expect(filtered([10, 20, 30, 0], { invert: true, sepia: true, contrast: 50 })[3]).toBe(0);
  });
});

test("parseFilterSettings takes the six settings exactly (fail safe)", () => {
  expect(parseFilterSettings(NO_FILTERS)).toEqual(NO_FILTERS);
  for (const value of [
    undefined,
    { ...NO_FILTERS, brightness: 101 },
    { ...NO_FILTERS, contrast: -101 },
    { ...NO_FILTERS, saturation: 0.5 },
    { ...NO_FILTERS, sepia: "yes" },
    { ...NO_FILTERS, blur: 3 },
    { grayscale: false, sepia: false, invert: false, brightness: 0, contrast: 0 },
  ]) {
    expect(parseFilterSettings(value)).toBeUndefined();
  }
});

test("the tool refuses bad options, and a preview before any image", async () => {
  const tool = filtersTool();
  const image = await fixture("transparent.png");
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(
    await tool.run([image], { settings: { ...NO_FILTERS, brightness: 200 }, output }, progress),
  ).toEqual(invalid);
  expect(await tool.run([image, image], { settings: NO_FILTERS, output }, progress)).toEqual(
    invalid,
  );
  expect(await tool.render?.(undefined, { settings: NO_FILTERS, extra: 1 })).toEqual(invalid);
  // No image sent yet: nothing to preview.
  expect(await tool.render?.(undefined, { settings: NO_FILTERS })).toEqual({
    ok: false,
    error: { kind: "internal" },
  });
});
