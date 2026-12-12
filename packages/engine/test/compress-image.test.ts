// Compress image (M3 step 5): the target-size search (D-091) with a fake encoder, and the option
// parser. Drawing needs OffscreenCanvas, which Bun lacks: real images are proven in all three
// browsers (apps/site/e2e/compress-image.e2e.ts).
import { describe, expect, test } from "bun:test";

import { compressImageTool, parseGoal } from "../src/compress-image/compress-image";
import { fitTarget, QUALITY_FLOOR } from "../src/compress-image/target-size";
import { fixture } from "./fixture";

/** A fake encoder: 100 KB at full size and quality 1, growing with the pixels and the quality. */
function fakeEncoder() {
  const calls: { scale: number; quality: number }[] = [];
  const encodeAt = (scale: number, quality: number) => {
    calls.push({ scale, quality });
    return Promise.resolve(
      new Uint8Array(Math.max(100, Math.round(100_000 * scale ** 2 * quality))),
    );
  };
  return { calls, encodeAt };
}

const search = { top: 0.9, lossy: true, longSide: 2000 } as const;

describe("fitTarget", () => {
  test("one encode when the top quality already fits", async () => {
    const { calls, encodeAt } = fakeEncoder();
    const bytes = await fitTarget({ ...search, encodeAt, target: 95_000 });
    expect(bytes.byteLength).toBe(90_000);
    expect(calls).toEqual([{ scale: 1, quality: 0.9 }]);
  });

  test("quality goes down first, to the highest that fits, at full size", async () => {
    const { calls, encodeAt } = fakeEncoder();
    const bytes = await fitTarget({ ...search, encodeAt, target: 60_000 });
    expect(bytes.byteLength).toBeLessThanOrEqual(60_000);
    expect(bytes.byteLength).toBeGreaterThan(58_000);
    expect(calls.every((call) => call.scale === 1)).toBe(true);
  });

  test("then the pixel size goes down, at the floor quality", async () => {
    const { calls, encodeAt } = fakeEncoder();
    const bytes = await fitTarget({ ...search, encodeAt, target: 20_000 });
    expect(bytes.byteLength).toBeLessThanOrEqual(20_000);
    const shrunk = calls.filter((call) => call.scale < 1);
    expect(shrunk.length).toBeGreaterThan(0);
    expect(shrunk.every((call) => call.quality === QUALITY_FLOOR)).toBe(true);
  });

  test("PNG keeps its quality and only shrinks", async () => {
    const { calls, encodeAt } = fakeEncoder();
    const bytes = await fitTarget({ ...search, lossy: false, encodeAt, target: 20_000 });
    expect(bytes.byteLength).toBeLessThanOrEqual(20_000);
    expect(calls.every((call) => call.quality === 0.9)).toBe(true);
  });

  test("a target it cannot reach ends at a 1-pixel long side", async () => {
    const { calls, encodeAt } = fakeEncoder();
    const bytes = await fitTarget({ ...search, encodeAt, target: 50 });
    expect(bytes.byteLength).toBe(100);
    expect(calls.at(-1)?.scale).toBe(1 / 2000);
  });
});

describe("parseGoal", () => {
  test("reads a quality goal or a byte target", () => {
    expect(parseGoal({ by: "quality" })).toEqual({ by: "quality" });
    expect(parseGoal({ by: "size", bytes: 20_000 })).toEqual({ by: "size", bytes: 20_000 });
  });

  test("refuses anything else (fail safe)", () => {
    const refused = [
      undefined,
      null,
      "quality",
      { by: "quality", bytes: 20_000 },
      { by: "size" },
      { by: "size", bytes: 999 },
      { by: "size", bytes: 1_000_000_001 },
      { by: "size", bytes: 20_000.5 },
      { by: "size", bytes: "20000" },
      { by: "level", bytes: 20_000 },
    ];
    for (const value of refused) expect(parseGoal(value)).toBeUndefined();
  });
});

test("compressImageTool refuses bad options and an empty run", async () => {
  const image = await fixture("large-photo.jpg");
  const output = {
    type: "image/jpeg",
    quality: 0.8,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const goal = { by: "quality" };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  const run = (inputs: Uint8Array<ArrayBuffer>[], options: unknown) =>
    compressImageTool.run(inputs, options, progress);
  expect(await run([image], { goal: { by: "size", bytes: 5 }, output })).toEqual(invalid);
  expect(await run([image], { goal, output: { ...output, type: "image/gif" } })).toEqual(invalid);
  expect(await run([image], { goal, output, extra: 1 })).toEqual(invalid);
  expect(await run([], { goal, output })).toEqual(invalid);
});
