// The metadata walkers (M3 step 6, TECH.md spike learning 4): what they find in the fixtures, and
// that the cleaned file has none of it, the same image bytes, its profile and its orientation.
import { describe, expect, test } from "bun:test";

import { ascii, concat, crc32 } from "../src/image/bytes";
import { orientationOnlyExif, readExif } from "../src/image/exif";
import { readJpegMetadata, removeJpegMetadata } from "../src/image/jpeg-metadata";
import { readPngMetadata, removePngMetadata } from "../src/image/png-metadata";
import { readWebpMetadata, removeWebpMetadata } from "../src/image/webp-metadata";
import { fixture } from "./fixture";

const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

const FIXTURE_ROWS = [
  ["GPS position", "51.47722° N, 0.00139° W"],
  ["Camera", "Jontro Test Fixture Cam"],
  ["Date taken", "2026-01-02 03:04:05"],
  ["Software", "Fixture Software"],
] as const;

/** Every private value the fixtures carry (fixtures/README.md). */
const PRIVATE = [
  "Jontro Test",
  "Fixture Cam",
  "Fixture Software",
  "Xmp Fixture Author",
  "Iptc Fixture Author",
  "Comment Fixture",
  "Png Fixture Author",
];

/** The bytes from the first occurrence of `marker` to the end: the image data a walker must copy. */
function from(bytes: Uint8Array, marker: string): Uint8Array {
  return bytes.subarray(text(bytes).indexOf(marker));
}

test("the orientation-only EXIF reads back as one field", () => {
  expect(readExif(orientationOnlyExif(6))).toEqual({ orientation: 6, rows: [], fieldCount: 1 });
  expect(readExif(concat([ascii("Exif\0\0"), orientationOnlyExif(3)]))?.orientation).toBe(3);
  expect(readExif(ascii("not a tiff block"))).toBeUndefined();
});

describe("JPEG", () => {
  test("finds the EXIF fields, XMP, IPTC, the comment and the profile", async () => {
    expect(readJpegMetadata(await fixture("phone-gps.jpg"))).toEqual({
      exif: { orientation: 6, rows: FIXTURE_ROWS, fieldCount: 11 },
      xmp: true,
      iptc: true,
      comment: "Comment Fixture",
      otherApps: 0,
      trailing: false,
      profile: true,
    });
  });

  test("removes it all, keeps the profile, the orientation and every image byte", async () => {
    const original = await fixture("phone-gps.jpg");
    const cleaned = removeJpegMetadata(original);
    if (cleaned === undefined) throw new Error("not cleaned");
    for (const value of [...PRIVATE, "http://ns.adobe.com", "Photoshop 3.0"]) {
      expect(text(cleaned)).not.toContain(value);
    }
    expect(text(cleaned)).toContain("ICC_PROFILE");
    expect(readJpegMetadata(cleaned)?.exif).toEqual({ orientation: 6, rows: [], fieldCount: 1 });
    // From the start of scan (0xFF 0xDA) on, the bytes are the original's.
    expect(from(cleaned, "ÿÚ")).toEqual(from(original, "ÿÚ"));
  });

  test("drops data after the end of the image", async () => {
    const original = await fixture("orientation-6.jpg");
    const withTail = concat([original, ascii("SECOND PICTURE Exif")]);
    expect(readJpegMetadata(withTail)?.trailing).toBe(true);
    expect(removeJpegMetadata(withTail)).toEqual(removeJpegMetadata(original));
  });

  test("refuses what does not parse", () => {
    expect(readJpegMetadata(ascii("not a jpeg"))).toBeUndefined();
    expect(
      removeJpegMetadata(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])),
    ).toBeUndefined();
  });
});

describe("PNG", () => {
  test("finds the EXIF fields, the text notes, the saved time and the profile", async () => {
    expect(readPngMetadata(await fixture("metadata.png"))).toEqual({
      exif: { orientation: 1, rows: FIXTURE_ROWS, fieldCount: 11 },
      textKeys: ["Author", "Description", "Title"],
      savedTime: "2026-01-02 03:04:05",
      otherChunks: 0,
      profile: true,
    });
  });

  test("removes it all, tIME too, and keeps the profile and the image data", async () => {
    const original = await fixture("metadata.png");
    const cleaned = removePngMetadata(original);
    if (cleaned === undefined) throw new Error("not cleaned");
    for (const chunk of ["eXIf", "tEXt", "zTXt", "iTXt", "tIME", ...PRIVATE]) {
      expect(text(cleaned)).not.toContain(chunk);
    }
    expect(text(cleaned)).toContain("iCCP");
    expect(from(cleaned, "IDAT")).toEqual(from(original, "IDAT"));
  });

  test("a turned PNG keeps its orientation in a new eXIf chunk with a valid CRC", async () => {
    const plain = await fixture("transparent.png");
    const turned = insertChunk(plain, "eXIf", concat([orientationOnlyExif(6)]));
    const cleaned = removePngMetadata(turned);
    if (cleaned === undefined) throw new Error("not cleaned");
    expect(readPngMetadata(cleaned)?.exif?.orientation).toBe(6);
    expect(chunkCrcsValid(cleaned)).toBe(true);
    expect(removePngMetadata(plain)).toEqual(plain);
  });

  test("refuses what does not parse", async () => {
    const png = await fixture("transparent.png");
    expect(readPngMetadata(png.subarray(0, png.length - 12))).toBeUndefined();
  });
});

describe("WebP", () => {
  test("finds the EXIF fields, XMP and the profile", async () => {
    expect(readWebpMetadata(await fixture("metadata.webp"))).toEqual({
      exif: { orientation: 1, rows: FIXTURE_ROWS, fieldCount: 11 },
      xmp: true,
      otherChunks: 0,
      profile: true,
    });
  });

  test("removes it all, clears the flags, fixes the size, keeps the image data", async () => {
    const original = await fixture("metadata.webp");
    const cleaned = removeWebpMetadata(original);
    if (cleaned === undefined) throw new Error("not cleaned");
    for (const value of ["EXIF", "XMP ", ...PRIVATE]) expect(text(cleaned)).not.toContain(value);
    expect(text(cleaned)).toContain("ICCP");
    const view = new DataView(cleaned.buffer);
    expect(view.getUint32(4, true)).toBe(cleaned.length - 8);
    expect((cleaned[20] ?? 0) & 0x0c).toBe(0); // VP8X flags: no EXIF, no XMP.
    expect(from(cleaned, "VP8 ")).toEqual(
      from(original, "VP8 ").subarray(0, from(cleaned, "VP8 ").length),
    );
  });

  test("a simple WebP has nothing to remove, and junk is refused", async () => {
    const simple = await fixture("tiny.webp");
    expect(readWebpMetadata(simple)).toEqual({
      exif: undefined,
      xmp: false,
      otherChunks: 0,
      profile: false,
    });
    expect(removeWebpMetadata(simple)).toEqual(simple);
    expect(readWebpMetadata(ascii("RIFFÿÿÿÿWEBP"))).toBeUndefined();
  });
});

/** The PNG with a new chunk right after IHDR. */
function insertChunk(png: Uint8Array, type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(ascii(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  const afterIhdr = 8 + 25;
  return concat([png.subarray(0, afterIhdr), chunk, png.subarray(afterIhdr)]);
}

function chunkCrcsValid(png: Uint8Array): boolean {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let offset = 8; offset < png.length;) {
    const length = view.getUint32(offset);
    const stored = view.getUint32(offset + 8 + length);
    if (crc32(png.subarray(offset + 4, offset + 8 + length)) !== stored) return false;
    offset += 12 + length;
  }
  return true;
}
