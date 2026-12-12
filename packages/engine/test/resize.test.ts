// Resize image (M3 step 5): the size maths and the option parser. Drawing needs OffscreenCanvas,
// which Bun lacks: the resize itself is proven in all three browsers (apps/site/e2e/resize.e2e.ts).
import { describe, expect, test } from "bun:test";

import { parseResizeBy, resizedSize, resizeTool } from "../src/resize/resize";
import { fixture } from "./fixture";

const output = {
  type: "image/png",
  quality: 0.9,
  background: "#ffffff",
  forceWebpFallback: false,
} as const;

describe("resizedSize", () => {
  test("scales both sides by a percent", () => {
    expect(resizedSize(4000, 3000, { by: "percent", percent: 50 })).toEqual({
      width: 2000,
      height: 1500,
    });
    expect(resizedSize(100, 60, { by: "percent", percent: 250 })).toEqual({
      width: 250,
      height: 150,
    });
  });

  test("a missing side follows from the other, so the shape is kept", () => {
    expect(resizedSize(4000, 3000, { by: "fit", width: 800, height: null })).toEqual({
      width: 800,
      height: 600,
    });
    expect(resizedSize(4000, 3000, { by: "fit", width: null, height: 300 })).toEqual({
      width: 400,
      height: 300,
    });
  });

  test("two sides make a box, and the image fits inside it", () => {
    const box = { by: "fit", width: 1920, height: 1920 } as const;
    expect(resizedSize(4000, 3000, box)).toEqual({ width: 1920, height: 1440 });
    expect(resizedSize(3000, 4000, box)).toEqual({ width: 1440, height: 1920 });
    expect(resizedSize(600, 400, box)).toEqual({ width: 1920, height: 1280 });
  });

  test("a side never rounds to 0", () => {
    expect(resizedSize(5000, 10, { by: "percent", percent: 1 })).toEqual({ width: 50, height: 1 });
  });
});

describe("parseResizeBy", () => {
  test("reads a percent or a box", () => {
    expect(parseResizeBy({ by: "percent", percent: 12.5 })).toEqual({
      by: "percent",
      percent: 12.5,
    });
    expect(parseResizeBy({ by: "fit", width: 800, height: null })).toEqual({
      by: "fit",
      width: 800,
      height: null,
    });
  });

  test("refuses anything else (fail safe)", () => {
    const refused = [
      undefined,
      null,
      50,
      { by: "percent", percent: 0 },
      { by: "percent", percent: 1001 },
      { by: "percent", percent: Number.NaN },
      { by: "percent", percent: "50" },
      { by: "percent", percent: 50, extra: 1 },
      { by: "fit", width: null, height: null },
      { by: "fit", width: 0, height: null },
      { by: "fit", width: 12.5, height: null },
      { by: "fit", width: 65_536, height: null },
      { by: "fit", width: 800 },
      { by: "scale", percent: 50 },
    ];
    for (const value of refused) expect(parseResizeBy(value)).toBeUndefined();
  });
});

test("resizeTool refuses bad options and an empty run", async () => {
  const image = await fixture("transparent.png");
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const size = { by: "percent", percent: 50 } as const;
  const progress = () => undefined;
  expect(
    await resizeTool.run([image], { size, output: { ...output, quality: 2 } }, progress),
  ).toEqual(invalid);
  expect(await resizeTool.run([image], { size: { by: "percent" }, output }, progress)).toEqual(
    invalid,
  );
  expect(await resizeTool.run([image], { size, output, extra: true }, progress)).toEqual(invalid);
  expect(await resizeTool.run([], { size, output }, progress)).toEqual(invalid);
});
