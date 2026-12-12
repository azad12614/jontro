// decodeImage (M3 step 3). Bun has no createImageBitmap, so a fake stands in for the browser's decoder;
// real decoding is proven in the browser tests of the tools that use it.
import { afterEach, describe, expect, test } from "bun:test";

import { decodeImage } from "../src/image/decode";
import { fixture } from "./fixture";

class FakeBitmap implements ImageBitmap {
  readonly width = 2;
  readonly height = 2;
  close(): void {
    // Nothing to free.
  }
}

/** Puts a fake decoder in place of the browser's: it decodes everything, or fails on everything. */
function fakeDecoder(works: boolean): void {
  const decode = () =>
    works ? Promise.resolve(new FakeBitmap()) : Promise.reject(new Error("bad"));
  Object.defineProperty(globalThis, "createImageBitmap", { value: decode, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "createImageBitmap");
});

describe("decodeImage", () => {
  test("decodes an image and says what type it is and whether it is animated", async () => {
    fakeDecoder(true);
    const still = await decodeImage(await fixture("metadata.webp"));
    expect(still.ok && [still.type, still.animated]).toEqual(["webp", false]);
    const moving = await decodeImage(await fixture("animated.webp"));
    expect(moving.ok && [moving.type, moving.animated]).toEqual(["webp", true]);
    const photo = await decodeImage(await fixture("phone-gps.jpg"));
    expect(photo.ok && photo.type).toBe("jpeg");
  });

  test("refuses a PDF and an unknown file before decoding", async () => {
    fakeDecoder(true);
    const refused = { ok: false, error: { kind: "unknown-file-type" } } as const;
    expect(await decodeImage(await fixture("hello.pdf"))).toEqual(refused);
    expect(await decodeImage(Uint8Array.of(1, 2, 3, 4))).toEqual(refused);
  });

  test("a file the browser cannot decode is a broken image", async () => {
    fakeDecoder(false);
    expect(await decodeImage(await fixture("phone-gps.jpg"))).toEqual({
      ok: false,
      error: { kind: "broken-image" },
    });
  });
});
