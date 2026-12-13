import { degrees, type PDFPage } from "@cantoo/pdf-lib";

import { fitMark } from "./mark-layout";

// Placing a mark on a page as it is shown (watermark, page numbers): the page's /Rotate applied.

/** The page size as shown, its /Rotate applied. */
export function shownSize(page: PDFPage): { readonly width: number; readonly height: number } {
  const { width, height } = page.getCropBox();
  return page.getRotation().angle % 180 === 0
    ? { width, height }
    : { width: height, height: width };
}

/**
 * Where to draw a mark of `width` x `height` (before turning) so that, on the page as shown, it is
 * turned by `angle`, sits at its grid place (0 to 8, left to right, top to bottom) and fits inside the edge. `fit` (at most 1) shrinks it.
 * The origin and the turn are given in the page's own (stored) space.
 */
export function place(
  page: PDFPage,
  width: number,
  height: number,
  { angle, place: spot }: { readonly angle: number; readonly place: number },
): { x: number; y: number; rotate: ReturnType<typeof degrees>; fit: number } {
  const shown = shownSize(page);
  const radians = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const { centreX, centreY, fit } = fitMark(shown, width, height, { angle, place: spot });
  // The mark turns about its origin (lower left), so the origin sits half the turned mark away.
  const [w, h] = [(width * fit) / 2, (height * fit) / 2];
  const shownX = centreX - (w * cos - h * sin);
  const shownY = centreY - (w * sin + h * cos);
  const box = page.getCropBox();
  const rotation = page.getRotation().angle;
  const turns = ((Math.round(rotation / 90) % 4) + 4) % 4;
  const stored = [
    [box.x + shownX, box.y + shownY],
    [box.x + box.width - shownY, box.y + shownX],
    [box.x + box.width - shownX, box.y + box.height - shownY],
    [box.x + shownY, box.y + box.height - shownX],
  ][turns] ?? [0, 0];
  const [x = 0, y = 0] = stored;
  return { x, y, rotate: degrees(angle + turns * 90), fit };
}
