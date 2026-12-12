// Resize image (M3 step 5): the size form and the `size` option the engine's parseResizeBy reads.
import { readWhole } from "@/lib/whole-number";

export type ResizeMode = "pixels" | "percent" | "preset";

export const RESIZE_MODES: readonly { readonly value: ResizeMode; readonly label: string }[] = [
  { value: "pixels", label: "Pixels" },
  { value: "percent", label: "Percent" },
  { value: "preset", label: "Preset" },
];

/** Presets give the longest side; the other side follows the shape (D-102). */
export const PRESETS: readonly { readonly value: number; readonly label: string }[] = [
  { value: 640, label: "Small, 640 px" },
  { value: 1280, label: "Medium, 1280 px" },
  { value: 1920, label: "Full HD, 1920 px" },
  { value: 2560, label: "Large, 2560 px" },
  { value: 3840, label: "4K, 3840 px" },
];

export const MAX_SIDE = 65_535;
export const MAX_PERCENT = 1000;

export interface ResizeForm {
  readonly mode: ResizeMode;
  /** The fields as typed. A blank pixel side follows from the other. */
  readonly width: string;
  readonly height: string;
  readonly percent: string;
  readonly preset: number;
}

export const DEFAULT_RESIZE: ResizeForm = {
  mode: "pixels",
  width: "",
  height: "",
  percent: "50",
  preset: 1920,
};

/** The engine's `size` option, or undefined while the form cannot run. */
export function sizeOption(form: ResizeForm) {
  if (form.mode === "preset") {
    return { by: "fit", width: form.preset, height: form.preset } as const;
  }
  if (form.mode === "percent") {
    const percent = readWhole(form.percent, MAX_PERCENT);
    return typeof percent === "number" ? ({ by: "percent", percent } as const) : undefined;
  }
  const width = readWhole(form.width, MAX_SIDE);
  const height = readWhole(form.height, MAX_SIDE);
  if (width === undefined || height === undefined || (width === null && height === null)) {
    return undefined;
  }
  return { by: "fit", width, height } as const;
}
