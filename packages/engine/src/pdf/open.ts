import {
  EncryptedPDFError,
  PDFAcroSignature,
  PDFDict,
  PDFDocument,
  PDFName,
} from "@cantoo/pdf-lib";

import type { CopyLoss, EngineError, FileInfo } from "../worker/protocol";

type PdfOpenError = Extract<
  EngineError,
  | { kind: "protected-pdf" }
  | { kind: "needs-password" }
  | { kind: "wrong-password" }
  | { kind: "broken-pdf" }
>;

export type PdfOpenResult =
  | { readonly ok: true; readonly pdf: PDFDocument }
  | { readonly ok: false; readonly error: PdfOpenError };

// Metadata stays as it is in both: without `updateMetadata: false`, pdf-lib writes its own Producer.

/**
 * Opens a PDF for every tool but Unlock. An encrypted PDF is refused, even one that opens with no
 * password and only limits printing or copying: saving it would drop its protection (D-066).
 */
export async function openPdf(bytes: Uint8Array): Promise<PdfOpenResult> {
  try {
    return readable(await PDFDocument.load(bytes, { updateMetadata: false }));
  } catch (error) {
    if (error instanceof EncryptedPDFError) return { ok: false, error: { kind: "protected-pdf" } };
    // Fail safe: anything else pdf-lib throws means the file cannot be trusted as a PDF.
    return { ok: false, error: { kind: "broken-pdf" } };
  }
}

/**
 * Opens an encrypted PDF with the password the person knows (Unlock). An empty password is never
 * tried, so a restricted PDF (no user password) opens only with its owner password (D-066).
 */
export async function openWithPassword(
  bytes: Uint8Array,
  password: string,
): Promise<PdfOpenResult> {
  if (password === "") return { ok: false, error: { kind: "needs-password" } };
  try {
    return readable(await PDFDocument.load(bytes, { password, updateMetadata: false }));
  } catch (error) {
    // shortcut: pdf-lib reports a wrong password only as a plain Error message, so it is matched by
    // text. Match loosely so a reworded message still surfaces as wrong-password instead of
    // silently becoming broken-pdf.
    if (error instanceof Error && /password/i.test(error.message)) {
      return { ok: false, error: { kind: "wrong-password" } };
    }
    return { ok: false, error: { kind: "broken-pdf" } };
  }
}

/**
 * pdf-lib reads the page tree lazily, so a file with a PDF header but no valid catalog loads fine
 * and throws later. Reading the page count here (inside the caller's try) makes it fail now.
 */
function readable(pdf: PDFDocument): PdfOpenResult {
  return pdf.getPageCount() === 0
    ? { ok: false, error: { kind: "broken-pdf" } }
    : { ok: true, pdf };
}

/** Every PDF tool's `inspect` (D-067): the page count for the page range field, and what a copy loses. */
export async function inspectPdf(
  input: Uint8Array,
): Promise<
  | { readonly ok: true; readonly info: FileInfo }
  | { readonly ok: false; readonly error: PdfOpenError }
> {
  const opened = await openPdf(input);
  if (!opened.ok) return opened;
  return {
    ok: true,
    info: { pageCount: opened.pdf.getPageCount(), losses: copyLosses(opened.pdf) },
  };
}

export function copyLosses(pdf: PDFDocument): CopyLoss[] {
  const losses: CopyLoss[] = [];
  const fields =
    pdf.catalog
      .getAcroForm()
      ?.getAllFields()
      .map(([field]) => field) ?? [];
  if (fields.some((field) => !(field instanceof PDFAcroSignature))) losses.push("form-fields");
  const outlines = pdf.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict);
  if (outlines?.has(PDFName.of("First"))) losses.push("bookmarks");
  // An empty signature field is only a form field to fill; a signed one has a value.
  if (fields.some((field) => field instanceof PDFAcroSignature && field.V() !== undefined)) {
    losses.push("signature");
  }
  return losses;
}
