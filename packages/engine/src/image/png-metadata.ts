// The PNG chunk walker (M3 step 6). Image chunks are copied as they are, so the pixels cannot change.
// Fail safe: an ancillary chunk we do not know to be about display is dropped, not kept.
import { ascii, concat, crc32, startsWith } from "./bytes";
import { type ExifSummary, orientationOnlyExif, readExif } from "./exif";

const SIGNATURE_LENGTH = 8;

/** Ancillary chunks that only say how to show the image (colour, transparency, animation). */
const DISPLAY_CHUNKS = new Set([
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "iCCP",
  "cICP",
  "mDCV",
  "cLLI",
  "sBIT",
  "bKGD",
  "hIST",
  "pHYs",
  "sPLT",
  "acTL",
  "fcTL",
  "fdAT",
]);

const TEXT_CHUNKS = new Set(["tEXt", "zTXt", "iTXt"]);

interface Chunk {
  readonly type: string;
  readonly start: number;
  /** Just past the CRC. */
  readonly end: number;
  readonly data: Uint8Array;
}

/** What a PNG carries besides its pixels. */
export interface PngMetadata {
  readonly exif: ExifSummary | undefined;
  /** The keywords of its text notes, such as "Author" or "Comment". */
  readonly textKeys: readonly string[];
  /** The last-modified time of the `tIME` chunk, as "2026-01-02 03:04:05". */
  readonly savedTime: string | undefined;
  /** Other ancillary chunks it has that we drop. */
  readonly otherChunks: number;
  readonly profile: boolean;
}

/** Undefined when the chunks do not parse up to IEND. */
export function readPngMetadata(bytes: Uint8Array): PngMetadata | undefined {
  const chunks = walk(bytes);
  if (chunks === undefined) return undefined;
  let exif: ExifSummary | undefined;
  const textKeys: string[] = [];
  let savedTime: string | undefined;
  let otherChunks = 0;
  for (const { type, data } of chunks) {
    if (type === "eXIf") exif ??= readExif(data);
    else if (TEXT_CHUNKS.has(type)) textKeys.push(keyword(data));
    else if (type === "tIME") savedTime = time(data);
    else if (!kept(type)) otherChunks += 1;
  }
  return {
    exif,
    textKeys,
    savedTime,
    otherChunks,
    profile: chunks.some((chunk) => chunk.type === "iCCP" || chunk.type === "sRGB"),
  };
}

/**
 * The PNG without its metadata. With an orientation other than upright, a minimal `eXIf` with only
 * that goes in before the image data, so the photo still shows the right way up (D-037).
 */
export function removePngMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | undefined {
  const chunks = walk(bytes);
  if (chunks === undefined) return undefined;
  const orientation = readPngMetadata(bytes)?.exif?.orientation ?? 1;
  const parts: Uint8Array[] = [bytes.subarray(0, SIGNATURE_LENGTH)];
  let exifWritten = orientation === 1;
  for (const chunk of chunks) {
    if (!exifWritten && chunk.type === "IDAT") {
      parts.push(makeChunk("eXIf", orientationOnlyExif(orientation)));
      exifWritten = true;
    }
    if (kept(chunk.type)) parts.push(bytes.subarray(chunk.start, chunk.end));
  }
  return concat(parts);
}

/** Critical chunks (capital first letter) and the display chunks stay. */
function kept(type: string): boolean {
  return (type[0] ?? "a") < "a" || DISPLAY_CHUNKS.has(type);
}

/** The chunks up to and with IEND. Bytes after IEND are left out. */
function walk(bytes: Uint8Array): Chunk[] | undefined {
  if (!startsWith(bytes, 1, "PNG\r\n\u001a\n") || bytes[0] !== 0x89) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Chunk[] = [];
  let offset = SIGNATURE_LENGTH;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return undefined;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    chunks.push({
      type,
      start: offset,
      end,
      data: bytes.subarray(offset + 8, offset + 8 + length),
    });
    if (type === "IEND") return chunks;
    offset = end;
  }
  return undefined;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(ascii(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/** A text chunk's keyword: Latin-1, up to the first NUL. */
function keyword(data: Uint8Array): string {
  const end = data.indexOf(0);
  return String.fromCharCode(...data.subarray(0, end === -1 ? Math.min(data.length, 79) : end));
}

function time(data: Uint8Array): string | undefined {
  if (data.length !== 7) return undefined;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const two = (index: number) => String(data[index] ?? 0).padStart(2, "0");
  return `${String(view.getUint16(0))}-${two(2)}-${two(3)} ${two(4)}:${two(5)}:${two(6)}`;
}
