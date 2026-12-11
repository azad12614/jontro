import { zipSync } from "fflate";

import { safeFileName, uniqueNames } from "./file-names";

export interface ZipEntry {
  readonly name: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

/**
 * Packs outputs into one ZIP (PRD: "Several outputs come as a ZIP"). Names are made unique and safe
 * first (D-037). fflate marks every non-ASCII name as UTF-8 (general purpose flag bit 11).
 * Entries are stored, not compressed: PDFs and images are compressed already, so this is fast.
 */
export function zipFiles(entries: readonly ZipEntry[]): Uint8Array<ArrayBuffer> {
  // fflate copies names into a plain object, where "__proto__" would set the prototype and crash.
  const names = uniqueNames(
    entries.map((entry) => {
      const safe = safeFileName(entry.name);
      return safe === "__proto__" ? "_proto_" : safe;
    }),
  );
  const files = Object.fromEntries(
    entries.map((entry, index) => [names[index] ?? "file", entry.bytes]),
  );
  const zipped = zipSync(files, { level: 0 });
  return zipped.buffer instanceof ArrayBuffer
    ? new Uint8Array(zipped.buffer, zipped.byteOffset, zipped.byteLength)
    : Uint8Array.from(zipped);
}
