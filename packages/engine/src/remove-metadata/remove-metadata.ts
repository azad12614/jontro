import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  type PDFObject,
  PDFRef,
  PDFStream,
} from "@cantoo/pdf-lib";

import { hiddenDataRows } from "../inspector/read-pdf";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import type { WorkerTool } from "../worker/serve-tool";

const name = PDFName.of;

/**
 * Remove PDF metadata (PRD tool 12, D-083). One input. Options: `{ keepAttachments }`. Output: the
 * cleaned PDF, then the hidden data left in it, in the inspector's report JSON (one section).
 * `inspect` adds the hidden data rows before the run.
 */
export const removeMetadataTool: WorkerTool = {
  name: "remove-pdf-metadata",
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    // The pages stay as they are; only a digital signature breaks, as the file is rewritten.
    const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
    const info = {
      pageCount: opened.pdf.getPageCount(),
      losses,
      hiddenData: hiddenDataRows(opened.pdf, input),
    };
    return { ok: true, info };
  },
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const keepAttachments = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || keepAttachments === undefined) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    removeMetadata(opened.pdf, keepAttachments);
    reportProgress(0.5);
    // No object streams: every name left is plain in the bytes, so a search proves it is gone.
    const output = ownBytes(await opened.pdf.save({ useObjectStreams: false }));
    const left = await PDFDocument.load(output, { updateMetadata: false });
    const rows = hiddenDataRows(left, output);
    const report = JSON.stringify({ sections: [{ title: "Hidden data left", rows }] });
    return { ok: true, outputs: [output, new TextEncoder().encode(report)] };
  },
};

/** Removes every kind of hidden data in place (D-083). How the pages look does not change. */
function removeMetadata(pdf: PDFDocument, keepAttachments: boolean): void {
  const { context, catalog } = pdf;
  delete context.trailerInfo.Info;
  delete context.trailerInfo.ID;
  // XMP and editors' private data can sit on any object: the catalog, a page, an image, a font.
  for (const [, object] of context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFStream ? object.dict : object;
    if (!(dict instanceof PDFDict)) continue;
    dict.delete(name("Metadata"));
    dict.delete(name("PieceInfo"));
  }
  if (!keepAttachments) {
    catalog.lookupMaybe(name("Names"), PDFDict)?.delete(name("EmbeddedFiles"));
    catalog.delete(name("AF"));
  }
  for (const page of pdf.getPages()) {
    const annotations = page.node.Annots();
    if (annotations === undefined) continue;
    for (let index = annotations.size() - 1; index >= 0; index--) {
      const annotation = annotations.lookupMaybe(index, PDFDict);
      if (annotation === undefined) continue;
      const subtype = annotation.lookupMaybe(name("Subtype"), PDFName)?.decodeText();
      if (subtype === "FileAttachment" && !keepAttachments) {
        annotations.remove(index);
        continue;
      }
      // A form field's /T is its name, which the form needs; on markup /T is the author.
      if (subtype !== "Widget") annotation.delete(name("T"));
      annotation.delete(name("M"));
      annotation.delete(name("CreationDate"));
    }
  }
  dropUnreachable(pdf);
}

/**
 * pdf-lib writes every object it read, linked or not, so the old Info of an earlier saved version
 * or a removed attachment would stay in the bytes. Only what the catalog reaches is kept.
 */
function dropUnreachable(pdf: PDFDocument): void {
  const { context } = pdf;
  const reached = new Set<string>();
  const pending: (PDFObject | undefined)[] = [context.trailerInfo.Root];
  while (pending.length > 0) {
    const object = pending.pop();
    if (object instanceof PDFRef) {
      if (reached.has(object.tag)) continue;
      reached.add(object.tag);
      pending.push(context.lookup(object));
    } else if (object instanceof PDFStream) {
      pending.push(object.dict);
    } else if (object instanceof PDFDict) {
      pending.push(...object.entries().map(([, value]) => value));
    } else if (object instanceof PDFArray) {
      pending.push(...object.asArray());
    }
  }
  let largest = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (reached.has(ref.tag)) largest = Math.max(largest, ref.objectNumber);
    else context.delete(ref);
  }
  // The trailer's /Size follows the largest number left, not the one before the cleaning.
  context.largestObjectNumber = largest;
}

function parseOptions(options: unknown): boolean | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  return "keepAttachments" in options && typeof options.keepAttachments === "boolean"
    ? options.keepAttachments
    : undefined;
}
