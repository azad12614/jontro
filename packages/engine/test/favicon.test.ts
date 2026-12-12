// Favicon and ICO (M3 step 9, D-111): our own ICO writer, byte by byte, and the option checks.
// Drawing needs OffscreenCanvas, which Bun lacks: the page is proven in all three browsers
// (apps/site/e2e/favicon.e2e.ts).
import { expect, test } from "bun:test";

import { faviconTool } from "../src/favicon/favicon";
import { writeIco } from "../src/favicon/ico";
import { fixture } from "./fixture";

test("writeIco: header, one entry per image, then the PNGs in order", () => {
  const small = Uint8Array.of(1, 2, 3);
  const large = Uint8Array.of(9, 8, 7, 6, 5);
  const ico = writeIco([
    { size: 16, png: small },
    { size: 256, png: large },
  ]);
  const view = new DataView(ico.buffer);
  expect(ico.length).toBe(6 + 2 * 16 + 3 + 5);
  expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([
    0, 1, 2,
  ]);
  // First entry: 16 x 16, 1 plane, 32 bits, 3 bytes at offset 38.
  expect([ico[6], ico[7], view.getUint16(10, true), view.getUint16(12, true)]).toEqual([
    16, 16, 1, 32,
  ]);
  expect([view.getUint32(14, true), view.getUint32(18, true)]).toEqual([3, 38]);
  // Second entry: 256 is written as 0; 5 bytes at offset 41.
  expect([ico[22], ico[23], view.getUint32(30, true), view.getUint32(34, true)]).toEqual([
    0, 0, 5, 41,
  ]);
  expect([...ico.subarray(38)]).toEqual([1, 2, 3, 9, 8, 7, 6, 5]);
});

test("the tool takes a see-through or #rrggbb background only (fail safe)", async () => {
  const image = await fixture("transparent.png");
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  for (const options of [
    {},
    { background: "red" },
    { background: "#fff" },
    { background: 0 },
    { background: "transparent", extra: 1 },
  ]) {
    expect(await faviconTool.run([image], options, progress)).toEqual(invalid);
  }
  expect(await faviconTool.run([image, image], { background: "transparent" }, progress)).toEqual(
    invalid,
  );
});
