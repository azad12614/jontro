// The Watermark controls both the PDF and the image tool show, with the same words (D-080, D-109).

export type Kind = "text" | "image";
export type Size = "small" | "medium" | "large";
export type Color = "gray" | "red" | "blue";

export const KINDS: readonly { readonly value: Kind; readonly label: string }[] = [
  { value: "text", label: "Text" },
  { value: "image", label: "Image" },
];
export const SIZES: readonly { readonly value: Size; readonly label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
export const COLORS: readonly { readonly value: Color; readonly label: string }[] = [
  { value: "gray", label: "Gray" },
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
];
/** Grid places 0 to 8, left to right, top to bottom. */
export const PLACES = [
  "Top left",
  "Top centre",
  "Top right",
  "Middle left",
  "Centre",
  "Middle right",
  "Bottom left",
  "Bottom centre",
  "Bottom right",
] as const;
export const MAX_TEXT = 100;
