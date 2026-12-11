import { PDFDocument, PDFInvalidObject } from "@cantoo/pdf-lib";

import { ownBytes } from "../pdf/copy-pages";
import { openWithPassword } from "../pdf/open";
import type { EngineError } from "../worker/protocol";
import type { WorkerTool } from "../worker/serve-tool";

/**
 * Unlock PDF (PRD tool 9, D-077). One encrypted input. Options: `{ password }`, the user or the
 * owner password the person knows. Output: the same PDF with no encryption. A PDF with no
 * encryption is refused (`not-protected`): there is nothing to unlock. No password is ever guessed.
 */
export const unlockTool: WorkerTool = {
  name: "unlock-pdf",
  async inspect(input) {
    const checked = await checkEncrypted(input);
    if (!checked.ok) return checked;
    return { ok: true, info: { pageCount: checked.pageCount, losses: [] } };
  },
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const password = parsePassword(options);
    if (input === undefined || inputs.length !== 1 || password === undefined) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const checked = await checkEncrypted(input);
    if (!checked.ok) return checked;
    const opened = await openWithPassword(input, password);
    if (!opened.ok) return opened;
    reportProgress(0.5);
    return { ok: true, outputs: [await saveUnlocked(opened.pdf)] };
  },
};

/**
 * Saves a decrypted PDF. The old cross-reference stream cannot be read after decryption, so pdf-lib
 * keeps it as an invalid object and writes it back, `/Encrypt` and all: then pdf-lib (and every
 * other tool here) takes the output as protected again. Nothing that cannot be read is worth keeping.
 */
async function saveUnlocked(pdf: PDFDocument): Promise<Uint8Array<ArrayBuffer>> {
  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (object instanceof PDFInvalidObject) pdf.context.delete(ref);
  }
  return ownBytes(await pdf.save());
}

async function checkEncrypted(
  input: Uint8Array,
): Promise<
  | { readonly ok: true; readonly pageCount: number }
  | { readonly ok: false; readonly error: EngineError }
> {
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(input, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    return { ok: false, error: { kind: "broken-pdf" } };
  }
  if (!pdf.isEncrypted) return { ok: false, error: { kind: "not-protected" } };
  return { ok: true, pageCount: pdf.getPageCount() };
}

function parsePassword(options: unknown): string | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  return "password" in options && typeof options.password === "string"
    ? options.password
    : undefined;
}
