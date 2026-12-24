import { expect, test } from "bun:test";

import { PDFDocument, PDFName } from "@cantoo/pdf-lib";

import { inspectorTool, inspectReport, readFonts } from "../src/inspector/inspector";
import { oldVersions, pdfDate } from "../src/inspector/read-pdf";
import { fixture } from "./fixture";

/** The report as { section: { label: value } }. */
async function report(name: string): Promise<Record<string, Record<string, string>>> {
  const sections = await inspectReport(await fixture(name));
  return Object.fromEntries(
    (sections ?? []).map(({ title, rows }) => [title, Object.fromEntries(rows)]),
  );
}

test("a plain PDF: file, page sizes, fonts, no encryption", async () => {
  const { File, Pages, Fonts, Security } = await report("long.pdf");
  expect(File).toMatchObject({ "PDF version": "1.7", Pages: "40" });
  expect(Pages).toEqual({ "A4 portrait": "40 pages" });
  expect(Fonts).toEqual({ Helvetica: "Not embedded" });
  expect(Security).toEqual({ Encrypted: "No" });
});

test("hidden data: Info fields, XMP, document ID, embedded files, comment authors, old versions", async () => {
  expect((await report("rich-metadata.pdf"))["Hidden data"]).toEqual({
    Title: "Info Title",
    Author: "Info Author",
    Creator: "Info Creator",
    Producer: "Info Producer",
    "XMP metadata": "1 KB",
    "Document ID": "Yes",
    "Embedded files": "1",
    "Comment authors": "Annot Author",
    "Old saved versions": "0",
  });
  expect((await report("incremental-update.pdf"))["Hidden data"]?.["Old saved versions"]).toBe("1");
});

test("size breakdown: images, fonts, content, metadata, rest, total", async () => {
  const sections = await report("scanned.pdf");
  const breakdown = sections["Size breakdown"];
  expect(breakdown).toBeDefined();
  const total = breakdown?.Total ?? "";
  expect(total).toMatch(/\d+( KB| MB)/);
  expect(breakdown?.Images).not.toBe("None");
});

test("a protected PDF shows File and Security only, and whether it needs a password", async () => {
  const restricted = await report("restricted.pdf");
  expect(Object.keys(restricted)).toEqual(["File", "Security"]);
  expect(restricted.Security).toEqual({
    Encrypted: "Yes, AES-256",
    "Password to open": "No",
    Limits: "printing, copying text, changes, comments, filling forms, page assembly",
  });
  expect((await report("restricted-rc4.pdf")).Security?.Encrypted).toBe("Yes, RC4 128-bit");
  expect((await report("user-password.pdf")).Security?.["Password to open"]).toBe("Yes");
});

test("fonts: a subset tag is dropped, and a font file means embedded", async () => {
  const pdf = await PDFDocument.create();
  const file = pdf.context.register(pdf.context.stream("font bytes"));
  const descriptor = pdf.context.register(pdf.context.obj({ FontFile2: file }));
  pdf.context.register(
    pdf.context.obj({
      Type: "Font",
      Subtype: "TrueType",
      BaseFont: PDFName.of("ABCDEF+Hind-Regular"),
      FontDescriptor: descriptor,
    }),
  );
  expect(readFonts(pdf)).toEqual([{ name: "Hind-Regular", embedded: true }]);
});

test("old versions: a startxref inside a stream is not counted", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.context.register(pdf.context.stream("an attached PDF: startxref 9 %%EOF"));
  const bytes = await pdf.save({ useObjectStreams: false });
  const reread = await PDFDocument.load(bytes, { updateMetadata: false });
  expect(oldVersions(reread, bytes)).toBe(0);
  const twice = new Uint8Array([...bytes, ...new TextEncoder().encode("\nstartxref\n0\n%%EOF\n")]);
  expect(oldVersions(reread, twice)).toBe(1);
});

test("helpers: PDF dates", () => {
  expect(pdfDate("D:20261211093000+06'00'")).toBe("2026-12-11 09:30");
  expect(pdfDate("D:2026")).toBe("2026");
  expect(pdfDate("yesterday")).toBe("yesterday");
});

test("the tool refuses options and a non-PDF", async () => {
  const run = async (input: Uint8Array<ArrayBuffer>, options: unknown) => {
    const result = await inspectorTool.run([input], options, () => undefined);
    return result.ok ? "ok" : result.error.kind;
  };
  expect(await run(await fixture("hello.pdf"), undefined)).toBe("ok");
  expect(await run(await fixture("hello.pdf"), {})).toBe("invalid-options");
  expect(await run(await fixture("transparent.png"), undefined)).toBe("broken-pdf");
});
