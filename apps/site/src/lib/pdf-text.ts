import type { CopyLoss, PageRangeResult } from "@jontro/engine";

type PageRangeError = Extract<PageRangeResult, { ok: false }>["error"];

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
      return `This PDF has ${String(error.pageCount)} ${error.pageCount === 1 ? "page" : "pages"}, so "${error.part}" is not in it.`;
  }
}

const LOSS_NAMES: Record<CopyLoss, string> = {
  "form-fields": "its form fields",
  bookmarks: "its bookmarks",
  signature: "its digital signature",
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
