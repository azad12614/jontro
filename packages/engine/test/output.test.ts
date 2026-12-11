import { describe, expect, test } from "bun:test";
import { unzipSync } from "fflate";

import { outputName, safeFileName, uniqueNames } from "../src/output/file-names";
import { preferSmaller } from "../src/output/prefer-smaller";
import { zipFiles } from "../src/output/zip";

describe("outputName", () => {
  test("adds the suffix before the extension", () => {
    expect(outputName("scan.jpg", "compressed")).toBe("scan-compressed.jpg");
    expect(outputName("report.final.pdf", "unlocked")).toBe("report.final-unlocked.pdf");
  });

  test("can change the extension", () => {
    expect(outputName("photo.png", "converted", "webp")).toBe("photo-converted.webp");
  });

  test("handles names with no extension or a leading dot", () => {
    expect(outputName("README", "reversed")).toBe("README-reversed");
    expect(outputName(".bashrc", "reversed")).toBe(".bashrc-reversed");
  });

  test("keeps non-Latin names", () => {
    expect(outputName("রসিদ.pdf", "merged")).toBe("রসিদ-merged.pdf");
  });
});

describe("safeFileName", () => {
  test("removes folder separators so a ZIP cannot write outside its folder", () => {
    expect(safeFileName("../../etc/passwd")).toBe(".._.._etc_passwd");
    expect(safeFileName("a\\b.txt")).toBe("a_b.txt");
  });

  test("normalizes to NFC, drops control characters, and is never empty", () => {
    expect(safeFileName("café.jpg")).toBe("café.jpg");
    expect(safeFileName("a\u0000b.txt")).toBe("ab.txt");
    expect(safeFileName("   ")).toBe("file");
    expect(safeFileName("..")).toBe("file");
  });
});

describe("uniqueNames", () => {
  test("numbers repeats from 2, in order", () => {
    expect(uniqueNames(["scan.jpg", "scan.jpg", "scan.jpg"])).toEqual([
      "scan.jpg",
      "scan-2.jpg",
      "scan-3.jpg",
    ]);
  });

  test("treats names that differ only in case as the same", () => {
    expect(uniqueNames(["Scan.JPG", "scan.jpg"])).toEqual(["Scan.JPG", "scan-2.jpg"]);
  });

  test("skips a number that another file already uses", () => {
    expect(uniqueNames(["a.txt", "a-2.txt", "a.txt"])).toEqual(["a.txt", "a-2.txt", "a-3.txt"]);
  });

  test("sees NFC and NFD forms of one name as the same", () => {
    expect(uniqueNames(["café.jpg", "café.jpg"])).toEqual(["café.jpg", "café-2.jpg"]);
  });
});

describe("preferSmaller", () => {
  const original = Uint8Array.from([1, 2, 3]);

  test("keeps a smaller output", () => {
    const output = Uint8Array.from([1, 2]);
    expect(preferSmaller(original, output)).toEqual({ kept: "output", bytes: output });
  });

  test("keeps the original when the output is the same size or bigger", () => {
    expect(preferSmaller(original, Uint8Array.from([9, 9, 9]))).toEqual({
      kept: "original",
      bytes: original,
    });
    expect(preferSmaller(original, Uint8Array.from([9, 9, 9, 9]))).toEqual({
      kept: "original",
      bytes: original,
    });
  });
});

describe("zipFiles", () => {
  const text = (value: string) => new TextEncoder().encode(value);

  test("packs files under unique names that unzip back to the same bytes", () => {
    const zip = zipFiles([
      { name: "scan.jpg", bytes: text("one") },
      { name: "scan.jpg", bytes: text("two") },
      { name: "__proto__", bytes: text("three") },
    ]);
    const unpacked = unzipSync(zip);
    // "__proto__" would crash fflate, so it is renamed.
    expect(Object.keys(unpacked)).toEqual(["scan.jpg", "scan-2.jpg", "_proto_"]);
    expect(new TextDecoder().decode(unpacked["scan-2.jpg"])).toBe("two");
  });

  test("marks a non-Latin name as UTF-8 (flag bit 11) and stores its UTF-8 bytes", () => {
    const zip = zipFiles([{ name: "রসিদ.pdf", bytes: text("x") }]);
    // Local file header: general purpose flags at offset 6, name length at 26, the name at 30.
    const view = new DataView(zip.buffer, zip.byteOffset);
    expect(view.getUint16(6, true) & 0x0800).toBe(0x0800);
    const nameLength = view.getUint16(26, true);
    expect(new TextDecoder().decode(zip.subarray(30, 30 + nameLength))).toBe("রসিদ.pdf");
    expect(Object.keys(unzipSync(zip))).toEqual(["রসিদ.pdf"]);
  });
});
