// The text of one page's stamp, without pdf-lib, so the page can show an example as you type.

export const STAMP_FORMATS = ["number", "page", "page-of", "slash", "bates"] as const;

export type StampFormat = (typeof STAMP_FORMATS)[number];

export interface StampText {
  readonly format: StampFormat;
  /** Bates numbers only; empty otherwise. */
  readonly prefix: string;
  readonly text: string;
  /** YYYY-MM-DD, or null for no date. */
  readonly date: string | null;
}

const BATES_DIGITS = 6;

/** The number part of the stamp for one page: `n` counts the chosen pages from `start`. */
function numberLabel(format: StampFormat, n: number, last: number, prefix: string): string {
  switch (format) {
    case "number":
      return String(n);
    case "page":
      return `Page ${String(n)}`;
    case "page-of":
      return `Page ${String(n)} of ${String(last)}`;
    case "slash":
      return `${String(n)} / ${String(last)}`;
    case "bates":
      return prefix + String(n).padStart(BATES_DIGITS, "0");
  }
}

/** The whole line: the text, the number and the date, joined by a middle dot. */
export function stampLine(stamp: StampText, n: number, last: number): string {
  return [stamp.text.trim(), numberLabel(stamp.format, n, last, stamp.prefix), stamp.date ?? ""]
    .filter((part) => part !== "")
    .join(" · ");
}
