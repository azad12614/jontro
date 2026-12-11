import { expect, test } from "bun:test";

import { openPdfjs, readPageText } from "../src/pdf/pdfjs";

async function readFixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function textOf(name: string): Promise<unknown> {
  const opened = await openPdfjs(await readFixture(name));
  if (!opened.ok) return opened.error;
  try {
    return await readPageText(opened.document.pdf, 1);
  } finally {
    await opened.document.close();
  }
}

test("reads the text of a page", async () => {
  expect(await textOf("hello.pdf")).toContain("Hello");
});

// TECH.md claim (D-037): readers accept %PDF- within the first 1024 bytes. Poppler was checked in M1.
test("opens a PDF whose header comes after junk bytes", async () => {
  expect(await textOf("junk-before-header.pdf")).toContain("Hello");
});

test("refuses every encrypted PDF, which PDF.js alone would open when restricted (D-066)", async () => {
  for (const name of ["restricted.pdf", "restricted-rc4.pdf", "user-password.pdf"]) {
    expect(await textOf(name)).toEqual({ kind: "protected-pdf" });
  }
});

test("a file that is not a PDF is broken", async () => {
  expect(await textOf("transparent.png")).toEqual({ kind: "broken-pdf" });
});
