import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
} from "@cantoo/pdf-lib";

import { jpegOrientation } from "../image/jpeg-metadata";
import { OPS } from "pdfjs-dist";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { computeImageMaxPlaced } from "../pdf/image-placements";
import { openPdfjs } from "../pdf/pdfjs";
import {
  renderPageToJpeg,
  type RenderPageToJpeg,
  strongCompress,
  type StrongResult,
} from "./strong";
import type { EngineError } from "../worker/protocol";
import type { WorkerTool } from "../worker/serve-tool";
import {
  type Reencode,
  type ReencodeFlate,
  type ReencodeJpx,
  reencodeFlateImage,
  reencodeImage,
  reencodeJpxImage,
} from "./reencode";

/** Each preset: the most pixels an image keeps per inch of its page, and the JPEG quality. */
const LEVELS = {
  low: { dpi: 72, quality: 0.5 },
  medium: { dpi: 150, quality: 0.65 },
  high: { dpi: 220, quality: 0.8 },
} as const;

type CompressLevel = keyof typeof LEVELS;

/** A preset's DPI and quality, used by the target-size search. */
type CompressSettings = Readonly<{ readonly dpi: number; readonly quality: number }>;

/** Compress PDF options: a preset, an optional target size, grayscale and strong mode (D-084). */
interface CompressOptions {
  readonly level: CompressLevel;
  readonly grayscale: boolean;
  readonly strong: boolean;
  /** When set, search the preset's quality, or its DPI in strong mode, for this many bytes. */
  readonly targetBytes?: number;
}

/** A cut below this share is not worth a new file: the input comes back unchanged (D-084). */
const MIN_CUT = 0.05;

/** The lowest quality the target-size search uses; smaller pixels look better below this. */
const QUALITY_FLOOR = 0.5;

/** Quality halvings between the floor and the top: close enough, at 5 more encodes at most. */
const QUALITY_STEPS = 5;

/** The smallest and largest target size we accept: 1 KB to 1 GB. */
const MIN_TARGET = 1000;
const MAX_TARGET = 1_000_000_000;

/** Decoded pixels of a JPEG 2000 image, as PDF.js hands them over (RGBA or RGB). */
export interface DecodedJpx {
  readonly data: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** Pre-decodes the JPEG 2000 images of `input`, keyed by image ref tag. */
export type JpxDecoder = (pdf: PDFDocument, input: Uint8Array) => Promise<Map<string, DecodedJpx>>;

const name = PDFName.of;

/**
 * Compress PDF (PRD tool 10, D-084). One input. Options: `{ level, grayscale, strong }`. Output: the
 * PDF with its JPEG images made smaller, or, in strong mode, every page rendered to a JPEG and the
 * PDF rebuilt. Never a bigger file: when it saves under 5%, the output is the input unchanged.
 */
export function compressTool(
  reencode: Reencode = reencodeImage,
  reencodeFlate: ReencodeFlate = reencodeFlateImage,
  reencodeJpx: ReencodeJpx = reencodeJpxImage,
  decodeJpx: JpxDecoder = decodeJpxImages,
  renderStrong: RenderPageToJpeg = renderPageToJpeg,
): WorkerTool {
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
      const parsed = parseOptions(options);
      if (input === undefined || inputs.length !== 1 || parsed === undefined) {
        return { ok: false, error: { kind: "invalid-options" } };
      }
      const { level, grayscale, strong, targetBytes } = parsed;
      if (strong) {
        if (targetBytes === undefined) {
          const result = await strongCompress(
            input,
            LEVELS[level].dpi,
            grayscale,
            reportProgress,
            renderStrong,
          );
          if (!result.ok) return result;
          const worthIt = result.bytes.length <= input.length * (1 - MIN_CUT);
          return { ok: true, outputs: [worthIt ? result.bytes : ownBytes(input)] };
        }
        const outcome = await strongToTarget(
          input,
          LEVELS[level],
          grayscale,
          targetBytes,
          reportProgress,
          renderStrong,
        );
        return outcome.ok ? { ok: true, outputs: [outcome.bytes] } : outcome;
      }
      if (targetBytes === undefined) {
        const result = await compressNormalOnce(
          input,
          LEVELS[level],
          grayscale,
          reportProgress,
          reencode,
          reencodeFlate,
          reencodeJpx,
          decodeJpx,
        );
        if (!result.ok) return result;
        const worthIt = result.bytes.length <= input.length * (1 - MIN_CUT);
        return { ok: true, outputs: [worthIt ? result.bytes : ownBytes(input)] };
      }
      const outcome = await compressNormalToTarget(
        input,
        LEVELS[level],
        grayscale,
        targetBytes,
        reportProgress,
        reencode,
        reencodeFlate,
        reencodeJpx,
        decodeJpx,
      );
      return outcome.ok ? { ok: true, outputs: [outcome.bytes] } : outcome;
    },
  };
}

/** The result of one normal (non-strong) compression attempt. */
type NormalOutcome =
  | { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly ok: false; readonly error: EngineError };

/** Compresses one PDF at a fixed DPI and quality, without the 5% rule. */
async function compressNormalOnce(
  input: Uint8Array<ArrayBuffer>,
  settings: CompressSettings,
  grayscale: boolean,
  reportProgress: (fraction: number) => void,
  reencode: Reencode,
  reencodeFlate: ReencodeFlate,
  reencodeJpx: ReencodeJpx,
  decodeJpx: JpxDecoder,
): Promise<NormalOutcome> {
  const opened = await openPdf(input);
  if (!opened.ok) return opened;
  const { pdf } = opened;
  // Lossless pass first: drop unneeded objects, enable object-stream compression.
  losslessPass(pdf);
  const { dpi, quality } = settings;
  // Fallback: largest page at this DPI, used for images never placed on a page.
  const longestSide = Math.max(
    ...pdf.getPages().map((page) => Math.max(page.getWidth(), page.getHeight())),
  );
  const fallbackMaxSide = Math.ceil((longestSide / 72) * dpi);
  // Max placed size per image (points), from PDF.js's operator list.
  const maxPlaced = await computeImageMaxPlacedFrom(pdf, input);
  // Pre-decode JPX images using PDF.js (or an injected decoder, in tests).
  const jpxDecoded = await decodeJpx(pdf, input);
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
    const filter = image.dict.lookup(name("Filter"));
    const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
    const isFlate = single === name("FlateDecode");
    const isJpx = single === name("JPXDecode");
    const placed = maxPlaced.get(ref.tag);
    const maxSide = placed !== undefined ? Math.ceil((placed / 72) * dpi) : fallbackMaxSide;
    let smaller;
    if (isFlate) {
      smaller = await reencodeFlate(image, maxSide, quality, grayscale);
    } else if (isJpx) {
      const jpxData = jpxDecoded.get(ref.tag);
      if (jpxData !== undefined) {
        smaller = await reencodeJpx(
          jpxData.data,
          jpxData.width,
          jpxData.height,
          maxSide,
          quality,
          grayscale,
        );
      }
    } else {
      smaller = await reencode(ownBytes(image.contents), maxSide, quality, grayscale);
    }
    if (smaller !== undefined && smaller.bytes.length < image.contents.length) {
      const dict = image.dict.clone(pdf.context);
      dict.set(name("Width"), PDFNumber.of(smaller.width));
      dict.set(name("Height"), PDFNumber.of(smaller.height));
      dict.set(name("Filter"), name("DCTDecode"));
      dict.delete(name("DecodeParms"));
      // The browser writes colour JPEGs only.
      if (isName(dict, "ColorSpace", "DeviceGray")) dict.set(name("ColorSpace"), name("DeviceRGB"));
      pdf.context.assign(ref, PDFRawStream.of(dict, smaller.bytes));
    }
    reportProgress((index + 1) / (images.length + 1));
  }
  return { ok: true, bytes: ownBytes(await pdf.save({ useObjectStreams: true })) };
}

/** Searches the preset's quality for the highest one that fits the target. */
async function compressNormalToTarget(
  input: Uint8Array<ArrayBuffer>,
  level: CompressSettings,
  grayscale: boolean,
  targetBytes: number,
  reportProgress: (fraction: number) => void,
  reencode: Reencode,
  reencodeFlate: ReencodeFlate,
  reencodeJpx: ReencodeJpx,
  decodeJpx: JpxDecoder,
): Promise<NormalOutcome> {
  const encodeAt = (quality: number) =>
    compressNormalOnce(
      input,
      { ...level, quality },
      grayscale,
      reportProgress,
      reencode,
      reencodeFlate,
      reencodeJpx,
      decodeJpx,
    );
  const top = await encodeAt(level.quality);
  if (!top.ok) return top;
  if (top.bytes.byteLength <= targetBytes) return top;
  if (level.quality <= QUALITY_FLOOR) return bestOf(input, top.bytes);
  const floor = await encodeAt(QUALITY_FLOOR);
  if (!floor.ok) return floor;
  if (floor.bytes.byteLength <= targetBytes) {
    const fits = await highestFittingQuality(
      encodeAt,
      targetBytes,
      QUALITY_FLOOR,
      level.quality,
      floor,
    );
    return fits.ok ? fits : bestOf(input, floor.bytes);
  }
  return bestOf(input, floor.bytes);
}

/** The smallest of two attempts, or the input when neither is smaller. */
function bestOf(input: Uint8Array<ArrayBuffer>, bytes: Uint8Array<ArrayBuffer>): NormalOutcome {
  return { ok: true, bytes: bytes.byteLength < input.length ? bytes : ownBytes(input) };
}

/** Halves the gap between a quality that fits (`low`) and one that does not (`high`). */
async function highestFittingQuality(
  encodeAt: (quality: number) => Promise<NormalOutcome>,
  targetBytes: number,
  low: number,
  high: number,
  atLow: Extract<NormalOutcome, { ok: true }>,
): Promise<NormalOutcome> {
  let fits = atLow;
  for (let step = 0; step < QUALITY_STEPS; step += 1) {
    const middle = (low + high) / 2;
    const outcome = await encodeAt(middle);
    if (!outcome.ok) return outcome;
    if (outcome.bytes.byteLength <= targetBytes) {
      low = middle;
      fits = outcome;
    } else {
      high = middle;
    }
  }
  return fits;
}

/** Strong mode's lever is the render DPI, since its JPEG quality stays fixed. */
async function strongToTarget(
  input: Uint8Array<ArrayBuffer>,
  level: CompressSettings,
  grayscale: boolean,
  targetBytes: number,
  reportProgress: (fraction: number) => void,
  render: RenderPageToJpeg,
): Promise<StrongResult> {
  let best: Uint8Array<ArrayBuffer> | undefined;
  for (const dpi of dpiOptions(level.dpi)) {
    const result = await strongCompress(input, dpi, grayscale, reportProgress, render);
    if (!result.ok) return result;
    if (result.bytes.byteLength <= targetBytes) return result;
    if (best === undefined || result.bytes.byteLength < best.byteLength) best = result.bytes;
  }
  const bytes = best ?? ownBytes(input);
  return { ok: true, bytes: bytes.byteLength < input.length ? bytes : ownBytes(input) };
}

/** The render DPIs to try, from the preset down to the lowest preset. */
function dpiOptions(start: number): number[] {
  const options: number[] = [];
  let dpi = start;
  for (;;) {
    options.push(dpi);
    if (dpi <= 72) break;
    dpi = Math.max(72, Math.round(dpi * 0.75));
  }
  return options;
}

/**
 * Opens a copy of `input` with PDF.js and returns the max placed size (points) per image tag.
 * Falls back to an empty map when PDF.js cannot open the file, so the caller uses page-based
 * max side instead.
 */
async function computeImageMaxPlacedFrom(
  pdf: PDFDocument,
  input: Uint8Array,
): Promise<Map<string, number>> {
  const pdfjsOpened = await openPdfjs(input.slice(0));
  if (!pdfjsOpened.ok) return new Map();
  const { document: pdfjsDoc } = pdfjsOpened;
  try {
    return await computeImageMaxPlaced(pdf, pdfjsDoc.pdf);
  } finally {
    await pdfjsDoc.close();
  }
}

/**
 * Pre-decodes JPEG 2000 images using PDF.js. Returns a map from image ref tag to decoded RGBA
 * pixel data (width, height). Empty when PDF.js cannot open the file or no JPX images exist.
 */
async function decodeJpxImages(
  pdf: PDFDocument,
  input: Uint8Array,
): Promise<Map<string, DecodedJpx>> {
  const decoded = new Map<string, DecodedJpx>();
  const pdfjsOpened = await openPdfjs(input.slice(0));
  if (!pdfjsOpened.ok) return decoded;
  const { document: pdfjsDoc } = pdfjsOpened;
  try {
    const pageCount = pdfjsDoc.pdf.numPages;
    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdfjsDoc.pdf.getPage(pageNum);
      const { fnArray, argsArray } = await page.getOperatorList();

      const pdfPage = pdf.getPages()[pageNum - 1];
      if (pdfPage === undefined) continue;
      const resources = pdfPage.node.lookupMaybe(PDFName.of("Resources"), PDFDict);
      if (resources === undefined) continue;
      const xobjects = resources.lookupMaybe(PDFName.of("XObject"), PDFDict);
      if (xobjects === undefined) continue;

      for (let i = 0; i < fnArray.length; i++) {
        if (fnArray[i] !== OPS.paintImageXObject) continue;
        const args = normalizeArgs(argsArray[i]);
        const xobjectName = asString(args[0]);
        if (xobjectName === undefined) continue;

        const ref = xobjects.get(PDFName.of(xobjectName));
        if (!(ref instanceof PDFRef)) continue;
        const tag = ref.tag;

        // Check if this is a JPX image.
        const imageObj = pdf.context.lookupMaybe(ref, PDFStream);
        if (imageObj === undefined) continue;
        const filter = imageObj.dict.lookup(PDFName.of("Filter"));
        const single =
          filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
        if (single !== PDFName.of("JPXDecode")) continue;

        // Get decoded image data from PDF.js.
        const imgData: unknown = page.objs.get(xobjectName);
        if (typeof imgData !== "object" || imgData === null) continue;
        let data: Uint8Array | undefined;
        let imgWidth = 0;
        let imgHeight = 0;
        for (const [key, value] of Object.entries(imgData)) {
          if (key === "data") {
            if (!(value instanceof Uint8Array)) continue;
            data = value;
          } else if (key === "width") {
            if (typeof value !== "number") continue;
            imgWidth = value;
          } else if (key === "height") {
            if (typeof value !== "number") continue;
            imgHeight = value;
          }
        }
        if (data === undefined || imgWidth === 0 || imgHeight === 0) continue;

        decoded.set(tag, {
          data,
          width: imgWidth,
          height: imgHeight,
        });
      }
    }
  } finally {
    await pdfjsDoc.close();
  }
  return decoded;
}

/**
 * Only plain 8-bit images in gray, RGB or a 3-channel ICC space. Skipped: CMYK (browsers decode it
 * unevenly), a /Decode array or a colour key mask (they need the exact old values), and an EXIF
 * orientation (a PDF reader ignores it; the browser would turn the pixels). JPEG and Flate (PNG
 * exports, screenshots) both qualify; Flate images are re-encoded as JPEG.
 */
function canReencode(image: PDFRawStream): boolean {
  const { dict } = image;
  if (!isName(dict, "Subtype", "Image")) return false;
  const filter = dict.lookup(name("Filter"));
  const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
  if (
    single !== name("DCTDecode") &&
    single !== name("FlateDecode") &&
    single !== name("JPXDecode")
  )
    return false;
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

/** Lossless pass: drop unneeded objects and enable object-stream compression (D-035 step 2). */
function losslessPass(pdf: PDFDocument): void {
  const { context, catalog } = pdf;

  // Drop document metadata and piece info from every object.
  for (const [, object] of context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFRawStream ? object.dict : object;
    if (!(dict instanceof PDFDict)) continue;
    dict.delete(name("Metadata"));
    dict.delete(name("PieceInfo"));
  }
  // Drop catalog-level metadata.
  catalog.delete(name("Metadata"));
  // Drop document-level JavaScript.
  catalog.delete(name("JavaScript"));
  catalog.delete(name("OpenAction"));

  // Drop page thumbnails.
  for (const page of pdf.getPages()) {
    page.node.delete(name("Thumb"));
  }
}

function parseOptions(options: unknown): CompressOptions | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  if (
    Object.keys(options).some(
      (key) => key !== "level" && key !== "grayscale" && key !== "strong" && key !== "targetBytes",
    )
  )
    return undefined;
  if (!("level" in options)) return undefined;
  const level = options.level;
  if (level !== "low" && level !== "medium" && level !== "high") return undefined;
  let grayscale = false;
  if ("grayscale" in options) {
    const value = options.grayscale;
    if (typeof value !== "boolean") return undefined;
    grayscale = value;
  }
  let strong = false;
  if ("strong" in options) {
    const value = options.strong;
    if (typeof value !== "boolean") return undefined;
    strong = value;
  }
  let targetBytes: number | undefined;
  if ("targetBytes" in options) {
    const value = options.targetBytes;
    if (typeof value !== "number" || !Number.isInteger(value)) return undefined;
    if (value < MIN_TARGET || value > MAX_TARGET) return undefined;
    targetBytes = value;
  }
  return targetBytes === undefined
    ? { level, grayscale, strong }
    : { level, grayscale, strong, targetBytes };
}

function normalizeArgs(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
