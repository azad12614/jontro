// Watermark for images (M3 step 8, D-109): the option parser, the text check and the tile layout.
// Drawing needs OffscreenCanvas and fonts, which Bun lacks: the page is proven in all three browsers
// (apps/site/e2e/watermark-image.e2e.ts).
import { expect, test } from "bun:test";

import { firstUnwritable } from "../src/image/text-fonts";
import { parseMark, tileCentres } from "../src/watermark-image/mark";
import { watermarkImageTool } from "../src/watermark-image/watermark-image";
import { fixture } from "./fixture";

const text = {
  kind: "text",
  text: "DRAFT",
  size: "large",
  color: "gray",
  opacity: 0.3,
  angle: 45,
  place: 4,
} as const;
const image = { kind: "image", scale: 0.5, opacity: 1, angle: 0, place: "tile" } as const;

test("parseMark takes the PDF Watermark's choices plus tile (fail safe)", () => {
  expect(parseMark(text)).toEqual(text);
  expect(parseMark(image)).toEqual(image);
  expect(parseMark({ ...text, text: "জন্ত্র ছবি" })?.kind).toBe("text");
  for (const value of [
    undefined,
    { ...text, text: "   " },
    { ...text, text: "x".repeat(101) },
    { ...text, text: "漢字" },
    { ...text, size: "huge" },
    { ...text, color: "green" },
    { ...text, angle: 30 },
    { ...text, place: 9 },
    { ...text, opacity: 0 },
    { ...text, scale: 0.5 },
    { ...image, scale: 0.3 },
    { ...image, text: "x" },
  ]) {
    expect(parseMark(value)).toBeUndefined();
  }
});

test("firstUnwritable allows Latin and Bangla only", () => {
  expect(firstUnwritable("Café © 2026 – Jontro €")).toBeUndefined();
  expect(firstUnwritable("ঢাকা, বাংলাদেশ।")).toBeUndefined();
  expect(firstUnwritable("Привет")).toBe("П");
  expect(firstUnwritable("ok 😀")).toBe("😀");
  expect(firstUnwritable("line\nbreak")).toBe("\n");
});

test("tileCentres cover the image past its edges, and stay few on a huge image", () => {
  const centres = tileCentres(1000, 600, 200, 50);
  const xs = centres.map(([x]) => x);
  const ys = centres.map(([, y]) => y);
  expect(Math.min(...xs)).toBeLessThan(0);
  expect(Math.max(...xs)).toBeGreaterThan(1000);
  expect(Math.min(...ys)).toBeLessThan(0);
  expect(Math.max(...ys)).toBeGreaterThan(600);
  expect(tileCentres(65535, 65535, 2, 2).length).toBeLessThan(4000);
});

test("the tool refuses bad options, a missing image and a missing font", async () => {
  const tool = watermarkImageTool();
  const photo = await fixture("transparent.png");
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(
    await tool.run([photo, photo], { mark: { ...text, angle: 10 }, output }, progress),
  ).toEqual(invalid);
  // An image mark with no image to mark.
  expect(await tool.run([photo], { mark: image, output }, progress)).toEqual(invalid);
  // Text needs the three font files first, then at least one image.
  expect(await tool.run([photo, photo, photo], { mark: text, output }, progress)).toEqual(invalid);
  expect(await tool.run([photo], { mark: text, output, extra: 1 }, progress)).toEqual(invalid);
});
