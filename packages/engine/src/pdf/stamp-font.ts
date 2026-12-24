// The fonts for text drawn on PDF stamps (Watermark PDF, Page numbers; D-152). Text that WinAnsi
// covers keeps the built-in Helvetica that v1.0 used, so Latin output looks the same. Any other
// text uses our self-hosted Hind Siliguri 600, subset into the PDF. The page fetches the font from
// our own origin and hands its bytes to the Worker (as image tools do, D-090), so the engine makes
// no request. The engine checks every character against the real font, not just a range of it.
import fontkit, { type Font } from "@cantoo/fontkit";
import type { PDFDocument, PDFFont, StandardFonts } from "@cantoo/pdf-lib";
import type { EngineError } from "../worker/protocol";
import { firstNonLatin } from "./win-ansi";

export type StampFontResult =
  | { readonly ok: true; readonly font: PDFFont }
  | { readonly ok: false; readonly error: EngineError };

/**
 * Embeds the font for `text`: the built-in `standard` font when WinAnsi covers it, or the custom
 * font bytes, subset, when it does not. A character the custom font has no glyph for is refused as
 * `non-latin-text`; bad or missing font bytes are refused too.
 */
export async function embedStampFont(
  pdf: PDFDocument,
  standard: StandardFonts,
  text: string,
  customBytes: Uint8Array | undefined,
): Promise<StampFontResult> {
  if (firstNonLatin(text) === undefined) {
    return { ok: true, font: await pdf.embedFont(standard) };
  }
  if (customBytes === undefined) return { ok: false, error: { kind: "invalid-options" } };
  let face: Font;
  try {
    const opened = fontkit.create(customBytes);
    if (!("hasGlyphForCodePoint" in opened)) return { ok: false, error: { kind: "internal" } };
    face = opened;
  } catch {
    return { ok: false, error: { kind: "internal" } };
  }
  const checked = new Set<number>();
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (checked.has(codePoint)) continue;
    checked.add(codePoint);
    if (!face.hasGlyphForCodePoint(codePoint)) {
      return { ok: false, error: { kind: "non-latin-text" } };
    }
  }
  try {
    pdf.registerFontkit(fontkit);
    return { ok: true, font: await pdf.embedFont(customBytes, { subset: true }) };
  } catch {
    return { ok: false, error: { kind: "internal" } };
  }
}
