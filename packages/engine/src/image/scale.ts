// Draws an image at a new pixel size (M3 step 5). Going down, it halves step by step: one direct draw
// aliases fine detail into moiré in Firefox and WebKit, and halving comes close to a box filter
// (D-097). Going up, one draw with high-quality smoothing is enough.

/** The image drawn at `width` x `height`. Throws (the runner reports `internal`) with no 2D context. */
export function scaleImage(source: ImageBitmap, width: number, height: number): OffscreenCanvas {
  let current: ImageBitmap | OffscreenCanvas = source;
  while (current.width > width * 2 || current.height > height * 2) {
    const next = draw(
      current,
      Math.max(width, Math.ceil(current.width / 2)),
      Math.max(height, Math.ceil(current.height / 2)),
    );
    free(current);
    current = next;
  }
  const scaled = draw(current, width, height);
  free(current);
  return scaled;
}

function draw(source: ImageBitmap | OffscreenCanvas, width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return canvas;
}

/** Frees a step's canvas now, not at the next garbage collection. The caller owns the bitmap. */
function free(source: ImageBitmap | OffscreenCanvas): void {
  if (source instanceof OffscreenCanvas) source.width = source.height = 0;
}
