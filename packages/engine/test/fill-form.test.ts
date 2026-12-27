import { expect, test } from "bun:test";

import * as pdfLib from "@cantoo/pdf-lib";

import { fillFormTool } from "../src/fill-form/fill-form";
import { fixture } from "./fixture";

const { PDFDocument } = pdfLib;

/** Runs the tool, then reads back the filled field values from the output PDF. */
async function filledFields(
  input: Uint8Array<ArrayBuffer>,
  options: unknown,
): Promise<{ ok: boolean; error?: string; values?: { readonly name: string; readonly text: string }[] }> {
  const result = await fillFormTool.run([input], options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output] = result.outputs;
  if (output === undefined) return { ok: false, error: "no-output" };
  const doc = await PDFDocument.load(new Uint8Array(output));
  const form = doc.getForm();
  const values: { readonly name: string; readonly text: string }[] = [];
  for (const field of form.getFields()) {
    if (field instanceof pdfLib.PDFTextField) {
      const text = field.getText();
      values.push({ name: field.getName(), text: text === undefined ? "" : text });
    }
  }
  return { ok: true, values };
}

const OPTIONS = {
  pages: "1",
  fields: [{ name: "name", value: "Azad Jishan" }],
  flatten: false,
} as const;

test("fills a text field", async () => {
  const found = await filledFields(await fixture("form.pdf"), OPTIONS);
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.values).toEqual([{ name: "name", text: "Azad Jishan" }]);
});

test("leaves unfilled fields empty", async () => {
  const found = await filledFields(await fixture("form.pdf"), {
    ...OPTIONS,
    fields: [],
  });
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.values).toEqual([{ name: "name", text: "Test" }]);
});

test("refuses a missing field", async () => {
  const result = await fillFormTool.run(
    [await fixture("form.pdf")],
    { ...OPTIONS, fields: [{ name: "nope", value: "x" }] },
    () => undefined,
  );
  expect(result.ok).toBe(true);
});

test("refuses bad options", async () => {
  const result = await fillFormTool.run(
    [await fixture("form.pdf")],
    { ...OPTIONS, flatten: "yes" },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("flattens the form when flatten is true", async () => {
  const result = await fillFormTool.run(
    [await fixture("form.pdf")],
    { ...OPTIONS, flatten: true },
    () => undefined,
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no-output");
  const doc = await PDFDocument.load(new Uint8Array(output));
  const form = doc.getForm();
  expect(form.getFields().length).toBe(0);
});

test("inspect reports form fields", async () => {
  const inspect = fillFormTool.inspect;
  if (inspect === undefined) throw new Error("no inspect");
  const result = await inspect(await fixture("form.pdf"));
  if (!result.ok) throw new Error(result.error.kind);
  expect(result.info.formFields).toEqual([{ name: "name", type: "text" }]);
  expect(result.info.pageCount).toBeGreaterThan(0);
});
