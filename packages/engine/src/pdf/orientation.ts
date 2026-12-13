// A PDF reader ignores EXIF, so a turned JPG keeps its bytes and only its drawing turns.
import type { Orientation } from "../image/exif";

/**
 * Where each orientation sends the stored image, as (dx, dy) in the shown box, both 0 to 1 from the
 * top left, written as [u, v, constant] over the stored image's (u, v), 0 to 1 from the bottom left.
 */
const SHOWN: Record<Orientation, readonly [readonly number[], readonly number[]]> = {
  1: [
    [1, 0, 0],
    [0, -1, 1],
  ],
  2: [
    [-1, 0, 1],
    [0, -1, 1],
  ],
  3: [
    [-1, 0, 1],
    [0, 1, 0],
  ],
  4: [
    [1, 0, 0],
    [0, 1, 0],
  ],
  5: [
    [0, -1, 1],
    [1, 0, 0],
  ],
  6: [
    [0, 1, 0],
    [1, 0, 0],
  ],
  7: [
    [0, 1, 0],
    [-1, 0, 1],
  ],
  8: [
    [0, -1, 1],
    [-1, 0, 1],
  ],
};

/** The PDF matrix that draws the image's unit square into the box (x, y, width, height), shown upright. */
export function orientationMatrix(
  orientation: Orientation,
  x: number,
  y: number,
  width: number,
  height: number,
): [number, number, number, number, number, number] {
  const [[xu = 0, xv = 0, x0 = 0], [yu = 0, yv = 0, y0 = 0]] = SHOWN[orientation];
  return [
    width * xu,
    -height * yu,
    width * xv,
    -height * yv,
    x + width * x0,
    y + height * (1 - y0),
  ];
}
