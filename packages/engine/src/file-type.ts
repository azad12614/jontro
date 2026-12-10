export type FileType = "pdf" | "png" | "jpeg";

export interface UnknownFileTypeError {
  readonly kind: "unknown-file-type";
}

export type FileTypeResult =
  | { readonly ok: true; readonly type: FileType }
  | { readonly ok: false; readonly error: UnknownFileTypeError };

const SIGNATURES: readonly { readonly type: FileType; readonly magic: readonly number[] }[] = [
  { type: "pdf", magic: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
  { type: "png", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "jpeg", magic: [0xff, 0xd8, 0xff] },
];

function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  return magic.every((byte, index) => bytes[index] === byte);
}

/** Reads the file type from its magic bytes, never from its name or MIME type. */
export function detectFileType(bytes: Uint8Array): FileTypeResult {
  const match = SIGNATURES.find((signature) => startsWith(bytes, signature.magic));
  if (match === undefined) return { ok: false, error: { kind: "unknown-file-type" } };
  return { ok: true, type: match.type };
}
