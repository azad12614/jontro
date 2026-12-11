import { describe, expect, test } from "bun:test";

import { detectFileType, type FileTypeResult } from "../src/file-type";

async function readFixture(name: string): Promise<Uint8Array> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

const unknown: FileTypeResult = { ok: false, error: { kind: "unknown-file-type" } };

describe("detectFileType", () => {
  test("detects real PDF, WebP, BMP and GIF files", async () => {
    expect(detectFileType(await readFixture("hello.pdf"))).toEqual({ ok: true, type: "pdf" });
    expect(detectFileType(await readFixture("tiny.webp"))).toEqual({ ok: true, type: "webp" });
    expect(detectFileType(await readFixture("tiny.bmp"))).toEqual({ ok: true, type: "bmp" });
    expect(detectFileType(await readFixture("tiny.gif"))).toEqual({ ok: true, type: "gif" });
  });

  test("finds a PDF header after 100 junk bytes, which poppler also reads (D-037)", async () => {
    expect(detectFileType(await readFixture("junk-before-header.pdf"))).toEqual({
      ok: true,
      type: "pdf",
    });
  });

  test("does not look for a PDF header past the first 1024 bytes", () => {
    const late = new Uint8Array(1030);
    late.set(new TextEncoder().encode("%PDF-"), 1020); // ends at byte 1025
    expect(detectFileType(late)).toEqual(unknown);
    const edge = new Uint8Array(1030);
    edge.set(new TextEncoder().encode("%PDF-"), 1019); // ends at byte 1024
    expect(detectFileType(edge)).toEqual({ ok: true, type: "pdf" });
  });

  test("detects PNG and JPEG signatures", () => {
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);
    const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0);
    expect(detectFileType(png)).toEqual({ ok: true, type: "png" });
    expect(detectFileType(jpeg)).toEqual({ ok: true, type: "jpeg" });
  });

  test("an image that contains %PDF- is still an image", () => {
    const png = new Uint8Array(64);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    png.set(new TextEncoder().encode("%PDF-"), 20);
    expect(detectFileType(png)).toEqual({ ok: true, type: "png" });
  });

  test("rejects a RIFF file that is not WebP, and BM with no valid DIB header", () => {
    const wav = new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WAVEfmt ");
    expect(detectFileType(wav)).toEqual(unknown);
    expect(detectFileType(new TextEncoder().encode("BM is not enough on its own"))).toEqual(
      unknown,
    );
  });

  test("rejects unknown and too-short input with a typed error", () => {
    expect(detectFileType(new TextEncoder().encode("hello"))).toEqual(unknown);
    expect(detectFileType(Uint8Array.of(0x25, 0x50))).toEqual(unknown);
    expect(detectFileType(new Uint8Array())).toEqual(unknown);
  });
});
