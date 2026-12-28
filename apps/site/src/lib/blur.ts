// Blur and pixelate (M3 step 8, D-108): the boxes on the page.
import type { Effect } from "@jontro/engine/blur/pixels";

import type { Region, Size } from "@/lib/region";

export const EFFECTS: readonly { readonly value: Effect; readonly label: string }[] = [
  { value: "blur", label: "Blur" },
  { value: "pixelate", label: "Pixelate" },
  { value: "black", label: "Black box" },
];

export interface EffectBox {
  readonly region: Region;
  readonly effect: Effect;
}

/**
 * Where box number `index` (from 0) starts: a quarter of the image each way, a little lower and to
 * the right of the one before, so a new box never hides exactly under an old one.
 */
export function startRegion(image: Size, index: number): Region {
  const width = Math.max(1, Math.round(image.width / 4));
  const height = Math.max(1, Math.round(image.height / 4));
  const step = Math.round(Math.min(image.width, image.height) / 20) * (index % 8);
  return {
    x: Math.min(image.width - width, Math.round((image.width - width) / 2) + step),
    y: Math.min(image.height - height, Math.round((image.height - height) / 2) + step),
    width,
    height,
  };
}

/** "Box 2, pixelate": what a box is called on the page and to a screen reader. */
export function boxName(index: number, effect: Effect): string {
  const label = EFFECTS.find((option) => option.value === effect)?.label ?? effect;
  return `Box ${String(index + 1)}, ${label.toLowerCase()}`;
}

/**
 * A box in image pixels moved to a preview drawn `scale` times the image's size: whole pixels, at
 * least one, and inside the preview, as the engine's effects need.
 */
export function previewBox(region: Region, scale: number, preview: Size): Region {
  const x = Math.min(preview.width - 1, Math.floor(region.x * scale));
  const y = Math.min(preview.height - 1, Math.floor(region.y * scale));
  return {
    x,
    y,
    width: Math.max(1, Math.min(preview.width - x, Math.round(region.width * scale))),
    height: Math.max(1, Math.min(preview.height - y, Math.round(region.height * scale))),
  };
}
