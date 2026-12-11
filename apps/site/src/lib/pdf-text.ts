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

/** The "will be lost" warning (D-037), or undefined when nothing is lost. */
export function copyLossMessage(losses: readonly CopyLoss[]): string | undefined {
  const names = losses.map((loss) => LOSS_NAMES[loss]);
  const last = names.pop();
  if (last === undefined) return undefined;
  const list = names.length === 0 ? last : `${names.join(", ")} and ${last}`;
  return `The new file will not keep ${list}.`;
}
