// Convert image (M3 step 4a) and the shared output options. Drawing needs OffscreenCanvas, which Bun
// lacks: the conversion itself is proven in all three browsers (apps/site/e2e/convert.e2e.ts).
import { afterEach, describe, expect, test } from "bun:test";

import { convertTool } from "../src/convert/convert";
import { parseOutputOptions } from "../src/image/output-options";
import { fixture } from "./fixture";

const output = {
  type: "image/webp",
  quality: 0.8,
  background: "#ffffff",
  forceWebpFallback: false,
} as const;

describe("parseOutputOptions", () => {
  test("reads the four settings", () => {
    expect(parseOutputOptions(output)).toEqual(output);
    expect(parseOutputOptions({ ...output, type: "image/jpeg", background: "#1A2b3C" })).toEqual({
      ...output,
      type: "image/jpeg",
      background: "#1A2b3C",
    });
  });

  test("refuses anything else (fail safe)", () => {
    const refused = [
      undefined,
      null,
      "image/png",
      { ...output, type: "image/avif" },
      { ...output, type: "webp" },
      { ...output, quality: 0 },
      { ...output, quality: 1.5 },
      { ...output, quality: Number.NaN },
      { ...output, quality: "0.8" },
      { ...output, background: "white" },
      { ...output, background: "#fff" },
      { ...output, forceWebpFallback: "yes" },
      { ...output, extra: 1 },
      { type: "image/png", quality: 0.8, background: "#ffffff" },
    ];
    for (const value of refused) expect(parseOutputOptions(value)).toBeUndefined();
  });
});

describe("convertTool", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "createImageBitmap");
  });

  test("refuses bad options and an empty run", async () => {
    const image = await fixture("transparent.png");
    const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
    const progress = () => undefined;
    expect(await convertTool.run([image], { output: { ...output, quality: 2 } }, progress)).toEqual(
      invalid,
    );
    expect(await convertTool.run([image], { output, extra: true }, progress)).toEqual(invalid);
    expect(await convertTool.run([image], {}, progress)).toEqual(invalid);
    expect(await convertTool.run([], { output }, progress)).toEqual(invalid);
  });

  test("inspect refuses a PDF and says when only the first frame is used", async () => {
    const bitmap = { width: 4, height: 4, close: () => undefined };
    Object.defineProperty(globalThis, "createImageBitmap", {
      value: () => Promise.resolve(bitmap),
      configurable: true,
    });
    expect(await convertTool.inspect?.(await fixture("hello.pdf"))).toEqual({
      ok: false,
      error: { kind: "unknown-file-type" },
    });
    expect(await convertTool.inspect?.(await fixture("animated.webp"))).toEqual({
      ok: true,
      info: { pageCount: 1, losses: ["animation"] },
    });
    expect(await convertTool.inspect?.(await fixture("metadata.webp"))).toEqual({
      ok: true,
      info: { pageCount: 1, losses: [] },
    });
  });
});
