// File type from magic bytes, never from the name or the MIME type (AGENTS.md, "Parse input once").

export type FileType = "pdf" | "png" | "jpeg" | "webp" | "bmp" | "gif";

export interface UnknownFileTypeError {
  readonly kind: "unknown-file-type";
}

export type FileTypeResult =
  | { readonly ok: true; readonly type: FileType }
  | { readonly ok: false; readonly error: UnknownFileTypeError };

const ascii = (text: string): number[] =>
  Array.from({ length: text.length }, (_, index) => text.charCodeAt(index));

/** Signatures that sit at a fixed offset. */
const FIXED: readonly {
  readonly type: FileType;
  readonly offset: number;
  readonly magic: readonly number[];
}[] = [
  { type: "png", offset: 0, magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "jpeg", offset: 0, magic: [0xff, 0xd8, 0xff] },
  { type: "gif", offset: 0, magic: ascii("GIF87a") },
  { type: "gif", offset: 0, magic: ascii("GIF89a") },
];

/** Readers accept a PDF whose header starts anywhere in the first 1024 bytes (D-037). */
const PDF_HEADER = ascii("%PDF-");
const PDF_SEARCH_BYTES = 1024;

/** The DIB header sizes a BMP can have: "BM" alone is too short a signature to trust. */
const BMP_DIB_HEADER_SIZES = new Set([12, 40, 52, 56, 64, 108, 124]);

function matchesAt(bytes: Uint8Array, offset: number, magic: readonly number[]): boolean {
  return magic.every((byte, index) => bytes[offset + index] === byte);
}

function isWebp(bytes: Uint8Array): boolean {
  return matchesAt(bytes, 0, ascii("RIFF")) && matchesAt(bytes, 8, ascii("WEBP"));
}

function isBmp(bytes: Uint8Array): boolean {
  if (bytes.length < 18 || !matchesAt(bytes, 0, ascii("BM"))) return false;
  const dibHeaderSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
    14,
    true,
  );
  return BMP_DIB_HEADER_SIZES.has(dibHeaderSize);
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const end = Math.min(bytes.length, PDF_SEARCH_BYTES) - PDF_HEADER.length;
  for (let offset = 0; offset <= end; offset++) {
    if (matchesAt(bytes, offset, PDF_HEADER)) return true;
  }
  return false;
}

/** Reads the file type from its magic bytes. An unknown type is a typed error, never a guess. */
export function detectFileType(bytes: Uint8Array): FileTypeResult {
  const fixed = FIXED.find((signature) => matchesAt(bytes, signature.offset, signature.magic));
  if (fixed !== undefined) return { ok: true, type: fixed.type };
  if (isWebp(bytes)) return { ok: true, type: "webp" };
  if (isBmp(bytes)) return { ok: true, type: "bmp" };
  // Last, because the search looks past byte 0: an image that happens to contain "%PDF-" is an image.
  if (hasPdfHeader(bytes)) return { ok: true, type: "pdf" };
  return { ok: false, error: { kind: "unknown-file-type" } };
}
