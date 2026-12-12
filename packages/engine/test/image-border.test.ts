// Border and rounded corners (M3 step 7): the size, the option parser and refusals. Drawing needs
// OffscreenCanvas, which Bun lacks: the pixels are proven in all three browsers
// (apps/site/e2e/image-border.e2e.ts).
import { expect, test } from "bun:test";

import { framedSize, imageBorderTool, parseFrame } from "../src/image-border/image-border";
import { fixture } from "./fixture";

const frame = { border: 10, colour: "#112233", radius: 24 } as const;
const output = {
  type: "image/png",
  quality: 0.9,
  background: "#ffffff",
  forceWebpFallback: false,
} as const;

test("the border goes outside the image", () => {
  expect(framedSize(400, 300, frame)).toEqual({ width: 420, height: 320 });
  expect(framedSize(400, 300, { ...frame, border: 0 })).toEqual({ width: 400, height: 300 });
});

test("parseFrame reads whole pixels and a colour, nothing else (fail safe)", () => {
  expect(parseFrame(frame)).toEqual(frame);
  expect(parseFrame({ border: 0, colour: "#FFFFFF", radius: 0 })).toEqual({
    border: 0,
    colour: "#FFFFFF",
    radius: 0,
  });
  for (const value of [
    undefined,
    { ...frame, border: -1 },
    { ...frame, border: 1001 },
    { ...frame, border: 2.5 },
    { ...frame, radius: -3 },
    { ...frame, radius: "24" },
    { ...frame, colour: "red" },
    { ...frame, extra: 1 },
    { border: 10, colour: "#112233" },
  ]) {
    expect(parseFrame(value)).toBeUndefined();
  }
});

test("imageBorderTool refuses bad options, no image and two images", async () => {
  const image = await fixture("transparent.png");
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(
    await imageBorderTool.run([image], { frame: { ...frame, border: -1 }, output }, progress),
  ).toEqual(invalid);
  expect(await imageBorderTool.run([image], { frame, output, extra: 1 }, progress)).toEqual(
    invalid,
  );
  expect(await imageBorderTool.run([], { frame, output }, progress)).toEqual(invalid);
  expect(await imageBorderTool.run([image, image], { frame, output }, progress)).toEqual(invalid);
});
