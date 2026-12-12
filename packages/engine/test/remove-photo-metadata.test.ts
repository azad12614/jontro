// Remove photo metadata (M3 step 6): the rows the page shows before the run, the run, and refusals.
// The walkers themselves are tested in image-metadata.test.ts.
import { expect, test } from "bun:test";

import { removePhotoMetadataTool as tool } from "../src/remove-photo-metadata/remove-photo-metadata";
import { fixture } from "./fixture";

const progress = () => undefined;

test("inspect shows what is found, and what is kept", async () => {
  expect(await tool.inspect?.(await fixture("phone-gps.jpg"))).toEqual({
    ok: true,
    info: {
      pageCount: 1,
      losses: [],
      hiddenData: [
        ["GPS position", "51.47722° N, 0.00139° W"],
        ["Camera", "Jontro Test Fixture Cam"],
        ["Date taken", "2026-01-02 03:04:05"],
        ["Software", "Fixture Software"],
        ["EXIF data", "11 fields"],
        ["XMP data", "Yes"],
        ["IPTC data", "Yes"],
        ["Comment", "Comment Fixture"],
        ["Colour profile", "Kept"],
        ["Orientation", "Kept"],
      ],
    },
  });
  const png = await tool.inspect?.(await fixture("metadata.png"));
  expect(png?.ok ? png.info.hiddenData?.slice(-3) : undefined).toEqual([
    ["Text notes", "Author, Description, Title"],
    ["Saved time", "2026-01-02 03:04:05"],
    ["Colour profile", "Kept"],
  ]);
  const plain = await tool.inspect?.(await fixture("tiny.webp"));
  expect(plain?.ok ? plain.info.hiddenData : undefined).toEqual([["Metadata", "None found"]]);
});

test("a run cleans each image in order", async () => {
  const inputs = [await fixture("phone-gps.jpg"), await fixture("metadata.webp")];
  const result = await tool.run(inputs, {}, progress);
  if (!result.ok) throw new Error(result.error.kind);
  expect(result.outputs).toHaveLength(2);
  for (const output of result.outputs) {
    expect(new TextDecoder("latin1").decode(output)).not.toContain("Fixture Cam");
  }
  const again = await tool.inspect?.(result.outputs[0] ?? new Uint8Array());
  expect(again?.ok ? again.info.hiddenData : undefined).toEqual([
    ["EXIF data", "1 field"],
    ["Colour profile", "Kept"],
    ["Orientation", "Kept"],
  ]);
});

test("refuses other files, damaged images and any option (fail safe)", async () => {
  const jpeg = await fixture("phone-gps.jpg");
  for (const name of ["tiny.gif", "tiny.bmp", "hello.pdf"]) {
    const file = await fixture(name);
    expect(await tool.inspect?.(file)).toEqual({ ok: false, error: { kind: "unknown-file-type" } });
    expect(await tool.run([file], {}, progress)).toEqual({
      ok: false,
      error: { kind: "unknown-file-type" },
    });
  }
  const cut = jpeg.slice(0, 40);
  expect(await tool.run([cut], {}, progress)).toEqual({
    ok: false,
    error: { kind: "broken-image" },
  });
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  expect(await tool.run([jpeg], { keepGps: true }, progress)).toEqual(invalid);
  expect(await tool.run([jpeg], undefined, progress)).toEqual(invalid);
  expect(await tool.run([], {}, progress)).toEqual(invalid);
});
