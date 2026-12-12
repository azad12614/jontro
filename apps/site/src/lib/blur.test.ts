import { expect, test } from "bun:test";

import { boxName, startRegion } from "./blur";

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
