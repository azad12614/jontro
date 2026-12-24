// Where a mark lands on a page, and the fixed sizes and colours of D-080 and D-081. No pdf-lib here:
// the engine draws with it, and the page's preview uses the same numbers.

export const WATERMARK_SIZES = { small: 24, medium: 48, large: 72 } as const;
/** Red, green and blue, each 0 to 1. */
export const WATERMARK_COLORS = {
  gray: [0.45, 0.45, 0.45],
  red: [0.75, 0.1, 0.1],
  blue: [0.1, 0.25, 0.65],
} as const;
export const STAMP_SIZES = { small: 9, medium: 11, large: 14 } as const;
/** Helvetica and Helvetica Bold: the height above the baseline, as a share of the size. */
export const HELVETICA_ASCENDER = 0.718;
/** Hind Siliguri 600: its ascent above the baseline, as a share of the size. */
export const HIND_SILIGURI_ASCENDER = 1.116;

/** A mark keeps half an inch from the page edge and fits inside the rest. */
const EDGE = 36;

/**
 * The centre of a mark of `width` x `height` (before turning) on a page as shown, measured from the
 * lower left, for its grid place (0 to 8, left to right, top to bottom). `fit` (at most 1) shrinks
 * the turned mark to stay inside the edge.
 */
export function fitMark(
  shown: { readonly width: number; readonly height: number },
  width: number,
  height: number,
  { angle, place }: { readonly angle: number; readonly place: number },
): { centreX: number; centreY: number; fit: number } {
  const radians = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const boundsWidth = width * cos + height * sin;
  const boundsHeight = width * sin + height * cos;
  // On a page under 144pt, the edge shrinks to a quarter of the short side, so `fit` stays positive.
  const edge = Math.min(EDGE, Math.min(shown.width, shown.height) / 4);
  const fit = Math.min(
    1,
    (shown.width - 2 * edge) / boundsWidth,
    (shown.height - 2 * edge) / boundsHeight,
  );
  const [halfWidth, halfHeight] = [(boundsWidth * fit) / 2, (boundsHeight * fit) / 2];
  const column = place % 3;
  const row = Math.floor(place / 3);
  const centreX = [edge + halfWidth, shown.width / 2, shown.width - edge - halfWidth][column] ?? 0;
  const centreY = [shown.height - edge - halfHeight, shown.height / 2, edge + halfHeight][row] ?? 0;
  return { centreX, centreY, fit };
}
