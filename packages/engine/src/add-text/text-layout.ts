// Add text (PRD tool 23, D-110): text on the image at a place on the 3 x 3 grid, or in a caption bar
// added above or below. Sizes are a share of the image's width. One `renderText` draws it in the
// Worker for the run and on the page for the preview, so both match.
import { canvasFits } from "../image/canvas-limit";
import { fontString, firstUnwritable, TEXT_FONTS, type TextFont } from "../image/text-fonts";

const SIZES = { small: 0.05, medium: 0.08, large: 0.12 } as const;
const COLORS = {
  white: "#ffffff",
  black: "#000000",
  yellow: "#ffd400",
  red: "#d62828",
  blue: "#1d4ed8",
} as const;
/** The outline's width each side of the letters, as a share of the letter size. */
const OUTLINES = { none: 0, thin: 0.05, thick: 0.1 } as const;
const LAYOUTS = ["on-image", "bar-above", "bar-below"] as const;
const BARS = { white: "#ffffff", black: "#000000" } as const;
const PLACES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const MAX_TEXT = 200;
const LINE_HEIGHT = 1.25;
/** Text on the image keeps this share of the short side from each edge. */
const EDGE = 0.05;
/** A caption bar's side margin, as a share of the image width. */
const BAR_SIDE = 0.04;

export interface TextSettings {
  readonly text: string;
  readonly font: TextFont;
  readonly size: keyof typeof SIZES;
  readonly color: keyof typeof COLORS;
  readonly outline: keyof typeof OUTLINES;
  readonly layout: (typeof LAYOUTS)[number];
  /** On the image: 0 to 8, left to right, top to bottom. */
  readonly place: number;
  /** A caption bar's colour. */
  readonly bar: keyof typeof BARS;
}

function pick<T extends string>(
  table: Readonly<Record<T, unknown>>,
  value: unknown,
): T | undefined {
  return Object.keys(table).find((key): key is T => key === value);
}

/**
 * `{ text, font, size, color, outline, layout, place, bar }`, all eight always. Text is 1 to 200
 * UTF-16 units, as the text field counts, not only spaces, and only what our fonts write.
 */
export function parseTextSettings(value: unknown): TextSettings | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 8) {
    return undefined;
  }
  if (!("text" in value) || !("font" in value) || !("size" in value) || !("color" in value)) {
    return undefined;
  }
  if (!("outline" in value) || !("layout" in value) || !("place" in value) || !("bar" in value)) {
    return undefined;
  }
  const { text } = value;
  if (typeof text !== "string" || text.trim() === "" || text.length > MAX_TEXT) return undefined;
  if (firstUnwritable(text) !== undefined) return undefined;
  const font = TEXT_FONTS.find((known) => known === value.font);
  const layout = LAYOUTS.find((known) => known === value.layout);
  const place = PLACES.find((known) => known === value.place);
  const size = pick(SIZES, value.size);
  const color = pick(COLORS, value.color);
  const outline = pick(OUTLINES, value.outline);
  const bar = pick(BARS, value.bar);
  if (font === undefined || layout === undefined || place === undefined) return undefined;
  if (size === undefined || color === undefined || outline === undefined || bar === undefined) {
    return undefined;
  }
  return { text, font, size, color, outline, layout, place, bar };
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * Breaks `text` into lines no wider than `maxWidth`, at spaces. A word wider than a line on its own
 * is broken between letters (graphemes, so a Bangla conjunct stays whole).
 */
export function wrapLines(
  text: string,
  maxWidth: number,
  measure: (line: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  const push = (word: string): void => {
    const joined = line === "" ? word : `${line} ${word}`;
    if (measure(joined) <= maxWidth) {
      line = joined;
      return;
    }
    if (line !== "") lines.push(line);
    line = "";
    if (measure(word) <= maxWidth) {
      line = word;
      return;
    }
    for (const { segment } of segmenter.segment(word)) {
      if (line !== "" && measure(line + segment) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += segment;
    }
  };
  for (const word of text.split(" ").filter((part) => part !== "")) push(word);
  if (line !== "") lines.push(line);
  return lines;
}

function context2d(width: number, height: number): OffscreenCanvasRenderingContext2D | undefined {
  return new OffscreenCanvas(width, height).getContext("2d") ?? undefined;
}

/**
 * Draws `image` with the text. A caption bar makes the result taller. Undefined when the result is
 * past the browser's canvas limit. The fonts must be added first (`createFontAdder`), and each call
 * uses fresh canvases (WebKit keeps a canvas's first font, D-090).
 */
export function renderText(
  image: ImageBitmap,
  settings: TextSettings,
): OffscreenCanvas | undefined {
  const { width, height } = image;
  const onImage = settings.layout === "on-image";
  const edge = onImage ? Math.min(width, height) * EDGE : width * BAR_SIDE;
  const maxWidth = Math.max(1, width - 2 * edge);
  const measuring = context2d(1, 1);
  if (measuring === undefined) return undefined;

  // On the image the text must fit inside the edge: a block too tall gets smaller letters.
  let pixels = Math.max(1, width * SIZES[settings.size]);
  let lines: string[] = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    measuring.font = fontString(settings.font, pixels);
    lines = wrapLines(settings.text, maxWidth, (line) => measuring.measureText(line).width);
    const room = height - 2 * edge;
    const block = lines.length * pixels * LINE_HEIGHT;
    if (!onImage || block <= room || pixels <= 1) break;
    pixels = Math.max(1, pixels * (room / block) * 0.98);
  }
  const lineHeight = pixels * LINE_HEIGHT;
  const block = lines.length * lineHeight;
  const padding = pixels * 0.4;
  const barHeight = onImage ? 0 : Math.ceil(block + 2 * padding);
  if (!canvasFits(width, height + barHeight)) return undefined;

  const canvas = new OffscreenCanvas(width, height + barHeight);
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  const imageTop = settings.layout === "bar-above" ? barHeight : 0;
  context.drawImage(image, 0, imageTop);

  let top: number;
  let x: number;
  if (onImage) {
    const column = settings.place % 3;
    const row = Math.floor(settings.place / 3);
    top = [edge, (height - block) / 2, height - edge - block][row] ?? 0;
    x = [edge, width / 2, width - edge][column] ?? 0;
    context.textAlign = column === 0 ? "left" : column === 1 ? "center" : "right";
  } else {
    const barTop = settings.layout === "bar-above" ? 0 : height;
    context.fillStyle = BARS[settings.bar];
    context.fillRect(0, barTop, width, barHeight);
    top = barTop + padding;
    x = width / 2;
    context.textAlign = "center";
  }

  context.font = fontString(settings.font, pixels);
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.fillStyle = COLORS[settings.color];
  context.strokeStyle = settings.color === "black" ? "#ffffff" : "#000000";
  // The stroke is centred on the letters' edge, so twice the width shows the outline's full width.
  context.lineWidth = 2 * pixels * OUTLINES[settings.outline];
  for (const [index, line] of lines.entries()) {
    const y = top + index * lineHeight + lineHeight / 2;
    if (settings.outline !== "none") context.strokeText(line, x, y);
    context.fillText(line, x, y);
  }
  return canvas;
}
