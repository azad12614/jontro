// Combine and stitch (M3 step 7): the layout maths, the option parser and refusals. Drawing needs
// OffscreenCanvas, which Bun lacks: the pixels and the scale-down to fit are proven in all three
// browsers (apps/site/e2e/combine.e2e.ts).
import { describe, expect, test } from "bun:test";

import { combineTool, fittingScale, parseLayout } from "../src/combine/combine";
import { combineLayout, type Layout } from "../src/combine/layout";
import { fixture } from "./fixture";

const sizes = [
  { width: 100, height: 50 },
  { width: 60, height: 80 },
  { width: 80, height: 40 },
];
const stack: Layout = { arrangement: "vertical", columns: 2, gap: 10, align: "centre" };

describe("combineLayout", () => {
  test("a vertical stack: as wide as the widest, each image aligned across", () => {
    expect(combineLayout(sizes, stack)).toEqual({
      width: 100,
      height: 50 + 80 + 40 + 2 * 10,
      places: [
        { x: 0, y: 0 },
        { x: 20, y: 60 },
        { x: 10, y: 150 },
      ],
    });
    const left = combineLayout(sizes, { ...stack, align: "start" });
    expect(left.places.map((place) => place.x)).toEqual([0, 0, 0]);
    const right = combineLayout(sizes, { ...stack, align: "end" });
    expect(right.places.map((place) => place.x)).toEqual([0, 40, 20]);
  });

  test("a horizontal row: as tall as the tallest, aligned top, middle or bottom", () => {
    const row = combineLayout(sizes, { ...stack, arrangement: "horizontal", align: "end" });
    expect(row).toEqual({
      width: 100 + 60 + 80 + 2 * 10,
      height: 80,
      places: [
        { x: 0, y: 30 },
        { x: 110, y: 0 },
        { x: 180, y: 40 },
      ],
    });
  });

  test("a grid: columns as wide as their widest, rows as tall as their tallest, centred", () => {
    const grid = combineLayout(sizes, { ...stack, arrangement: "grid", columns: 2, gap: 0 });
    expect(grid).toEqual({
      width: 100 + 60,
      height: 80 + 40,
      places: [
        { x: 0, y: 15 },
        { x: 100, y: 0 },
        { x: 10, y: 80 },
      ],
    });
  });
});

test("fittingScale: 1 when it fits, else the largest scale under the limit", () => {
  const sideLimit = (width: number, height: number) => Math.max(width, height) <= 32_767;
  expect(fittingScale(4, 30_000, sideLimit)).toBe(1);
  const scale = fittingScale(4, 40_000, sideLimit);
  expect(Math.round(40_000 * scale)).toBeLessThanOrEqual(32_767);
  expect(Math.round(40_000 * scale)).toBeGreaterThan(32_700);
  const areaLimit = (width: number, height: number) => width * height <= 16_777_216;
  const area = fittingScale(10_000, 5000, areaLimit);
  expect(Math.round(10_000 * area) * Math.round(5000 * area)).toBeLessThanOrEqual(16_777_216);
});

describe("parseLayout", () => {
  test("reads the four settings", () => {
    expect(parseLayout(stack)).toEqual(stack);
  });

  test("refuses anything else (fail safe)", () => {
    for (const value of [
      undefined,
      { ...stack, arrangement: "diagonal" },
      { ...stack, align: "middle" },
      { ...stack, columns: 1 },
      { ...stack, columns: 11 },
      { ...stack, gap: -1 },
      { ...stack, gap: 1001 },
      { ...stack, gap: 2.5 },
      { ...stack, extra: 1 },
      { arrangement: "vertical", columns: 2, gap: 10 },
    ]) {
      expect(parseLayout(value)).toBeUndefined();
    }
  });
});

test("combineTool refuses bad options and fewer than two images", async () => {
  const image = await fixture("transparent.png");
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const options = { layout: stack, background: "#ffffff", output };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(await combineTool.run([image], options, progress)).toEqual(invalid);
  expect(
    await combineTool.run([image, image], { ...options, background: "white" }, progress),
  ).toEqual(invalid);
  expect(await combineTool.run([image, image], { ...options, extra: 1 }, progress)).toEqual(
    invalid,
  );
});
