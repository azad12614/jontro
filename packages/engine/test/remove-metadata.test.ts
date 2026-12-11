import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { removeMetadataTool } from "../src/remove-metadata/remove-metadata";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function clean(name: string, keepAttachments = false) {
  const result = await removeMetadataTool.run(
    [await fixture(name)],
    { keepAttachments },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [pdf, left] = result.outputs;
  if (pdf === undefined || left === undefined) throw new Error("missing output");
  const text = new TextDecoder("latin1").decode(pdf);
  const rows: unknown = JSON.parse(new TextDecoder().decode(left));
  return { pdf, text, rows };
}

const NONE_LEFT = {
  sections: [
    {
      title: "Hidden data left",
      rows: [
        ["XMP metadata", "None"],
        ["Document ID", "None"],
        ["Embedded files", "0"],
        ["Comment authors", "None"],
        ["Old saved versions", "0"],
      ],
    },
  ],
};

test("every value is gone from the bytes, not only unlinked", async () => {
  const { text, rows } = await clean("rich-metadata.pdf");
  for (const value of ["Info", "Xmp Author", "Annot Author", "notes.txt", "/EmbeddedFile", "/ID"]) {
    expect(text).not.toContain(value);
  }
  expect(rows).toEqual(NONE_LEFT);
});

test("an earlier saved version goes too", async () => {
  const { pdf, text, rows } = await clean("incremental-update.pdf");
  for (const value of ["Old Title", "Old Author", "New Title"]) expect(text).not.toContain(value);
  expect(rows).toEqual(NONE_LEFT);
  // The trailer size follows the objects that are left.
  const reread = await PDFDocument.load(pdf, { updateMetadata: false });
  const largest = Math.max(
    ...reread.context.enumerateIndirectObjects().map(([ref]) => ref.objectNumber),
  );
  expect(reread.context.trailerInfo.Size?.toString()).toBe(String(largest + 1));
});

test("attachments can be kept, and the comment stays without its author", async () => {
  const { pdf, text } = await clean("rich-metadata.pdf", true);
  expect(text).toContain("notes.txt");
  expect(text).not.toContain("Annot Author");
  const reread = await PDFDocument.load(pdf, { updateMetadata: false });
  expect(reread.getPage(0).node.Annots()?.size()).toBe(1);
});

test("form field names stay: the form needs them", async () => {
  const { pdf } = await clean("form.pdf");
  const names = (await PDFDocument.load(pdf, { updateMetadata: false }))
    .getForm()
    .getFields()
    .map((field) => field.getName());
  expect(names.length).toBeGreaterThan(0);
});

test("inspect gives the hidden data rows; a protected PDF and bad options are refused", async () => {
  const inspected = await removeMetadataTool.inspect?.(await fixture("rich-metadata.pdf"));
  expect(inspected?.ok && inspected.info.hiddenData?.[1]).toEqual(["Author", "Info Author"]);
  const run = async (name: string, options: unknown) => {
    const result = await removeMetadataTool.run([await fixture(name)], options, () => undefined);
    return result.ok ? "ok" : result.error.kind;
  };
  expect(await run("restricted.pdf", { keepAttachments: false })).toBe("protected-pdf");
  expect(await run("hello.pdf", {})).toBe("invalid-options");
  expect(await run("hello.pdf", { keepAttachments: "no" })).toBe("invalid-options");
});
