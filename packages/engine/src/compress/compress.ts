import { PDFArray, type PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef } from "@cantoo/pdf-lib";

import { jpegOrientation } from "../image/jpeg-metadata";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import type { WorkerTool } from "../worker/serve-tool";
import { type Reencode, reencodeJpeg } from "./reencode";

/** Each level: the most pixels an image keeps per inch of its page, and the JPEG quality (D-084). */
const LEVELS = {
  less: { dpi: 200, quality: 0.75 },
  recommended: { dpi: 150, quality: 0.65 },
  extreme: { dpi: 100, quality: 0.5 },
} as const;

type CompressLevel = keyof typeof LEVELS;

/** A cut below this share is not worth a new file: the input comes back unchanged (D-084). */
const MIN_CUT = 0.05;

const name = PDFName.of;

/**
 * Compress PDF (PRD tool 10, D-084). One input. Options: `{ level }`. Output: the PDF with its JPEG
 * images made smaller. Never a bigger file: when it saves under 5%, the output is the input unchanged.
 */
export function compressTool(reencode: Reencode = reencodeJpeg): WorkerTool {
  return {
    name: "compress-pdf",
    async inspect(input) {
      const opened = await openPdf(input);
      if (!opened.ok) return opened;
      // The pages stay as they are; only a digital signature breaks, as the file is rewritten.
      const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
      return { ok: true, info: { pageCount: opened.pdf.getPageCount(), losses } };
    },
    async run(inputs, options, reportProgress) {
      const [input] = inputs;
      const level = parseLevel(options);
      if (input === undefined || inputs.length !== 1 || level === undefined) {
        return { ok: false, error: { kind: "invalid-options" } };
      }
      const opened = await openPdf(input);
      if (!opened.ok) return opened;
      const { pdf } = opened;
      const { dpi, quality } = LEVELS[level];
      // An image never needs more pixels than the largest page holds at this DPI.
      const longestSide = Math.max(
        ...pdf.getPages().map((page) => Math.max(page.getWidth(), page.getHeight())),
      );
      const maxSide = Math.ceil((longestSide / 72) * dpi);
      const objects = pdf.context.enumerateIndirectObjects();
      // A mask must stay gray and keep its exact values: it is never re-encoded.
      const masks = new Set(
        objects.flatMap(([, object]) =>
          object instanceof PDFRawStream
            ? [object.dict.get(name("SMask")), object.dict.get(name("Mask"))].flatMap((mask) =>
                mask instanceof PDFRef ? [mask.tag] : [],
              )
            : [],
        ),
      );
      const images = objects.flatMap(([ref, object]) =>
        object instanceof PDFRawStream && !masks.has(ref.tag) && canReencode(object)
          ? [{ ref, image: object }]
          : [],
      );
      for (const [index, { ref, image }] of images.entries()) {
        const smaller = await reencode(ownBytes(image.contents), maxSide, quality);
        if (smaller !== undefined && smaller.bytes.length < image.contents.length) {
          const dict = image.dict.clone(pdf.context);
          dict.set(name("Width"), PDFNumber.of(smaller.width));
          dict.set(name("Height"), PDFNumber.of(smaller.height));
          dict.set(name("Filter"), name("DCTDecode"));
          dict.delete(name("DecodeParms"));
          // The browser writes colour JPEGs only.
          if (isName(dict, "ColorSpace", "DeviceGray"))
            dict.set(name("ColorSpace"), name("DeviceRGB"));
          pdf.context.assign(ref, PDFRawStream.of(dict, smaller.bytes));
        }
        reportProgress((index + 1) / (images.length + 1));
      }
      const output = ownBytes(await pdf.save());
      const worthIt = output.length <= input.length * (1 - MIN_CUT);
      return { ok: true, outputs: [worthIt ? output : ownBytes(input)] };
    },
  };
}

/**
 * Only plain 8-bit JPEGs in gray, RGB or a 3-channel ICC space. Skipped: CMYK (browsers decode it
 * unevenly), a /Decode array or a colour key mask (they need the exact old values), and an EXIF
 * orientation (a PDF reader ignores it; the browser would turn the pixels).
 */
function canReencode(image: PDFRawStream): boolean {
  const { dict } = image;
  if (!isName(dict, "Subtype", "Image")) return false;
  const filter = dict.lookup(name("Filter"));
  const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
  if (single !== name("DCTDecode")) return false;
  if (dict.lookupMaybe(name("BitsPerComponent"), PDFNumber)?.asNumber() !== 8) return false;
  if (dict.has(name("Decode")) || dict.lookup(name("Mask")) instanceof PDFArray) return false;
  const space = dict.lookup(name("ColorSpace"));
  const threeChannelIcc =
    space instanceof PDFArray &&
    space.lookup(0) === name("ICCBased") &&
    space.lookupMaybe(1, PDFRawStream)?.dict.lookupMaybe(name("N"), PDFNumber)?.asNumber() === 3;
  const plain = space === name("DeviceRGB") || space === name("DeviceGray");
  return (plain || threeChannelIcc) && jpegOrientation(image.contents) === 1;
}

function isName(dict: PDFDict, key: string, value: string): boolean {
  return dict.lookup(name(key)) === name(value);
}

function parseLevel(options: unknown): CompressLevel | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  if (!("level" in options)) return undefined;
  const { level } = options;
  return level === "less" || level === "recommended" || level === "extreme" ? level : undefined;
}
