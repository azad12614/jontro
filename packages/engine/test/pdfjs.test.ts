import { expect, test } from "bun:test";

import { readPageText } from "../src/pdf/pdfjs";

async function readFixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

test("reads the text of a page", async () => {
  expect(await readPageText(await readFixture("hello.pdf"), 1)).toContain("Hello");
});

// TECH.md claim (D-037): readers accept %PDF- within the first 1024 bytes. Poppler was checked in M1.
test("opens a PDF whose header comes after junk bytes", async () => {
  expect(await readPageText(await readFixture("junk-before-header.pdf"), 1)).toContain("Hello");
});
