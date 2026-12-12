// The target-size search of Compress image (D-091): quality goes down to a floor first, then the
// pixel size goes down step by step until the file fits. Kept apart from the canvas, so Bun tests it.

/** The lowest quality the search uses. Below it, smaller pixels look better than more artefacts. */
export const QUALITY_FLOOR = 0.5;

/** Quality halvings between the floor and the top: close enough, at 5 more encodes at most. */
const QUALITY_STEPS = 5;

/** Encodes the image at a share of its full size (0 to 1) and a quality (0 to 1). */
export type EncodeAt = (scale: number, quality: number) => Promise<Uint8Array<ArrayBuffer>>;

/**
 * The best encode that fits in `target` bytes: the highest quality up to `top` that fits at full
 * size, else the largest size that fits at the floor. `lossy` is false for PNG, where quality does
 * nothing. Stops at a 1-pixel long side, so it always ends; that last encode may still not fit.
 */
export async function fitTarget({
  encodeAt,
  target,
  top,
  lossy,
  longSide,
}: {
  readonly encodeAt: EncodeAt;
  readonly target: number;
  readonly top: number;
  readonly lossy: boolean;
  readonly longSide: number;
}): Promise<Uint8Array<ArrayBuffer>> {
  let best = await encodeAt(1, top);
  if (best.byteLength <= target) return best;
  // PNG ignores quality, so it shrinks at the top quality as given.
  const floor = lossy ? Math.min(QUALITY_FLOOR, top) : top;
  if (floor < top) {
    const atFloor = await encodeAt(1, floor);
    if (atFloor.byteLength <= target) return highestFitting(encodeAt, target, floor, top, atFloor);
    best = atFloor;
  }
  let scale = 1;
  while (best.byteLength > target && scale * longSide > 1) {
    // Bytes grow about with the pixel count, so the side shrinks by the square root, a little more.
    const step = Math.sqrt(target / best.byteLength) * 0.95;
    scale = Math.max(scale * Math.min(0.9, Math.max(0.5, step)), 1 / longSide);
    best = await encodeAt(scale, floor);
  }
  return best;
}

/** Halves the gap between a quality that fits (`low`) and one that does not (`high`). */
async function highestFitting(
  encodeAt: EncodeAt,
  target: number,
  low: number,
  high: number,
  atLow: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  let fits = atLow;
  for (let step = 0; step < QUALITY_STEPS; step += 1) {
    const middle = (low + high) / 2;
    const bytes = await encodeAt(1, middle);
    if (bytes.byteLength <= target) {
      low = middle;
      fits = bytes;
    } else {
      high = middle;
    }
  }
  return fits;
}
