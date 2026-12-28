import { parsePageRanges } from "@jontro/engine/pdf/page-ranges";
import { expect, test } from "bun:test";

import {
  copyLossMessage,
  filesLossMessage,
  joinPageTexts,
  pageRangeMessage,
  parsePageTexts,
  pdfFileName,
  scannedMessage,
} from "./pdf-text";

function messageFor(text: string, pageCount: number): string | undefined {
  const result = parsePageRanges(text, pageCount);
  return result.ok ? undefined : pageRangeMessage(result.error);
}

test("every page range error gets a plain sentence that names the problem", () => {
  expect(messageFor("", 3)).toBe("Enter the pages, for example 1-3, 5.");
  expect(messageFor("a", 3)).toBe(
    '"a" is not a page or a range. Use page numbers, such as 2 or 4-6.',
  );
  expect(messageFor("3-1", 3)).toBe('"3-1" runs backwards. Put the smaller page number first.');
  expect(messageFor("4", 3)).toBe('This PDF has 3 pages, so "4" is not in it.');
  expect(messageFor("2", 1)).toBe('This PDF has 1 page, so "2" is not in it.');
});

test("the warning lists what a copy loses, and is absent when nothing is", () => {
  expect(copyLossMessage([])).toBeUndefined();
  expect(copyLossMessage(["bookmarks"])).toBe("The new file will not keep its bookmarks.");
  expect(copyLossMessage(["form-fields", "bookmarks", "signature"])).toBe(
    "The new file will not keep its form fields, its bookmarks and its digital signature.",
  );
});

test("the merge warning names each file that loses something, and only those", () => {
  expect(
    filesLossMessage([
      { name: "lease.pdf", losses: ["form-fields"] },
      { name: "plain.pdf", losses: [] },
      { name: "report.pdf", losses: ["bookmarks", "signature"] },
    ]),
  ).toBe(
    "lease.pdf will lose its form fields. report.pdf will lose its bookmarks and its digital signature.",
  );
  expect(filesLossMessage([{ name: "plain.pdf", losses: [] }])).toBeUndefined();
});

test("the output name gets .pdf, falls back when empty, and has no folders", () => {
  expect(pdfFileName("  lease  ", "merged.pdf")).toBe("lease.pdf");
  expect(pdfFileName("Report.PDF", "merged.pdf")).toBe("Report.PDF");
  expect(pdfFileName("   ", "merged.pdf")).toBe("merged.pdf");
  expect(pdfFileName("a/b\\c", "merged.pdf")).toBe("a-b-c.pdf");
});

test("PDF to text's result is parsed strictly, joined by page, and scanned pages are named", () => {
  const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const pages = parsePageTexts(
    bytes({
      pages: [
        { text: "Hello", scanned: false },
        { text: "", scanned: true },
      ],
    }),
  );
  expect(pages).toEqual([
    { text: "Hello", scanned: false },
    { text: "", scanned: true },
  ]);
  for (const bad of [{ pages: [{ text: 1, scanned: false }] }, { pages: "x" }, {}, null]) {
    expect(parsePageTexts(bytes(bad))).toBeUndefined();
  }
  expect(parsePageTexts(new TextEncoder().encode("{"))).toBeUndefined();
  expect(joinPageTexts(pages ?? [])).toBe("Page 1\n\nHello\n\n\nPage 2\n\n");
  expect(scannedMessage(pages ?? [])).toBe("Page 2 looks scanned: almost no text was found there.");
  const page = (scanned: boolean) => ({ text: "", scanned });
  expect(scannedMessage([page(true), page(false), page(true), page(true)])).toBe(
    "Pages 1, 3 and 4 look scanned: almost no text was found there.",
  );
  expect(scannedMessage([page(true)])).toBe(
    "No text found. This PDF looks scanned, so its pages are pictures.",
  );
  expect(scannedMessage([page(false)])).toBeUndefined();
});
