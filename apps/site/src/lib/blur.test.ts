import { describe, expect, test } from "bun:test";

import { boxName, previewBox, startRegion } from "./blur";

test("startRegion: a centred quarter, each new box a step further", () => {
  expect(startRegion({ width: 400, height: 200 }, 0)).toEqual({
    x: 150,
    y: 75,
    width: 100,
    height: 50,
  });
  expect(startRegion({ width: 400, height: 200 }, 1)).toEqual({
    x: 160,
    y: 85,
    width: 100,
    height: 50,
  });
  // Never past the image's edge.
  const far = startRegion({ width: 400, height: 200 }, 7);
  expect(far.x + far.width).toBeLessThanOrEqual(400);
  expect(far.y + far.height).toBeLessThanOrEqual(200);
});

test("boxName", () => {
  expect(boxName(1, "pixelate")).toBe("Box 2, pixelate");
  expect(boxName(0, "black")).toBe("Box 1, black box");
});

describe("previewBox", () => {
  test("scales a box to whole preview pixels inside the preview", () => {
    const preview = { width: 100, height: 50 };
    expect(previewBox({ x: 101, y: 51, width: 99, height: 49 }, 0.5, preview)).toEqual({
      x: 50,
      y: 25,
      width: 50,
      height: 25,
    });
    // A box at the far edge keeps one pixel and never runs past the preview.
    expect(previewBox({ x: 199, y: 99, width: 1, height: 1 }, 0.5, preview)).toEqual({
      x: 99,
      y: 49,
      width: 1,
      height: 1,
    });
  });
});
