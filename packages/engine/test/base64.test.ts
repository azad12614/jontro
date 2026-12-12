// Image to Base64 (M3 step 9, D-112): our encoder against the RFC 4648 test vectors and Node's.
import { expect, test } from "bun:test";

import { dataUrl, toBase64 } from "../src/base64/base64";
import { fixture } from "./fixture";

const text = (value: string) => new TextEncoder().encode(value);

test("toBase64 matches RFC 4648's vectors, each padding case", () => {
  expect(
    ["", "f", "fo", "foo", "foob", "fooba", "foobar"].map((value) => toBase64(text(value))),
  ).toEqual(["", "Zg==", "Zm8=", "Zm9v", "Zm9vYg==", "Zm9vYmE=", "Zm9vYmFy"]);
  expect(toBase64(Uint8Array.of(0xfb, 0xff, 0xbf))).toBe("+/+/");
});

test("toBase64 matches Node's on a real image across many chunks", async () => {
  const photo = await fixture("large-photo.jpg");
  expect(photo.length).toBeGreaterThan(3 * 4096 * 4);
  expect(toBase64(photo)).toBe(Buffer.from(photo).toString("base64"));
});

test("dataUrl names the image's own type", () => {
  expect(dataUrl("png", "AAAA")).toBe("data:image/png;base64,AAAA");
  expect(dataUrl("jpeg", "AAAA")).toBe("data:image/jpeg;base64,AAAA");
});
