// The browser's canvas size limit, found at runtime (D-095): browsers differ, and Safari's is lower.
// A canvas over the limit does not always throw: it may give no context or a canvas that ignores
// drawing, so the check draws one pixel in the far corner and reads it back.

/** Whether a 2D canvas of this size works in this browser. */
export function canvasFits(width: number, height: number): boolean {
  try {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) return false;
    context.fillRect(width - 1, height - 1, 1, 1);
    const alpha = context.getImageData(width - 1, height - 1, 1, 1).data[3];
    // Frees the memory now, not at the next garbage collection.
    canvas.width = canvas.height = 0;
    return alpha === 255;
  } catch {
    return false;
  }
}
