import {
  PDFButton,
  PDFCheckBox,
  PDFDropdown,
  PDFField,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from "@cantoo/pdf-lib";

import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { shownSize } from "../pdf/place";
import type { WorkerTool } from "../worker/serve-tool";

/** One form field value to fill: the field's name and the value to fill it with. */
interface FormFieldValue {
  readonly name: string;
  readonly value: string;
}

/** Fill PDF forms (PLAN.md v1.2 step 3). One PDF. Options: `{ pages, fields, flatten }`. */
interface FillFormOptions {
  readonly pages: string;
  readonly fields: readonly FormFieldValue[];
  readonly flatten: boolean;
}

export const fillFormTool: WorkerTool = {
  name: "fill-pdf-forms",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const form = opened.pdf.getForm();
    const fields = form
      .getFields()
      .map((field) => ({ name: field.getName(), type: fieldType(field) }));
    const pageSizes = opened.pdf.getPages().map((page) => shownSize(page));
    return {
      ok: true,
      info: {
        pageCount: opened.pdf.getPageCount(),
        losses: copyLosses(opened.pdf),
        pageSizes,
        formFields: fields,
      },
    };
  },
  async run(inputs, options, reportProgress) {
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const form = opened.pdf.getForm();
    for (const { name, value } of parsed.fields) {
      const field = form.getFieldMaybe(name);
      if (field === undefined) continue;
      if (isTextField(field)) field.setText(value);
      else if (isCheckBox(field)) {
        if (isChecked(value)) field.check();
        else field.uncheck();
      } else if (isDropdown(field) || isOptionList(field) || isRadioGroup(field)) {
        if (field.getOptions().includes(value)) field.select(value);
      }
      // Button fields cannot be filled with a value; skip them.
    }
    if (parsed.flatten) form.flatten();
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await opened.pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): FillFormOptions | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  const keys = Object.keys(options);
  if (keys.length !== 3) return undefined;
  if (!("pages" in options) || !("fields" in options) || !("flatten" in options)) return undefined;
  if (typeof options.pages !== "string") return undefined;
  if (!Array.isArray(options.fields)) return undefined;
  if (typeof options.flatten !== "boolean") return undefined;
  const fields: readonly unknown[] = options.fields;
  for (const field of fields) {
    if (typeof field !== "object" || field === null) return undefined;
    const fkeys = Object.keys(field);
    if (fkeys.length !== 2) return undefined;
    if (!("name" in field) || !("value" in field)) return undefined;
    if (typeof field.name !== "string" || typeof field.value !== "string") return undefined;
  }
  return { pages: options.pages, fields: options.fields, flatten: options.flatten };
}

function isTextField(field: PDFField): field is PDFTextField {
  return field instanceof PDFTextField;
}

function isCheckBox(field: PDFField): field is PDFCheckBox {
  return field instanceof PDFCheckBox;
}

function isDropdown(field: PDFField): field is PDFDropdown {
  return field instanceof PDFDropdown;
}

function isOptionList(field: PDFField): field is PDFOptionList {
  return field instanceof PDFOptionList;
}

function isRadioGroup(field: PDFField): field is PDFRadioGroup {
  return field instanceof PDFRadioGroup;
}

function fieldType(field: PDFField): string {
  if (field instanceof PDFTextField) return "text";
  if (field instanceof PDFCheckBox) return "checkbox";
  if (field instanceof PDFButton) return "button";
  if (field instanceof PDFDropdown) return "dropdown";
  if (field instanceof PDFOptionList) return "option-list";
  if (field instanceof PDFRadioGroup) return "radio-group";
  return "unknown";
}

function isChecked(value: string): boolean {
  return value === "true" || value === "1" || value === "on" || value === "yes";
}
