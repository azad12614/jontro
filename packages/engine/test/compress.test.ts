import { expect, test } from "bun:test";
import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRawStream } from "@cantoo/pdf-lib";
import { compressTool } from "../src/compress/compress";
import type { DecodedJpx, JpxDecoder } from "../src/compress/compress";
import { strongCompress } from "../src/compress/strong";
import type { Reencode, ReencodeFlate, ReencodeJpx } from "../src/compress/reencode";
import { openPdfjs } from "../src/pdf/pdfjs";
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

/** A stand-in for fflate + canvas: returns `share` of the stream's bytes. */
function fakeReencodeFlate(share: number) {
  const calls: { maxSide: number; quality: number }[] = [];
  const reencode: ReencodeFlate = async (image, maxSide, quality) => {
    calls.push({ maxSide, quality });
    const width = image.dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? maxSide;
    const height = image.dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ?? maxSide;
    const size = Math.max(1, Math.round(image.contents.length * share));
    return Promise.resolve({ bytes: new Uint8Array(size), width, height });
  };
  return { reencode, calls };
}

async function compress(name: string, reencode: Reencode, level = "medium") {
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

/** The filters of every image stream, for example "/DCTDecode". */
function imageFilters(pdf: PDFDocument): string[] {
  return pdf.context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream &&
      object.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image")
        ? [String(object.dict.lookup(PDFName.of("Filter")))]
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
  const high = fakeReencode(0.5);
  await compress("scanned.pdf", high.reencode, "high");
  expect(high.calls[0]).toEqual({ maxSide: 2573, quality: 0.8 });
  const low = fakeReencode(0.5);
  await compress("scanned.pdf", low.reencode, "low");
  expect(low.calls[0]).toEqual({ maxSide: 842, quality: 0.5 });
});

test("target size picks the highest quality that fits and keeps the best attempt", async () => {
  const input = await fixture("scanned.pdf");
  const makeFake = () => {
    const calls: { quality: number; maxSide: number }[] = [];
    const reencode: Reencode = (jpeg, maxSide, quality) => {
      calls.push({ quality, maxSide });
      const bytes = Math.round(jpeg.length * (0.2 + quality * 0.8)) + 100;
      return Promise.resolve({ bytes: new Uint8Array(bytes), width: maxSide, height: maxSide });
    };
    return { calls, reencode };
  };

  const top = makeFake();
  const topResult = await compressTool(top.reencode).run(
    [input],
    { level: "medium", targetBytes: 1_000_000_000 },
    () => undefined,
  );
  if (!topResult.ok) throw new Error(topResult.error.kind);
  const [topBytes] = topResult.outputs;
  if (topBytes === undefined) throw new Error("no output");

  const floor = makeFake();
  const floorResult = await compressTool(floor.reencode).run(
    [input],
    { level: "medium", targetBytes: 1000 },
    () => undefined,
  );
  if (!floorResult.ok) throw new Error(floorResult.error.kind);
  const [floorBytes] = floorResult.outputs;
  if (floorBytes === undefined) throw new Error("no output");

  const target = Math.floor((topBytes.byteLength + floorBytes.byteLength) / 2);
  const search = makeFake();
  const result = await compressTool(search.reencode).run(
    [input],
    { level: "medium", targetBytes: target },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");
  expect(output.byteLength).toBeLessThanOrEqual(target);
  expect(output.byteLength).toBeGreaterThan(floorBytes.byteLength);
  expect(search.calls.some((call) => call.quality > 0.5 && call.quality < 0.65)).toBe(true);
});

test("under a 5% cut, the input comes back unchanged", async () => {
  // No image shrinks; the plain resave alone saves 0.1% of the scan.
  const { input, output } = await compress("scanned.pdf", fakeReencode(1.5).reencode);
  expect(output).toEqual(input);
  const small = await compress("form.pdf", fakeReencode(0.5).reencode);
  expect(small.output).toEqual(small.input);
});

test("a JPEG 2000 image that cannot be decoded is left alone", async () => {
  const calls: unknown[] = [];
  const reencodeJpx: ReencodeJpx = (...args) => {
    calls.push(args);
    return Promise.resolve(undefined);
  };
  const tool = compressTool(
    fakeReencode(0.5).reencode,
    fakeReencodeFlate(0.5).reencode,
    reencodeJpx,
    () => Promise.resolve(new Map()),
  );
  const input = await fixture("jpx-rgb.pdf");
  const result = await tool.run([input], { level: "medium" }, () => undefined);
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");

  expect(calls).toHaveLength(0);
  // The JPEG 2000 image is still a JPEG 2000: nothing was converted.
  const outPdf = await PDFDocument.load(output, { updateMetadata: false });
  const filters = outPdf.context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream &&
      object.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image")
        ? [String(object.dict.lookup(PDFName.of("Filter")))]
        : [],
    );
  expect(filters).toContain("/JPXDecode");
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
  await compressTool(reencode).run([input], { level: "medium" }, () => undefined);
  expect(calls).toHaveLength(1);
});

test("a protected PDF and unknown options are refused", async () => {
  const run = async (name: string, options: unknown) => {
    const tool = compressTool(fakeReencode(0.5).reencode);
    const result = await tool.run([await fixture(name)], options, () => undefined);
    return result.ok ? "ok" : result.error.kind;
  };
  expect(await run("restricted.pdf", { level: "medium" })).toBe("protected-pdf");
  expect(await run("hello.pdf", { level: "max" })).toBe("invalid-options");
  expect(await run("hello.pdf", {})).toBe("invalid-options");
  expect(await run("hello.pdf", { level: "medium", strong: "yes" })).toBe("invalid-options");
});

test("a Flate (PNG) image is re-encoded as JPEG when smaller", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage([600, 800]);
  const png = await fixture("metadata.png");
  await pdf.embedPng(png);
  const input = await pdf.save();

  const { reencode: reencodeFlate, calls } = fakeReencodeFlate(0.3);
  const result = await compressTool(fakeReencode(0.5).reencode, reencodeFlate).run(
    [input],
    { level: "medium" },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");

  expect(calls).toHaveLength(1);

  const outPdf = await PDFDocument.load(output, { updateMetadata: false });
  const jpegImages = outPdf.context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream &&
      object.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image") &&
      object.dict.lookup(PDFName.of("Filter")) === PDFName.of("DCTDecode")
        ? [object]
        : [],
    );
  expect(jpegImages.length).toBeGreaterThan(0);
});

test("a Flate image that does not shrink leaves the input unchanged", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage([600, 800]);
  const png = await fixture("metadata.png");
  await pdf.embedPng(png);
  const input = await pdf.save();

  const { reencode: reencodeFlate, calls } = fakeReencodeFlate(1.5);
  const result = await compressTool(fakeReencode(0.5).reencode, reencodeFlate).run(
    [input],
    { level: "medium" },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");

  expect(calls).toHaveLength(1);
  expect(output).toEqual(input);
});

/** Stands in for PDF.js decoding a JPEG 2000 image: flat RGBA pixels, keyed by image ref tag. */
function fakeJpxDecoder(): JpxDecoder {
  return (pdf) => {
    const decoded = new Map<string, DecodedJpx>();
    for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const filter = object.dict.lookup(PDFName.of("Filter"));
      const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
      if (single !== PDFName.of("JPXDecode")) continue;
      const width = object.dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? 0;
      const height = object.dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ?? 0;
      if (width === 0 || height === 0) continue;
      const rgba = new Uint8Array(width * height * 4);
      rgba.fill(128);
      decoded.set(ref.tag, { data: rgba, width, height });
    }
    return Promise.resolve(decoded);
  };
}

test("a JPEG 2000 image is converted to JPEG when it can be decoded", async () => {
  const input = await fixture("jpx-rgb.pdf");
  const calls: { width: number; height: number; maxSide: number; quality: number }[] = [];
  // A stand-in for the browser encoder: a small JPEG-sized blob, smaller than the JPX stream.
  const reencodeJpx: ReencodeJpx = (data, width, height, maxSide, quality) => {
    calls.push({ width, height, maxSide, quality });
    const bytes = new Uint8Array(Math.min(64, Math.max(1, data.length >> 2)));
    return Promise.resolve({ bytes, width, height });
  };
  const tool = compressTool(
    fakeReencode(1).reencode,
    fakeReencodeFlate(1).reencode,
    reencodeJpx,
    fakeJpxDecoder(),
  );
  const result = await tool.run([input], { level: "medium" }, () => undefined);
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");

  // The JPX was decoded and handed to the JPEG encoder once, at the level's settings.
  expect(calls).toHaveLength(1);
  expect(calls[0]?.width).toBe(32);
  expect(calls[0]?.height).toBe(32);
  expect(calls[0]?.quality).toBe(0.65);

  // The stream is now a JPEG, not a JPEG 2000.
  const outPdf = await PDFDocument.load(output, { updateMetadata: false });
  const filters = outPdf.context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream &&
      object.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image")
        ? [String(object.dict.lookup(PDFName.of("Filter")))]
        : [],
    );
  expect(filters).toContain("/DCTDecode");
  expect(filters).not.toContain("/JPXDecode");
});

test("grayscale is passed to the encoder and the pictures are replaced", async () => {
  const input = await fixture("scanned.pdf");
  const makeTool = (seen: boolean[]) =>
    compressTool((jpeg, maxSide, _quality, grayscale = false) => {
      seen.push(grayscale);
      const bytes = new Uint8Array(Math.max(1, jpeg.length >> 2));
      return Promise.resolve({ bytes, width: maxSide, height: maxSide });
    });

  const seenOn: boolean[] = [];
  const on = await makeTool(seenOn).run(
    [input],
    { level: "medium", grayscale: true },
    () => undefined,
  );
  if (!on.ok) throw new Error(on.error.kind);
  expect(seenOn.length).toBeGreaterThan(0);
  expect(seenOn.every((value) => value)).toBe(true);
  const onOutput = on.outputs[0];
  if (onOutput === undefined) throw new Error("no output");
  expect(onOutput.length).toBeLessThan(input.length);

  const seenOff: boolean[] = [];
  const off = await makeTool(seenOff).run(
    [input],
    { level: "medium", grayscale: false },
    () => undefined,
  );
  if (!off.ok) throw new Error(off.error.kind);
  expect(seenOff.every((value) => !value)).toBe(true);
});

test("a non-boolean grayscale option is refused", async () => {
  const tool = compressTool(fakeReencode(0.5).reencode);
  const result = await tool.run(
    [await fixture("hello.pdf")],
    { level: "medium", grayscale: "yes" },
    () => undefined,
  );
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.kind).toBe("invalid-options");
});

test("strong mode rebuilds a text PDF as one image per page", async () => {
  const input = await fixture("hello.pdf");
  const jpeg = await fixture("already-small.jpg");
  const calls: number[] = [];
  const tool = compressTool(
    fakeReencode(0.5).reencode,
    fakeReencodeFlate(0.5).reencode,
    () => Promise.resolve(undefined),
    () => Promise.resolve(new Map()),
    () => {
      calls.push(1);
      return Promise.resolve(jpeg);
    },
  );
  const result = await tool.run(
    [input],
    { level: "medium", grayscale: false, strong: true },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");

  expect(calls).toHaveLength(1);
  expect(output).not.toEqual(input);
  const pdf = await PDFDocument.load(output, { updateMetadata: false });
  expect(pdf.getPageCount()).toBe(1);
  expect(imageFilters(pdf)).toEqual(["/DCTDecode"]);
});

test("strong mode passes grayscale to the page renderer", async () => {
  const input = await fixture("hello.pdf");
  const jpeg = await fixture("already-small.jpg");
  const seen: boolean[] = [];
  const tool = compressTool(
    fakeReencode(0.5).reencode,
    fakeReencodeFlate(0.5).reencode,
    () => Promise.resolve(undefined),
    () => Promise.resolve(new Map()),
    (_pdf, _page, _scale, grayscale) => {
      seen.push(grayscale);
      return Promise.resolve(jpeg);
    },
  );
  const result = await tool.run(
    [input],
    { level: "medium", grayscale: true, strong: true },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  expect(seen).toEqual([true]);
});

test("strong mode sizes each rebuilt page from the rotated PDF.js page", async () => {
  const input = await fixture("hello.pdf");
  const jpeg = await fixture("already-small.jpg");
  // PDF.js takes the bytes and detaches them, so the viewport check opens a copy.
  const opened = await openPdfjs(input.slice());
  if (!opened.ok) throw new Error(opened.error.kind);
  try {
    const result = await strongCompress(
      input,
      150,
      false,
      () => undefined,
      () => Promise.resolve(jpeg),
    );
    if (!result.ok) throw new Error(result.error.kind);
    const pdf = await PDFDocument.load(result.bytes, { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(1);
    const page = pdf.getPage(0);
    const pdfjsPage = await opened.document.pdf.getPage(1);
    const viewport = pdfjsPage.getViewport({ scale: 1, rotation: pdfjsPage.rotate });
    expect(page.getWidth()).toBeCloseTo(viewport.width, 5);
    expect(page.getHeight()).toBeCloseTo(viewport.height, 5);
  } finally {
    await opened.document.close();
  }
});

test("strong mode refuses a protected PDF", async () => {
  const input = await fixture("restricted.pdf");
  const result = await strongCompress(input, 150, false, () => undefined);
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.kind).toBe("protected-pdf");
});
