import { parsePageRanges } from "@jontro/engine/pdf/page-ranges";

/** The split modes (D-072), as the engine reads them. */
export type SplitMode = "keep" | "ranges" | "every" | "odd-even";

/** The pages a valid field names, or an empty set when the field is not valid yet. */
export function pagesInField(text: string, pageCount: number): ReadonlySet<number> {
  const parsed = parsePageRanges(text, pageCount);
  const pages = new Set<number>();
  if (!parsed.ok) return pages;
  for (const { first, last } of parsed.ranges) {
    for (let page = first; page <= last; page++) pages.add(page);
  }
  return pages;
}

/** Chosen pages as the field shows them: sorted, runs joined, for example "1-3, 8". */
export function fieldText(pages: ReadonlySet<number>): string {
  const sorted = [...pages].sort((a, b) => a - b);
  const runs: string[] = [];
  let start = sorted[0];
  for (let index = 0; start !== undefined; index++) {
    const page = sorted[index] ?? start;
    const next = sorted[index + 1];
    if (next !== page + 1) {
      runs.push(page === start ? String(start) : `${String(start)}-${String(page)}`);
      start = next;
    }
  }
  return runs.join(", ");
}

/** Download names for the outputs, in engine order, from the input file's name. */
export function splitNames(
  fileName: string,
  mode: SplitMode,
  outputCount: number,
  pages: string,
  pageCount: number,
): string[] {
  const base = fileName.replace(/\.pdf$/i, "");
  if (mode === "keep") return [`${base}-pages.pdf`];
  if (mode === "odd-even") return [`${base}-odd.pdf`, `${base}-even.pdf`].slice(0, outputCount);
  if (mode === "ranges") {
    const parsed = parsePageRanges(pages, pageCount);
    if (parsed.ok && parsed.ranges.length === outputCount) {
      return parsed.ranges.map(({ first, last }) =>
        first === last
          ? `${base}-page-${String(first)}.pdf`
          : `${base}-pages-${String(first)}-${String(last)}.pdf`,
      );
    }
  }
  return Array.from({ length: outputCount }, (_, index) => `${base}-part-${String(index + 1)}.pdf`);
}
