// The output settings every image tool shares (M3 step 4a): what the format picker holds, and the
// options the engine's parseOutputOptions reads.
import { outputName, uniqueNames } from "@jontro/engine/output/file-names";

export type ImageFormat = "jpg" | "png" | "webp";

export const IMAGE_FORMATS: readonly { readonly value: ImageFormat; readonly label: string }[] = [
  { value: "jpg", label: "JPG" },
  { value: "png", label: "PNG" },
  { value: "webp", label: "WebP" },
];

export const IMAGE_MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

export interface ImageOutput {
  readonly format: ImageFormat;
  /** 10 to 100, as the slider shows it. JPG and WebP only. */
  readonly quality: number;
  /** `#rrggbb` behind transparent areas. JPG only (D-037). */
  readonly background: string;
}

export const DEFAULT_OUTPUT: ImageOutput = { format: "jpg", quality: 90, background: "#ffffff" };

/**
 * The options the engine parses. `?webp-fallback` in the page's URL forces our own WebP encoder,
 * the one Safari uses, in any browser (D-098).
 */
export function outputOptions(output: ImageOutput, search: string) {
  return {
    type: IMAGE_MIME[output.format],
    quality: output.quality / 100,
    background: output.background,
    forceWebpFallback: webpFallbackForced(search),
  };
}

/** `?webp-fallback` in the page's URL: use our own WebP encoder, the one Safari uses (D-098). */
export function webpFallbackForced(search: string): boolean {
  return new URLSearchParams(search).has("webp-fallback");
}

/** `photo.png` to WebP with suffix "converted" becomes `photo-converted.webp`; repeats get "-2". */
export function imageOutputNames(
  names: readonly string[],
  suffix: string,
  format: ImageFormat,
): string[] {
  return uniqueNames(names.map((name) => outputName(name, suffix, format)));
}

/** The format a file already has, so "Save as" starts there; BMP, GIF and unknown files start at PNG. */
export function formatOf(file: File): ImageFormat {
  const type = file.type || file.name.toLowerCase().replace(/^.*\./, "image/");
  if (type === "image/jpeg" || type === "image/jpg") return "jpg";
  if (type === "image/webp") return "webp";
  return "png";
}

/** The one-line summary of the closed Output group (D-129), for example "JPG, 90%". */
export function outputSummary(output: ImageOutput): string {
  const format = IMAGE_FORMATS.find(({ value }) => value === output.format)?.label ?? output.format;
  return output.format === "png" ? format : `${format}, ${String(output.quality)}%`;
}
