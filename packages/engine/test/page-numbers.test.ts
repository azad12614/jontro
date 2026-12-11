import { expect, test } from "bun:test";

import { pageNumbersTool } from "../src/page-numbers/page-numbers";
import { stampLine } from "../src/page-numbers/stamp-line";
import { openPdfjs, readPageText } from "../src/pdf/pdfjs";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

const stamp = {
  pages: "1-",
  format: "page-of",
  prefix: "",
  text: "",
  date: null,
  start: 1,
  place: 7,
  size: "medium",
} as const;

/** Runs the tool, then reads each page's text back with PDF.js. */
async function texts(name: string, options: unknown): Promise<string[] | string> {
  const result = await pageNumbersTool.run([await fixture(name)], options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");
  const opened = await openPdfjs(new Uint8Array(output));
  if (!opened.ok) throw new Error("open");
  const { pdf, close } = opened.document;
  const all = [];
  for (let page = 1; page <= pdf.numPages; page++) all.push(await readPageText(pdf, page));
  await close();
  return all;
}

test("the line joins text, number and date; numbers count the chosen pages from start", () => {
  expect(stampLine({ ...stamp, text: " Confidential ", date: "2026-12-11" }, 3, 9)).toBe(
    "Confidential · Page 3 of 9 · 2026-12-11",
  );
  expect(stampLine({ ...stamp, format: "slash" }, 2, 5)).toBe("2 / 5");
  expect(stampLine({ ...stamp, format: "bates", prefix: "ACME" }, 42, 50)).toBe("ACME000042");
});

test("chosen pages are stamped in order from the start number; others are left alone", async () => {
  const result = await texts("long.pdf", { ...stamp, pages: "3-5", start: 10 });
  if (typeof result === "string") throw new Error(result);
  expect(result[1]).not.toContain("Page");
  expect(result[2]).toContain("Page 10 of 12");
  expect(result[4]).toContain("Page 12 of 12");
  expect(result[5]).not.toContain("of 12");
});

test("non-Latin text, a prefix outside Bates or a bad option is refused", async () => {
  expect(await texts("hello.pdf", { ...stamp, text: "গোপন" })).toBe("non-latin-text");
  expect(await texts("hello.pdf", { ...stamp, prefix: "X" })).toBe("invalid-options");
  expect(await texts("hello.pdf", { ...stamp, place: 4 })).toBe("invalid-options");
  expect(await texts("hello.pdf", { ...stamp, date: "11/12/2026" })).toBe("invalid-options");
  expect(await texts("hello.pdf", { ...stamp, start: -1 })).toBe("invalid-options");
  expect(await texts("restricted.pdf", stamp)).toBe("protected-pdf");
});
