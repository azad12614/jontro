import { outputName, uniqueNames } from "@jontro/engine/output/file-names";
import { parsePageRanges } from "@jontro/engine/pdf/page-ranges";

import type { ImageFormat } from "@/lib/image-output";

/** The pages a valid field names, in the order typed, repeats kept (the engine draws the same). */
export function pagesInOrder(text: string, pageCount: number): number[] {
  const parsed = parsePageRanges(text, pageCount);
  if (!parsed.ok) return [];
  return parsed.ranges.flatMap(({ first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index),
  );
}

/** `lease.pdf`, page 3, jpg becomes `lease-page-3.jpg`; a repeated page gets "-2". */
export function imageNames(
  fileName: string,
  pages: readonly number[],
  format: ImageFormat,
): string[] {
  return uniqueNames(pages.map((page) => outputName(fileName, `page-${String(page)}`, format)));
}

/** Reads the engine's last output, `{ shrunk: [page numbers] }`. Undefined when it does not match. */
export function parseShrunk(bytes: Uint8Array): readonly number[] | undefined {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
  if (typeof data !== "object" || data === null || !("shrunk" in data)) return undefined;
  const { shrunk } = data;
  if (!Array.isArray(shrunk)) return undefined;
  const pages: number[] = [];
  for (const page of shrunk) {
    if (typeof page !== "number" || !Number.isSafeInteger(page) || page < 1) return undefined;
    pages.push(page);
  }
  return pages;
}

/** The Note for pages drawn smaller than the chosen DPI, or undefined when none were. */
export function shrunkMessage(pages: readonly number[], dpi: number): string | undefined {
  const last = pages.at(-1);
  if (last === undefined) return undefined;
  const list =
    pages.length === 1
      ? `Page ${String(last)} was`
      : `Pages ${pages.slice(0, -1).join(", ")} and ${String(last)} were`;
  return `${list} too big for this browser at ${String(dpi)} DPI, so the image is smaller.`;
}
