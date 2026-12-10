import { describe, expect, test } from "bun:test";

import { detectFileType, type FileTypeResult } from "../src/file-type";

async function readFixture(name: string): Promise<Uint8Array> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

describe("detectFileType", () => {
  test("detects a real PDF file", async () => {
    expect(detectFileType(await readFixture("hello.pdf"))).toEqual({ ok: true, type: "pdf" });
  });

  test("detects PNG and JPEG signatures", () => {
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);
    const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0);
    expect(detectFileType(png)).toEqual({ ok: true, type: "png" });
    expect(detectFileType(jpeg)).toEqual({ ok: true, type: "jpeg" });
  });

  test("rejects unknown and too-short input with a typed error", () => {
    const unknown: FileTypeResult = { ok: false, error: { kind: "unknown-file-type" } };
    expect(detectFileType(new TextEncoder().encode("hello"))).toEqual(unknown);
    expect(detectFileType(Uint8Array.of(0x25, 0x50))).toEqual(unknown);
    expect(detectFileType(new Uint8Array())).toEqual(unknown);
  });
});
