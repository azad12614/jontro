import type { CopyLoss } from "@jontro/engine/worker/protocol";
import type { PageRangeResult } from "@jontro/engine/pdf/page-ranges";

type PageRangeError = Extract<PageRangeResult, { ok: false }>["error"];

/** "1 page", "12 pages". */
export function pageCountText(count: number): string {
  return `${String(count)} ${count === 1 ? "page" : "pages"}`;
}

/** One plain sentence per page range error, shown under the field (DESIGN.md, "Inputs"). */
export function pageRangeMessage(error: PageRangeError): string {
  switch (error.kind) {
    case "empty":
      return "Enter the pages, for example 1-3, 5.";
    case "not-a-range":
      return `"${error.part}" is not a page or a range. Use page numbers, such as 2 or 4-6.`;
    case "backwards":
      return `"${error.part}" runs backwards. Put the smaller page number first.`;
    case "past-the-end":
      return `This PDF has ${pageCountText(error.pageCount)}, so "${error.part}" is not in it.`;
  }
}

const LOSS_NAMES: Record<CopyLoss, string> = {
  "form-fields": "its form fields",
  bookmarks: "its bookmarks",
  signature: "its digital signature",
  animation: "its animation (only the first frame is used)",
};

/** "a", "a and b", "a, b and c"; undefined for none. */
function lossList(losses: readonly CopyLoss[]): string | undefined {
  const names = losses.map((loss) => LOSS_NAMES[loss]);
  const last = names.pop();
  if (last === undefined) return undefined;
  return names.length === 0 ? last : `${names.join(", ")} and ${last}`;
}

/** The "will be lost" warning (D-037) for one file, or undefined when nothing is lost. */
export function copyLossMessage(losses: readonly CopyLoss[]): string | undefined {
  const list = lossList(losses);
  return list === undefined ? undefined : `The new file will not keep ${list}.`;
}

/** The warning for several files (merge): one sentence per file that loses something. */
export function filesLossMessage(
  files: readonly { readonly name: string; readonly losses: readonly CopyLoss[] }[],
): string | undefined {
  const sentences = files.flatMap(({ name, losses }) => {
    const list = lossList(losses);
    return list === undefined ? [] : [`${name} will lose ${list}.`];
  });
  return sentences.length === 0 ? undefined : sentences.join(" ");
}

/** The download name from the output name field: trimmed, the fallback when empty, ".pdf" added. */
export function pdfFileName(typed: string, fallback: string): string {
  // Slashes and backslashes would read as folders on some systems.
  const name = typed.trim().replace(/[/\\]/g, "-");
  if (name === "") return fallback;
  return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

/** One page of PDF to text's result (D-074). */
export interface PageText {
  readonly text: string;
  readonly scanned: boolean;
}

/** Parses PDF to text's UTF-8 JSON output. Anything that does not match gives undefined. */
export function parsePageTexts(bytes: Uint8Array): readonly PageText[] | undefined {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
  if (typeof data !== "object" || data === null || !("pages" in data)) return undefined;
  const { pages } = data;
  if (!Array.isArray(pages)) return undefined;
  const parsed: PageText[] = [];
  for (const page of pages) {
    const one = parsePageText(page);
    if (one === undefined) return undefined;
    parsed.push(one);
  }
  return parsed;
}

function parsePageText(page: unknown): PageText | undefined {
  if (typeof page !== "object" || page === null) return undefined;
  if (!("text" in page) || !("scanned" in page)) return undefined;
  const { text, scanned } = page;
  return typeof text === "string" && typeof scanned === "boolean" ? { text, scanned } : undefined;
}

/** The whole text, each page under its own "Page N" line. */
export function joinPageTexts(pages: readonly PageText[]): string {
  return pages.map(({ text }, index) => `Page ${String(index + 1)}\n\n${text}`).join("\n\n\n");
}

/** The Note for pages that look scanned, or undefined when none do. */
export function scannedMessage(pages: readonly PageText[]): string | undefined {
  const scanned = pages.flatMap(({ scanned: isScanned }, index) => (isScanned ? [index + 1] : []));
  if (scanned.length === 0) return undefined;
  if (scanned.length === pages.length) {
    return "No text found. This PDF looks scanned, so its pages are pictures.";
  }
  const last = scanned.pop();
  const list =
    scanned.length === 0
      ? `Page ${String(last)} looks`
      : `Pages ${scanned.join(", ")} and ${String(last)} look`;
  return `${list} scanned: almost no text was found there.`;
}
