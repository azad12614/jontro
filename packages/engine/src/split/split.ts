import { copyPages } from "../pdf/copy-pages";
import { inspectPdf, openPdf } from "../pdf/open";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/** Split PDF modes (PRD tool 2, D-072). Pages are numbered from 1 in `pages`. */
type SplitOptions =
  | { readonly mode: "keep"; readonly pages: string }
  | { readonly mode: "ranges"; readonly pages: string }
  | { readonly mode: "every"; readonly every: number }
  | { readonly mode: "odd-even" };

/**
 * Split PDF (PRD tool 2). One input. The outputs, in order:
 * - keep: one PDF with the pages typed, in the order typed;
 * - ranges: one PDF per range;
 * - every: one PDF per `every` pages, the last one shorter;
 * - odd-even: the odd pages, then the even pages (none for a 1-page PDF).
 */
export const splitTool: WorkerTool = {
  name: "split-pdf",
  inspect: inspectPdf,
  render: createThumbnailRenderer(),
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseSplitOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const groups = pageGroups(parsed, opened.pdf.getPageCount());
    if (groups === undefined) return invalidOptions;
    const outputs = [];
    for (const [index, pages] of groups.entries()) {
      outputs.push(await copyPages([{ source: opened.pdf, pages }]));
      reportProgress((index + 1) / groups.length);
    }
    return { ok: true, outputs };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/** The 0-based page indices of each output, or undefined when the options do not fit the file. */
function pageGroups(options: SplitOptions, pageCount: number): number[][] | undefined {
  const all = Array.from({ length: pageCount }, (_, index) => index);
  switch (options.mode) {
    case "keep":
    case "ranges": {
      const parsed = parsePageRanges(options.pages, pageCount);
      if (!parsed.ok) return undefined;
      const groups = parsed.ranges.map(({ first, last }) => all.slice(first - 1, last));
      return options.mode === "ranges" ? groups : [groups.flat()];
    }
    case "every": {
      if (options.every > pageCount) return undefined;
      const groups = [];
      for (let start = 0; start < pageCount; start += options.every) {
        groups.push(all.slice(start, start + options.every));
      }
      return groups;
    }
    case "odd-even":
      return [
        all.filter((index) => index % 2 === 0),
        all.filter((index) => index % 2 === 1),
      ].filter((group) => group.length > 0);
  }
}

function parseSplitOptions(options: unknown): SplitOptions | undefined {
  if (typeof options !== "object" || options === null || !("mode" in options)) return undefined;
  const keys = Object.keys(options).length;
  const { mode } = options;
  if ((mode === "keep" || mode === "ranges") && keys === 2 && "pages" in options) {
    return typeof options.pages === "string" ? { mode, pages: options.pages } : undefined;
  }
  if (mode === "every" && keys === 2 && "every" in options) {
    const { every } = options;
    return typeof every === "number" && Number.isSafeInteger(every) && every >= 1
      ? { mode, every }
      : undefined;
  }
  return mode === "odd-even" && keys === 1 ? { mode } : undefined;
}
