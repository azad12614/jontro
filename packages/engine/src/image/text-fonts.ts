// Fonts for text drawn on images (Watermark image, Add text; D-090, D-109, D-110). Our own font files,
// in the order the browser tries them for each character: the chosen font's Latin and Latin Extended
// files, then Hind Siliguri's, then its Bangla file. So Bangla always draws in Hind Siliguri.
// Each face is added at weight 400 and asked for at 400: the files are bold cuts already, and no
// browser adds a fake bold on top.
import { addFont } from "./font";

export const TEXT_FONTS = ["hind-siliguri", "barlow", "barlow-condensed", "chivo-mono"] as const;
export type TextFont = (typeof TEXT_FONTS)[number];

const LATIN: Record<TextFont, readonly string[]> = {
  "hind-siliguri": ["Jontro Hind Latin", "Jontro Hind Latin Ext"],
  barlow: ["Jontro Barlow Latin", "Jontro Barlow Latin Ext"],
  "barlow-condensed": ["Jontro Barlow Condensed Latin", "Jontro Barlow Condensed Latin Ext"],
  "chivo-mono": ["Jontro Chivo Mono Latin", "Jontro Chivo Mono Latin Ext"],
};
const BANGLA = "Jontro Hind Bangla";

/** The families for `font`, in the order the browser tries them. Font files go in this order. */
export function fontFamilies(font: TextFont): readonly string[] {
  const own = LATIN[font];
  return font === "hind-siliguri" ? [...own, BANGLA] : [...own, ...LATIN["hind-siliguri"], BANGLA];
}

/** A canvas font string for `font` at `pixels`. */
export function fontString(font: TextFont, pixels: number): string {
  const families = fontFamilies(font).map((family) => `"${family}"`);
  return `${String(pixels)}px ${families.join(", ")}`;
}

/** Code point ranges our font files cover, without control and line break characters. */
const WRITABLE: readonly (readonly [number, number])[] = [
  [0x20, 0x7e],
  [0xa0, 0x24f],
  [0x964, 0x965],
  [0x980, 0x9fe],
  [0x200c, 0x200d],
  [0x2010, 0x2027],
  [0x2030, 0x205e],
  [0x20a0, 0x20c0],
  [0x2122, 0x2122],
];

/** The first character our fonts cannot write, or undefined when Latin and Bangla only. */
export function firstUnwritable(text: string): string | undefined {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (!WRITABLE.some(([low, high]) => code >= low && code <= high)) return character;
  }
  return undefined;
}

/**
 * The fonts one Worker has added. `add(font, files)` takes the files in `fontFamilies(font)` order and
 * adds each family not added yet; it must run before any canvas uses the font string (Chromium keeps
 * the fallback it found for a string, D-090). Resolves false when a file is missing or not a font.
 */
export function createFontAdder() {
  const added = new Set<string>();
  return async (font: TextFont, files: readonly BufferSource[]): Promise<boolean> => {
    const families = fontFamilies(font);
    if (files.length !== families.length) return false;
    try {
      for (const [index, family] of families.entries()) {
        const bytes = files[index];
        if (added.has(family) || bytes === undefined) continue;
        await addFont(family, bytes, "400");
        added.add(family);
      }
    } catch {
      return false;
    }
    return true;
  };
}
