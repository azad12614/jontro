import { describe, expect, test } from "bun:test";

import { type Encodable, encodeImage } from "../src/image/encode";

/** A fake canvas that returns a blob of `returnedType`, like a browser that falls back. */
function canvasReturning(returnedType: string) {
  const calls: { type: string; quality?: number }[] = [];
  const canvas: Encodable = {
    convertToBlob: (options) => {
      calls.push(options);
      return Promise.resolve(new Blob([Uint8Array.of(1, 2, 3)], { type: returnedType }));
    },
  };
  return { canvas, calls };
}

describe("encodeImage", () => {
  test("returns the bytes when the browser encodes the type asked for", async () => {
    const { canvas, calls } = canvasReturning("image/jpeg");
    const result = await encodeImage(canvas, "image/jpeg", 0.8);
    expect(result.ok && [...result.bytes]).toEqual([1, 2, 3]);
    expect(calls).toEqual([{ type: "image/jpeg", quality: 0.8 }]);
  });

  test("fails instead of silently returning a PNG", async () => {
    const { canvas } = canvasReturning("image/png");
    expect(await encodeImage(canvas, "image/webp")).toEqual({
      ok: false,
      error: { kind: "unsupported-output-type" },
    });
  });

  test("sends no quality when none is given", async () => {
    const { canvas, calls } = canvasReturning("image/png");
    await encodeImage(canvas, "image/png");
    expect(calls).toEqual([{ type: "image/png" }]);
  });
});
