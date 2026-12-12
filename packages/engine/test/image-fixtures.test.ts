// The M3 image fixtures (fixtures/README.md) read as what they claim to be with the readers we already
// have. The metadata itself is checked by the tools that remove it (M3 step 6).
import { describe, expect, test } from "bun:test";

import { detectFileType, type FileType } from "../src/file-type";
import { jpegOrientation } from "../src/image/jpeg-metadata";
import { isAnimated } from "../src/image/read-header";
import { fixture } from "./fixture";

const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("M3 image fixtures", () => {
  test("each has the type its name says", async () => {
    const types: [string, FileType][] = [
      ["phone-gps.jpg", "jpeg"],
      ["large-photo.jpg", "jpeg"],
      ["already-small.jpg", "jpeg"],
      ["metadata.png", "png"],
      ["metadata.webp", "webp"],
      ["animated.webp", "webp"],
    ];
    for (const [name, type] of types) {
      expect(detectFileType(await fixture(name))).toEqual({ ok: true, type });
    }
  });

  test("the phone photo is turned (orientation 6) behind its XMP and IPTC segments", async () => {
    const bytes = await fixture("phone-gps.jpg");
    expect(jpegOrientation(bytes)).toBe(6);
    // Every kind of metadata the walker must remove is in the file, and the profile it must keep.
    for (const marker of ["Exif", "http://ns.adobe.com/xap/1.0/", "Photoshop 3.0", "ICC_PROFILE"]) {
      expect(text(bytes)).toContain(marker);
    }
    expect(text(bytes)).toContain("Comment Fixture");
  });

  test("the PNG and WebP carry the metadata chunks the walker removes", async () => {
    const png = text(await fixture("metadata.png"));
    for (const chunk of ["iCCP", "tEXt", "zTXt", "iTXt", "tIME", "eXIf"])
      expect(png).toContain(chunk);
    const webp = text(await fixture("metadata.webp"));
    for (const chunk of ["ICCP", "EXIF", "XMP "]) expect(webp).toContain(chunk);
  });

  test("only animated.webp is animated", async () => {
    expect(isAnimated("webp", await fixture("animated.webp"))).toBe(true);
    expect(isAnimated("webp", await fixture("metadata.webp"))).toBe(false);
  });
});
