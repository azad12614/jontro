import { degrees, PDFDocument } from "@cantoo/pdf-lib";

/**
 * A new PDF with the given pages of `sources`, in the order given. Each entry is a source and its
 * 0-based page indices; a page index may repeat (duplicate). `turns`, when given, adds that many
 * degrees clockwise to each page's own rotation (organize). pdf-lib writes no Producer or dates, so the new file says nothing about
 * the tool. Shared by merge and split.
 */
export async function copyPages(
  parts: readonly {
    readonly source: PDFDocument;
    readonly pages: readonly number[];
    readonly turns?: readonly number[];
  }[],
): Promise<Uint8Array<ArrayBuffer>> {
  const target = await PDFDocument.create({ updateMetadata: false });
  for (const { source, pages, turns } of parts) {
    const copied = await target.copyPages(source, [...pages]);
    for (const [index, page] of copied.entries()) {
      const turn = turns?.[index] ?? 0;
      if (turn !== 0) page.setRotation(degrees((page.getRotation().angle + turn) % 360));
      target.addPage(page);
    }
  }
  return ownBytes(await target.save());
}

/** pdf-lib types its output over any buffer; it is a plain ArrayBuffer, so no copy is needed. */
export function ownBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const { buffer } = bytes;
  return buffer instanceof ArrayBuffer
    ? new Uint8Array(buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes);
}
