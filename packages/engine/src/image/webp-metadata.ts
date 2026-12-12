// The WebP chunk walker (M3 step 6). Image chunks are copied as they are, so the pixels cannot change.
// Fail safe: a chunk that is not part of the image (EXIF, XMP, or one we do not know) is dropped.
import { ascii, concat, startsWith } from "./bytes";
import { type ExifSummary, orientationOnlyExif, readExif } from "./exif";

/** The chunks that make the image: header, profile, animation, alpha and the bitstreams. */
const IMAGE_CHUNKS = new Set(["VP8X", "ICCP", "ANIM", "ANMF", "ALPH", "VP8 ", "VP8L"]);

/** VP8X flag bits (WebP container spec). */
const EXIF_FLAG = 0x08;
const XMP_FLAG = 0x04;

interface Chunk {
  readonly type: string;
  readonly start: number;
  /** Just past the data and its pad byte. */
  readonly end: number;
  readonly data: Uint8Array;
}

/** What a WebP carries besides its pixels. */
export interface WebpMetadata {
  readonly exif: ExifSummary | undefined;
  readonly xmp: boolean;
  /** Other chunks it has that we drop. */
  readonly otherChunks: number;
  readonly profile: boolean;
}

/** Undefined when the RIFF chunks do not parse. */
export function readWebpMetadata(bytes: Uint8Array): WebpMetadata | undefined {
  const chunks = walk(bytes);
  if (chunks === undefined) return undefined;
  const exifChunk = chunks.find((chunk) => chunk.type === "EXIF");
  return {
    exif: exifChunk === undefined ? undefined : readExif(exifChunk.data),
    xmp: chunks.some((chunk) => chunk.type === "XMP "),
    otherChunks: chunks.filter(
      (chunk) => !IMAGE_CHUNKS.has(chunk.type) && chunk.type !== "EXIF" && chunk.type !== "XMP ",
    ).length,
    profile: chunks.some((chunk) => chunk.type === "ICCP"),
  };
}

/**
 * The WebP without its metadata. With an orientation other than upright, a minimal EXIF chunk with
 * only that goes back in, so the photo still shows the right way up (D-037).
 */
export function removeWebpMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | undefined {
  const chunks = walk(bytes);
  if (chunks === undefined) return undefined;
  const orientation = readWebpMetadata(bytes)?.exif?.orientation ?? 1;
  const parts: Uint8Array[] = [];
  for (const chunk of chunks) {
    if (!IMAGE_CHUNKS.has(chunk.type)) continue;
    const copy = bytes.slice(chunk.start, chunk.end);
    if (chunk.type === "VP8X") {
      // The flags byte is the first data byte: say which metadata is left.
      const flags = copy[8] ?? 0;
      copy[8] = (flags & ~(EXIF_FLAG | XMP_FLAG)) | (orientation === 1 ? 0 : EXIF_FLAG);
    }
    parts.push(copy);
  }
  if (orientation !== 1) parts.push(makeChunk("EXIF", orientationOnlyExif(orientation)));
  const body = concat(parts);
  const header = new Uint8Array(12);
  header.set(ascii("RIFF"), 0);
  new DataView(header.buffer).setUint32(4, body.length + 4, true);
  header.set(ascii("WEBP"), 8);
  return concat([header, body]);
}

/** The chunks inside the RIFF size. Bytes after it are left out. */
function walk(bytes: Uint8Array): Chunk[] | undefined {
  if (!startsWith(bytes, 0, "RIFF") || !startsWith(bytes, 8, "WEBP")) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riffEnd = 8 + view.getUint32(4, true);
  if (riffEnd > bytes.length) return undefined;
  const chunks: Chunk[] = [];
  let offset = 12;
  while (offset + 8 <= riffEnd) {
    const size = view.getUint32(offset + 4, true);
    const end = offset + 8 + size + (size % 2);
    if (offset + 8 + size > riffEnd) return undefined;
    const type = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    chunks.push({ type, start: offset, end, data: bytes.subarray(offset + 8, offset + 8 + size) });
    offset = end;
  }
  return chunks.length === 0 ? undefined : chunks;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const chunk = new Uint8Array(8 + data.length + (data.length % 2));
  chunk.set(ascii(type), 0);
  new DataView(chunk.buffer).setUint32(4, data.length, true);
  chunk.set(data, 8);
  return chunk;
}
