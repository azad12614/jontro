/** An image drawn small for a page preview, with the image's own size in pixels. */
export interface PreviewPhoto {
  readonly bitmap: ImageBitmap;
  readonly width: number;
  readonly height: number;
}

/** An image file drawn with its longest side at most `side`, for a page preview. */
export async function previewBitmap(file: File, side: number): Promise<PreviewPhoto> {
  const full = await createImageBitmap(file);
  const { width, height } = full;
  const scale = Math.min(1, side / Math.max(width, height));
  const bitmap = await createImageBitmap(full, {
    resizeWidth: Math.max(1, Math.round(width * scale)),
    resizeHeight: Math.max(1, Math.round(height * scale)),
    resizeQuality: "high",
  });
  full.close();
  return { bitmap, width, height };
}

/** An image file's own size in pixels, after its EXIF orientation. */
export async function imageSize(file: File): Promise<{ width: number; height: number }> {
  const full = await createImageBitmap(file);
  const { width, height } = full;
  full.close();
  return { width, height };
}
