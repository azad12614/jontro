// Placed size of images on pages, read from PDF.js's operator list (TECH.md, step 3b).
// Walks each page's content-stream operators, tracks the CTM, and records the size each
// image XObject is drawn at. The result lets Compress PDF downsample by placed size rather
// than by the full page.
import { PDFDict, PDFName, PDFRef } from "@cantoo/pdf-lib";
import { OPS, type PDFPageProxy } from "pdfjs-dist";

/** One image placement: the XObject name and the size it is drawn at, in points. */
interface Placement {
  readonly xobjectName: string;
  readonly sx: number;
  readonly sy: number;
}

/** For each image indirect-object tag, the max placed size (max of width/height in points). */
export type ImageMaxPlaced = Map<string, number>;

/** CTM as [a, b, c, d, e, f]. */
type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(m1: number[], m2: number[]): number[] {
  const [a1 = 0, b1 = 0, c1 = 0, d1 = 0, e1 = 0, f1 = 0] = m1;
  const [a2 = 0, b2 = 0, c2 = 0, d2 = 0, e2 = 0, f2 = 0] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function normalizeArgs(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Walk one page's operator list and return its image placements. */
async function pagePlacements(page: PDFPageProxy): Promise<readonly Placement[]> {
  const { fnArray, argsArray } = await page.getOperatorList();
  const placements: Placement[] = [];
  const stack: number[][] = [];
  let ctm: number[] = [...IDENTITY];

  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i];
    const args = normalizeArgs(argsArray[i]);

    switch (op) {
      case OPS.save:
        stack.push([...ctm]);
        ctm = [...ctm];
        break;
      case OPS.restore:
        ctm = stack.pop() ?? [...IDENTITY];
        break;
      case OPS.transform: {
        const a = asNumber(args[0]);
        const b = asNumber(args[1]);
        const c = asNumber(args[2]);
        const d = asNumber(args[3]);
        const e = asNumber(args[4]);
        const f = asNumber(args[5]);
        if (
          a === undefined ||
          b === undefined ||
          c === undefined ||
          d === undefined ||
          e === undefined ||
          f === undefined
        )
          break;
        ctm = multiply(ctm, [a, b, c, d, e, f]);
        break;
      }
      case OPS.paintImageXObject: {
        const xobjectName = asString(args[0]);
        if (xobjectName === undefined) break;
        const sx = ctm[0] ?? 0;
        const sy = ctm[3] ?? 0;
        placements.push({ xobjectName, sx: Math.abs(sx), sy: Math.abs(sy) });
        break;
      }
      default:
        break;
    }
  }

  return placements;
}

/** Map each image indirect object to the max size it is placed at, in points. */
export async function computeImageMaxPlaced(
  pdf: { getPages: () => readonly { readonly node: PDFDict }[] },
  pdfjsDoc: { readonly numPages: number; getPage: (n: number) => Promise<PDFPageProxy> },
): Promise<ImageMaxPlaced> {
  const maxPlaced = new Map<string, number>();
  const pageCount = pdfjsDoc.numPages;

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdfjsDoc.getPage(pageNum);
    const placements = await pagePlacements(page);
    if (placements.length === 0) continue;

    // Map XObject names to PDFRefs for this page.
    const pdfPage = pdf.getPages()[pageNum - 1];
    if (pdfPage === undefined) continue;
    const resources = pdfPage.node.lookupMaybe(PDFName.of("Resources"), PDFDict);
    if (resources === undefined) continue;
    const xobjects = resources.lookupMaybe(PDFName.of("XObject"), PDFDict);
    if (xobjects === undefined) continue;

    for (const placement of placements) {
      const ref = xobjects.get(PDFName.of(placement.xobjectName));
      if (!(ref instanceof PDFRef)) continue;
      const tag = ref.tag;
      const placed = Math.max(placement.sx, placement.sy);
      const prev = maxPlaced.get(tag);
      if (prev === undefined || placed > prev) maxPlaced.set(tag, placed);
    }
  }

  return maxPlaced;
}
