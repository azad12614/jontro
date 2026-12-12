// The six filters of D-092 as our own pixel code: the same bytes in every browser, where the
// canvas `filter` property is missing (Safari) or rounds differently. Plain maths on RGBA bytes,
// so Bun tests it.

export interface FilterSettings {
  readonly grayscale: boolean;
  readonly sepia: boolean;
  readonly invert: boolean;
  /** -100 to 100. 0 leaves the image as it is. */
  readonly brightness: number;
  readonly contrast: number;
  readonly saturation: number;
}

export const NO_FILTERS: FilterSettings = {
  grayscale: false,
  sepia: false,
  invert: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
};

/** Rec. 709 luma weights, as CSS `grayscale()` and `saturate()` use them. */
const LUMA = [0.2126, 0.7152, 0.0722] as const;

/**
 * Applies the filters in place, in a fixed order: brightness, contrast, saturation, then grayscale,
 * sepia and invert. Alpha is left alone. Each step works like its CSS filter of the same name;
 * brightness, contrast and saturation map -100 to 100 onto the CSS factor 0 to 2.
 */
export function applyFilters(pixels: Uint8ClampedArray, settings: FilterSettings): void {
  const brightness = 1 + settings.brightness / 100;
  const contrast = 1 + settings.contrast / 100;
  const saturation = 1 + settings.saturation / 100;
  for (let index = 0; index < pixels.length; index += 4) {
    let r = pixels[index] ?? 0;
    let g = pixels[index + 1] ?? 0;
    let b = pixels[index + 2] ?? 0;
    r *= brightness;
    g *= brightness;
    b *= brightness;
    r = clamp((clamp(r) - 127.5) * contrast + 127.5);
    g = clamp((clamp(g) - 127.5) * contrast + 127.5);
    b = clamp((clamp(b) - 127.5) * contrast + 127.5);
    if (saturation !== 1 || settings.grayscale) {
      const luma = LUMA[0] * r + LUMA[1] * g + LUMA[2] * b;
      const keep = settings.grayscale ? 0 : saturation;
      r = clamp(luma + (r - luma) * keep);
      g = clamp(luma + (g - luma) * keep);
      b = clamp(luma + (b - luma) * keep);
    }
    if (settings.sepia) {
      [r, g, b] = [
        clamp(0.393 * r + 0.769 * g + 0.189 * b),
        clamp(0.349 * r + 0.686 * g + 0.168 * b),
        clamp(0.272 * r + 0.534 * g + 0.131 * b),
      ];
    }
    if (settings.invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }
    // A Uint8ClampedArray rounds to the nearest whole number.
    pixels[index] = r;
    pixels[index + 1] = g;
    pixels[index + 2] = b;
  }
}

/** `{ grayscale, sepia, invert, brightness, contrast, saturation }` exactly; undefined for anything else. */
export function parseFilterSettings(value: unknown): FilterSettings | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 6) {
    return undefined;
  }
  if (
    !("grayscale" in value) ||
    !("sepia" in value) ||
    !("invert" in value) ||
    !("brightness" in value) ||
    !("contrast" in value) ||
    !("saturation" in value)
  ) {
    return undefined;
  }
  const { grayscale, sepia, invert, brightness, contrast, saturation } = value;
  if (typeof grayscale !== "boolean" || typeof sepia !== "boolean" || typeof invert !== "boolean") {
    return undefined;
  }
  if (!isLevel(brightness) || !isLevel(contrast) || !isLevel(saturation)) return undefined;
  return { grayscale, sepia, invert, brightness, contrast, saturation };
}

/** Each step clamps to 0 to 255 before the next, as CSS filters do. */
function clamp(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

function isLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= -100 && value <= 100;
}
