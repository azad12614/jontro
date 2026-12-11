/** Pages numbered from 1, both ends included. */
interface PageRange {
  readonly first: number;
  readonly last: number;
}

type PageRangeError =
  | { readonly kind: "empty" }
  | { readonly kind: "not-a-range"; readonly part: string }
  | { readonly kind: "past-the-end"; readonly part: string; readonly pageCount: number }
  | { readonly kind: "backwards"; readonly part: string };

export type PageRangeResult =
  | { readonly ok: true; readonly ranges: readonly PageRange[] }
  | { readonly ok: false; readonly error: PageRangeError };

const PART = /^(\d+)(?:\s*(-)\s*(\d*))?$/;

/**
 * Parses what a person types, such as "1-3, 5, 8-" ("8-" runs to the last page). Ranges keep
 * their order, because split makes one file per range. Every page must exist in the file.
 */
export function parsePageRanges(text: string, pageCount: number): PageRangeResult {
  const parts = text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (parts.length === 0) return { ok: false, error: { kind: "empty" } };
  const ranges: PageRange[] = [];
  for (const part of parts) {
    const match = PART.exec(part);
    if (!match) return { ok: false, error: { kind: "not-a-range", part } };
    const first = Number(match[1]);
    const last = match[2] === undefined ? first : match[3] ? Number(match[3]) : pageCount;
    if (first < 1) return { ok: false, error: { kind: "not-a-range", part } };
    if (last < first) return { ok: false, error: { kind: "backwards", part } };
    if (last > pageCount) return { ok: false, error: { kind: "past-the-end", part, pageCount } };
    ranges.push({ first, last });
  }
  return { ok: true, ranges };
}

/** Every page the ranges name, once each, in page order: "1-3, 2-4" is pages 1, 2, 3 and 4. */
export function pagesInRanges(ranges: readonly PageRange[]): number[] {
  const pages = ranges.flatMap(({ first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index),
  );
  return [...new Set(pages)].sort((a, b) => a - b);
}
