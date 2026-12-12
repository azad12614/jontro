// Fonts for text drawn in the engine Worker (Add text and image Watermark, D-090). The page fetches the
// font file from our own origin and hands over its bytes, so the engine makes no request.

/**
 * Makes `family` usable in this Worker's canvases. Fails if the bytes are not a font.
 * Call it before any canvas uses a font string with `family` (Chromium keeps the fallback it found
 * for that string), and draw on a canvas that has not drawn text yet (WebKit keeps a canvas's first
 * font). M3 step 1b, all 3 browsers.
 */
export async function addFont(family: string, bytes: BufferSource, weight: string): Promise<void> {
  const face = new FontFace(family, bytes, { weight });
  await face.load();
  self.fonts.add(face);
}
