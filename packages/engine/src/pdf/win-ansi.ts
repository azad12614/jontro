// The characters pdf-lib's built-in fonts can write (WinAnsi). PDF stamps keep these in Helvetica;
// text outside it uses our self-hosted font. A char neither can write is refused before the
// run, never written as a broken glyph.

/** WinAnsi's 0x80 to 0x9F row, as code points: smart quotes, dashes, the euro sign and others. */
const EXTRAS = [
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152,
  0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a,
  0x0153, 0x017e, 0x0178,
];

const WIN_ANSI: ReadonlySet<number> = new Set([
  ...Array.from({ length: 0x7f - 0x20 }, (_, index) => 0x20 + index),
  ...Array.from({ length: 0x100 - 0xa0 }, (_, index) => 0xa0 + index),
  ...EXTRAS,
]);

/** The first character the built-in fonts cannot write, or undefined when all can be written. */
export function firstNonLatin(text: string): string | undefined {
  for (const character of text) {
    if (!WIN_ANSI.has(character.codePointAt(0) ?? 0)) return character;
  }
  return undefined;
}
