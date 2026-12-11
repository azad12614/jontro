import { expect, test } from "bun:test";

import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from "@cantoo/pdf-lib";

import { compressTool } from "../src/compress/compress";
import type { Reencode } from "../src/compress/reencode";
import { fixture } from "./fixture";

/** A stand-in for the browser: returns `share` of the bytes, at the most `maxSide` pixels. */
function fakeReencode(share: number) {
  const calls: { maxSide: number; quality: number }[] = [];
  const reencode: Reencode = (jpeg, maxSide, quality) => {
    calls.push({ maxSide, quality });
    const size = Math.max(1, Math.round(jpeg.length * share));
    return Promise.resolve({ bytes: new Uint8Array(size), width: maxSide, height: maxSide });
  };
  return { reencode, calls };
}

async function compress(name: string, reencode: Reencode, level = "recommended") {
  const input = await fixture(name);
  const result = await compressTool(reencode).run([input], { level }, () => undefined);
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");
  return { input, output };
}

function imageWidths(pdf: PDFDocument): number[] {
  return pdf.context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream &&
      object.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image")
        ? [object.dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? 0]
        : [],
    );
}

test("every JPEG of the scan is re-encoded, capped by the page size at the level's DPI", async () => {
  const { reencode, calls } = fakeReencode(0.3);
  const { input, output } = await compress("scanned.pdf", reencode);
  // A4 is 842pt tall: at 150 DPI that is 1754.2 pixels, rounded up.
  expect(calls).toEqual(Array.from({ length: 4 }, () => ({ maxSide: 1755, quality: 0.65 })));
  expect(output.length).toBeLessThan(input.length * 0.4);
  const pdf = await PDFDocument.load(output, { updateMetadata: false });
  expect(imageWidths(pdf)).toEqual([1755, 1755, 1755, 1755]);
});

test("each level sets its own DPI and quality", async () => {
  const less = fakeReencode(0.5);
  await compress("scanned.pdf", less.reencode, "less");
  expect(less.calls[0]).toEqual({ maxSide: 2339, quality: 0.75 });
  const extreme = fakeReencode(0.5);
  await compress("scanned.pdf", extreme.reencode, "extreme");
  expect(extreme.calls[0]).toEqual({ maxSide: 1170, quality: 0.5 });
});

test("under a 5% cut, the input comes back unchanged", async () => {
  // No image shrinks; the plain resave alone saves 0.1% of the scan.
  const { input, output } = await compress("scanned.pdf", fakeReencode(1.5).reencode);
  expect(output).toEqual(input);
  const small = await compress("form.pdf", fakeReencode(0.5).reencode);
  expect(small.output).toEqual(small.input);
});

test("only plain JPEGs are touched: a JPEG 2000 image is left alone", async () => {
  const { reencode, calls } = fakeReencode(0.5);
  await compress("jpx-image.pdf", reencode);
  expect(calls).toEqual([]);
});

test("a JPEG used as a soft mask is never re-encoded: it must stay gray", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const jpeg = (space: string, extra: Record<string, unknown> = {}) =>
    pdf.context.register(
      pdf.context.stream(new Uint8Array(4000), {
        Type: "XObject",
        Subtype: "Image",
        Filter: "DCTDecode",
        ColorSpace: space,
        BitsPerComponent: 8,
        Width: 4000,
        Height: 4000,
        ...extra,
      }),
    );
  jpeg("DeviceRGB", { SMask: jpeg("DeviceGray") });
  const input = await pdf.save({ useObjectStreams: false });
  const { reencode, calls } = fakeReencode(0.1);
  await compressTool(reencode).run([input], { level: "recommended" }, () => undefined);
  expect(calls).toHaveLength(1);
});

test("a protected PDF and unknown options are refused", async () => {
  const run = async (name: string, options: unknown) => {
    const tool = compressTool(fakeReencode(0.5).reencode);
    const result = await tool.run([await fixture(name)], options, () => undefined);
    return result.ok ? "ok" : result.error.kind;
  };
  expect(await run("restricted.pdf", { level: "recommended" })).toBe("protected-pdf");
  expect(await run("hello.pdf", { level: "max" })).toBe("invalid-options");
  expect(await run("hello.pdf", {})).toBe("invalid-options");
});
