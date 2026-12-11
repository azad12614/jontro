import { describe, expect, test } from "bun:test";

import { copyLosses, openPdf, openWithPassword } from "../src/pdf/open";

async function readFixture(name: string): Promise<Uint8Array> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function pageCount(name: string, password?: string): Promise<unknown> {
  const bytes = await readFixture(name);
  const opened =
    password === undefined ? await openPdf(bytes) : await openWithPassword(bytes, password);
  return opened.ok ? opened.pdf.getPageCount() : opened.error;
}

describe("openPdf", () => {
  test("opens plain PDFs, and one whose header comes after junk", async () => {
    expect(await pageCount("hello.pdf")).toBe(1);
    expect(await pageCount("scanned.pdf")).toBe(2);
    expect(await pageCount("junk-before-header.pdf")).toBe(1);
  });

  test("refuses every encrypted PDF, restricted ones too (D-066)", async () => {
    for (const name of ["restricted.pdf", "restricted-rc4.pdf", "user-password.pdf"]) {
      expect(await pageCount(name)).toEqual({ kind: "protected-pdf" });
    }
  });

  test("rejects a file that only starts like a PDF, and a file that is not one", async () => {
    const fake = new TextEncoder().encode("%PDF-1.7\nnot really a pdf");
    expect(await openPdf(fake)).toEqual({ ok: false, error: { kind: "broken-pdf" } });
    expect(await pageCount("transparent.png")).toEqual({ kind: "broken-pdf" });
  });

  test("leaves the metadata alone", async () => {
    const opened = await openPdf(await readFixture("rich-metadata.pdf"));
    expect(opened.ok && opened.pdf.getProducer()).toBe("Info Producer");
  });
});

describe("openWithPassword", () => {
  test("opens a user-password PDF with the user or the owner password", async () => {
    expect(await pageCount("user-password.pdf", "jontro")).toBe(1);
    expect(await pageCount("user-password.pdf", "jontro-owner")).toBe(1);
  });

  test("opens a restricted PDF only with its owner password (AES-256 and RC4)", async () => {
    for (const name of ["restricted.pdf", "restricted-rc4.pdf"]) {
      expect(await pageCount(name, "")).toEqual({ kind: "needs-password" });
      expect(await pageCount(name, "nope")).toEqual({ kind: "wrong-password" });
      expect(await pageCount(name, "jontro-owner")).toBe(1);
    }
  });

  test("asks for a missing password and rejects a wrong one", async () => {
    expect(await pageCount("user-password.pdf", "")).toEqual({ kind: "needs-password" });
    expect(await pageCount("user-password.pdf", "nope")).toEqual({ kind: "wrong-password" });
  });
});

describe("copyLosses", () => {
  async function losses(name: string): Promise<unknown> {
    const opened = await openPdf(await readFixture(name));
    return opened.ok ? copyLosses(opened.pdf) : opened.error;
  }

  test("names form fields, bookmarks and a signature", async () => {
    expect(await losses("form.pdf")).toEqual(["form-fields"]);
    expect(await losses("bookmarks.pdf")).toEqual(["bookmarks"]);
    expect(await losses("signed.pdf")).toEqual(["signature"]);
  });

  test("finds nothing to lose in a plain PDF", async () => {
    expect(await losses("hello.pdf")).toEqual([]);
    expect(await losses("scanned.pdf")).toEqual([]);
  });
});
