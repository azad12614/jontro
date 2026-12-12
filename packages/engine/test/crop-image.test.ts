// Crop image (M3 step 4b). The turn and flip placement is plain maths, checked here on corner points;
// the drawing needs OffscreenCanvas, so it is proven in all three browsers (e2e/crop-image.e2e.ts).
import { describe, expect, test } from "bun:test";

import { cropImageTool, placement, type Turn, turnedSize } from "../src/crop-image/crop-image";
import { fixture } from "./fixture";

/** Where the matrix sends the source point (x, y). */
function apply(matrix: readonly number[], x: number, y: number): [number, number] {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = matrix;
  return [a * x + c * y + e, b * x + d * y + f];
}

// A 4 x 2 source image. Its top-left pixel corner is (0, 0), its top-right (4, 0).
const W = 4;
const H = 2;
const at = { x: 0, y: 0 };
const still = { flipHorizontal: false, flipVertical: false, region: at };

describe("placement", () => {
  test("turns clockwise: the top-left corner goes to the turned image's top-right, and so on", () => {
    const expected: Record<Turn, { topLeft: [number, number]; topRight: [number, number] }> = {
      0: { topLeft: [0, 0], topRight: [4, 0] },
      90: { topLeft: [2, 0], topRight: [2, 4] },
      180: { topLeft: [4, 2], topRight: [0, 2] },
      270: { topLeft: [0, 4], topRight: [0, 0] },
    };
    for (const turn of [0, 90, 180, 270] as const) {
      const matrix = placement(W, H, { ...still, turn });
      expect(apply(matrix, 0, 0)).toEqual(expected[turn].topLeft);
      expect(apply(matrix, W, 0)).toEqual(expected[turn].topRight);
    }
  });

  test("flips act on the turned image, then the region moves to (0, 0)", () => {
    // Turned 90 degrees, the image is 2 x 4. Its top-left corner went to (2, 0); a horizontal flip
    // sends it to (0, 0), a vertical one to (2, 4).
    expect(apply(placement(W, H, { ...still, turn: 90, flipHorizontal: true }), 0, 0)).toEqual([
      0, 0,
    ]);
    expect(apply(placement(W, H, { ...still, turn: 90, flipVertical: true }), 0, 0)).toEqual([
      2, 4,
    ]);
    expect(apply(placement(W, H, { ...still, turn: 0, region: { x: 1, y: 1 } }), 3, 2)).toEqual([
      2, 1,
    ]);
  });

  test("turnedSize swaps the sides for a quarter turn", () => {
    expect(turnedSize(4, 2, 90)).toEqual({ width: 2, height: 4 });
    expect(turnedSize(4, 2, 180)).toEqual({ width: 4, height: 2 });
  });
});

describe("cropImageTool", () => {
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const options = {
    region: { x: 0, y: 0, width: 2, height: 2 },
    turn: 0,
    flipHorizontal: false,
    flipVertical: false,
    shape: "rectangle",
    output,
  };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;

  test("refuses bad options, none or two images (fail safe)", async () => {
    const image = await fixture("transparent.png");
    const bad = [
      { ...options, turn: 45 },
      { ...options, shape: "star" },
      { ...options, flipVertical: "no" },
      { ...options, region: { x: -1, y: 0, width: 2, height: 2 } },
      { ...options, region: { x: 0, y: 0, width: 0, height: 2 } },
      { ...options, region: { x: 0.5, y: 0, width: 2, height: 2 } },
      { ...options, region: { x: 0, y: 0, width: 2 } },
      { ...options, output: { ...output, type: "image/gif" } },
      { ...options, extra: 1 },
    ];
    for (const value of bad)
      expect(await cropImageTool.run([image], value, progress)).toEqual(invalid);
    expect(await cropImageTool.run([], options, progress)).toEqual(invalid);
    expect(await cropImageTool.run([image, image], options, progress)).toEqual(invalid);
  });
});
