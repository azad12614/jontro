// Shared by the canvas probe page and its Worker (M3 step 1b): the same word, drawn in the same font,
// on the main thread and in the Worker. Equal profiles mean the Worker drew the same glyphs.

/** The brand word: a conjunct (ন্ত্র) that only correct shaping draws as one cluster. */
const BANGLA = "যন্ত্র";

/** Inked pixels per column of the word, in `family` at 600 48px, on a 200 x 80 canvas. */
export function inkProfile(
  context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  family: string,
) {
  context.clearRect(0, 0, 200, 80);
  context.font = `600 48px "${family}", monospace`;
  context.fillText(BANGLA, 10, 60);
  const pixels = context.getImageData(0, 0, 200, 80).data;
  const columns = new Array<number>(200).fill(0);
  for (let i = 0; i < pixels.length; i += 4) {
    const column = (i / 4) % 200;
    if ((pixels[i + 3] ?? 0) > 128) columns[column] = (columns[column] ?? 0) + 1;
  }
  return columns.join(",");
}
