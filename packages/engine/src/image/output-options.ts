// The output settings every image tool shares (M3 step 4a): format, quality, the JPEG background and
// the WebP fallback switch (D-098). Parsed once here; each tool nests them under its own options.
import type { OutputImageType } from "./encode";
import type { OutputFormat } from "./encode-output";

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface OutputOptions extends OutputFormat {
  readonly quality: number;
  readonly background: `#${string}`;
  /** `?webp-fallback` in the page's URL: take our WebP encoder even where the canvas has one. */
  readonly forceWebpFallback: boolean;
}

/**
 * `{ type, quality, background, forceWebpFallback }`, exactly: `type` one of JPEG, PNG or WebP,
 * `quality` from 0.1 to 1 (PNG ignores it), `background` a `#rrggbb` colour. Anything else is
 * undefined, so the tool refuses it (fail safe).
 */
export function parseOutputOptions(value: unknown): OutputOptions | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 4) {
    return undefined;
  }
  if (
    !("type" in value) ||
    !("quality" in value) ||
    !("background" in value) ||
    !("forceWebpFallback" in value)
  ) {
    return undefined;
  }
  const type: OutputImageType | undefined = TYPES.find((known) => known === value.type);
  const { quality, background, forceWebpFallback } = value;
  if (type === undefined || typeof forceWebpFallback !== "boolean") return undefined;
  if (typeof quality !== "number" || !(quality >= 0.1 && quality <= 1)) return undefined;
  if (typeof background !== "string" || !isHexColour(background)) return undefined;
  return { type, quality, background, forceWebpFallback };
}

/** `#rrggbb`, any case. */
export function isHexColour(value: string): value is `#${string}` {
  return /^#[0-9a-f]{6}$/i.test(value);
}
