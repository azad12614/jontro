// Blur and pixelate (M3 step 8, D-108): the effects as our own pixel code, and the option parser.
// Drawing needs OffscreenCanvas, which Bun lacks: the page is proven in all three browsers
// (apps/site/e2e/blur-image.e2e.ts).
import { describe, expect, test } from "bun:test";

import { blurTool, parseEffectBox } from "../src/blur/blur";
import { applyEffect, blockSize, blurRadius, type Pixels } from "../src/blur/pixels";
import { fixture } from "./fixture";

/** A `size` x `size` image in one colour, with the pixel at (`dotX`, `dotY`) white. */
function image(size: number, colour: readonly number[], dot?: readonly [number, number]): Pixels {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let at = 0; at < data.length; at += 4) data.set(colour, at);
  if (dot !== undefined) data.set([255, 255, 255, 255], (dot[1] * size + dot[0]) * 4);
  return { data, width: size, height: size };
}

const pixel = ({ data, width }: Pixels, x: number, y: number) => [
  ...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4),
];

describe("effects", () => {
  test("strength follows the box: radius and block grow with its short side", () => {
    expect(blurRadius({ x: 0, y: 0, width: 400, height: 200 })).toBe(20);
    expect(blurRadius({ x: 0, y: 0, width: 10, height: 10 })).toBe(4);
    expect(blockSize({ x: 0, y: 0, width: 400, height: 200 })).toBe(25);
    expect(blockSize({ x: 0, y: 0, width: 10, height: 10 })).toBe(6);
  });

  test("black fills the box opaque black and leaves the rest", () => {
    const pixels = image(8, [10, 200, 30, 128]);
    applyEffect(pixels, { x: 2, y: 2, width: 3, height: 3 }, "black");
    expect(pixel(pixels, 2, 2)).toEqual([0, 0, 0, 255]);
    expect(pixel(pixels, 4, 4)).toEqual([0, 0, 0, 255]);
    expect(pixel(pixels, 5, 5)).toEqual([10, 200, 30, 128]);
    expect(pixel(pixels, 1, 2)).toEqual([10, 200, 30, 128]);
  });

  test("pixelate gives each block the average of its own pixels", () => {
    // A 6 x 6 box is one block (6 is the smallest block): 35 black pixels and 1 white.
    const pixels = image(10, [0, 0, 0, 255], [0, 0]);
    applyEffect(pixels, { x: 0, y: 0, width: 6, height: 6 }, "pixelate");
    const average = Math.round(255 / 36);
    expect(pixel(pixels, 0, 0)).toEqual([average, average, average, 255]);
    expect(pixel(pixels, 5, 5)).toEqual([average, average, average, 255]);
    expect(pixel(pixels, 6, 6)).toEqual([0, 0, 0, 255]);
  });

  test("blur spreads a dot inside the box and never reaches outside it", () => {
    const pixels = image(40, [0, 0, 0, 255], [20, 20]);
    applyEffect(pixels, { x: 10, y: 10, width: 21, height: 21 }, "blur");
    const centre = pixel(pixels, 20, 20)[0] ?? 0;
    expect(centre).toBeLessThan(255);
    expect(centre).toBeGreaterThan(0);
    expect(pixel(pixels, 22, 20)[0]).toBeGreaterThan(0);
    expect(pixel(pixels, 9, 20)).toEqual([0, 0, 0, 255]);
    // One colour stays that colour.
    const flat = image(12, [90, 60, 30, 255]);
    applyEffect(flat, { x: 0, y: 0, width: 12, height: 12 }, "blur");
    expect(pixel(flat, 6, 6)).toEqual([90, 60, 30, 255]);
  });
});

test("parseEffectBox reads whole pixels and a known effect (fail safe)", () => {
  const box = { x: 0, y: 5, width: 10, height: 20, effect: "pixelate" };
  expect(parseEffectBox(box)).toEqual({
    box: { x: 0, y: 5, width: 10, height: 20 },
    effect: "pixelate",
  });
  for (const value of [
    undefined,
    { ...box, effect: "smudge" },
    { ...box, x: -1 },
    { ...box, width: 0 },
    { ...box, height: 2.5 },
    { ...box, extra: 1 },
    { x: 0, y: 5, width: 10, height: 20 },
  ]) {
    expect(parseEffectBox(value)).toBeUndefined();
  }
});

test("blurTool refuses bad options, no boxes and two images", async () => {
  const input = await fixture("transparent.png");
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const box = { x: 0, y: 0, width: 2, height: 2, effect: "black" };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(await blurTool.run([input], { boxes: [], output }, progress)).toEqual(invalid);
  expect(
    await blurTool.run([input], { boxes: [{ ...box, effect: "smudge" }], output }, progress),
  ).toEqual(invalid);
  expect(await blurTool.run([input, input], { boxes: [box], output }, progress)).toEqual(invalid);
  expect(await blurTool.run([input], { boxes: Array(51).fill(box), output }, progress)).toEqual(
    invalid,
  );
});

test("on a preview, pixel blocks are the full box's blocks at the preview's scale", () => {
  const full = { x: 0, y: 0, width: 400, height: 400 };
  const pixels = image(100, [0, 0, 0, 255], [0, 0]);
  applyEffect(pixels, { x: 0, y: 0, width: 100, height: 100 }, "pixelate", full, 0.25);
  // blockSize(400) is 50 image pixels, so 13 preview pixels (rounded).
  expect(pixels.data[12 * 4]).toBeGreaterThan(0);
  expect(pixels.data[13 * 4]).toBe(0);
});
