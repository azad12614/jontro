/**
 * The tool registry: the one list of v1.0 tools (PLAN-v0.md, M1 step 2, ROADMAP.md).
 * The menu, search, home page, category pages and sitemap all read from it.
 * Names and descriptions follow `docs/mockups/` where the mockups show them. Slugs follow real
 * search terms (`docs/research/launch-tools.md`, "Slug check").
 */

export type ToolCategory = "pdf" | "image";

/** Live categories, in roadmap order. The lead sits under the title of the category page. */
export const CATEGORIES: readonly {
  readonly id: ToolCategory;
  readonly label: string;
  readonly lead: string;
}[] = [
  {
    id: "pdf",
    label: "PDF tools",
    lead: "Merge, split, compress, protect and convert PDFs. Every tool runs in your browser, so your files are never uploaded.",
  },
  {
    id: "image",
    label: "Image tools",
    lead: "Compress, resize, convert, crop and mark up images. Every tool runs in your browser, so your files are never uploaded.",
  },
];

/**
 * Categories not built yet (ROADMAP.md). Shown as "Coming in vN" in the menu, and on the home page
 * with a few planned tools (D-114).
 */
export const UPCOMING_CATEGORIES = [
  {
    id: "dev",
    label: "Developer tools",
    version: "v2",
    examples: "JSON formatter, JSON to CSV, Regex tester, JWT decoder and more",
  },
  {
    id: "math",
    label: "Math and utilities",
    version: "v3",
    examples:
      "Unit converter, Percentage calculator, QR code generator, Barcode generator and more",
  },
  {
    id: "office",
    label: "Office conversion",
    version: "v4",
    examples: "PDF to Word, Word to PDF, PDF to Excel, Excel to PDF and more",
  },
] as const;

/** The top folder of each category: its page and its tools live under it (D-121). */
const CATEGORY_FOLDERS = { pdf: "pdf", image: "images" } as const satisfies Record<
  ToolCategory,
  string
>;

/** The category page, for example `/images/` (D-121). */
export function categoryPath(category: ToolCategory): string {
  return `/${CATEGORY_FOLDERS[category]}/`;
}

/** A tool lives under its category's folder, for example `/images/compress-image/` (D-121). */
export function toolPath({ slug, category }: Pick<Tool, "slug" | "category">): string {
  return `${categoryPath(category)}${slug}/`;
}

export interface Tool {
  /** The last part of the page path (`toolPath`). Lowercase words joined by hyphens. */
  readonly slug: string;
  readonly name: string;
  readonly category: ToolCategory;
  /** One line, shown in the menu, search and home page cells. */
  readonly description: string;
  /** Slugs of related tools, shown in the Related tools row (D-122). */
  readonly relatedTools: readonly string[];
}

/**
 * In demand order (D-120): search demand, then privacy value, from `docs/research/launch-tools.md`;
 * tools the research did not score come last. The menu shows the first 7 of each category, and the
 * home page, the category pages and search follow the same order.
 */
export const TOOLS: readonly Tool[] = [
  // PDF (14)
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    category: "pdf",
    description: "Put several PDFs into one.",
    relatedTools: ["split-pdf", "organize-pdf", "compress-pdf"],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    category: "pdf",
    description: "Split by ranges, every N pages, or odd and even.",
    relatedTools: ["merge-pdf", "organize-pdf", "pdf-to-image"],
  },
  {
    slug: "compress-pdf",
    name: "Compress PDF",
    category: "pdf",
    description: "Shrink scanned PDFs by re-encoding their images.",
    relatedTools: ["pdf-inspector", "protect-pdf"],
  },
  {
    slug: "pdf-to-image",
    name: "PDF to image",
    category: "pdf",
    description: "Save each page as JPG, PNG or WebP.",
    relatedTools: ["split-pdf", "image-to-pdf"],
  },
  {
    slug: "image-to-pdf",
    name: "Image to PDF",
    category: "pdf",
    description: "Turn JPG, PNG, WebP, BMP or GIF into a PDF.",
    relatedTools: ["pdf-to-image", "compress-image"],
  },
  {
    slug: "protect-pdf",
    name: "Protect PDF",
    category: "pdf",
    description: "Lock a PDF with a password (AES-256).",
    relatedTools: ["unlock-pdf", "compress-pdf"],
  },
  {
    slug: "unlock-pdf",
    name: "Unlock PDF",
    category: "pdf",
    description: "Remove a password you know.",
    relatedTools: ["protect-pdf"],
  },
  {
    slug: "organize-pdf",
    name: "Organize pages",
    category: "pdf",
    description: "Rotate, delete, reorder and duplicate pages.",
    relatedTools: ["merge-pdf", "split-pdf", "crop-pdf"],
  },
  {
    slug: "watermark-pdf",
    name: "Watermark PDF",
    category: "pdf",
    description: "Stamp text or an image on every page.",
    relatedTools: ["pdf-page-numbers", "protect-pdf"],
  },
  {
    slug: "pdf-page-numbers",
    name: "Page numbers",
    category: "pdf",
    description: "Add numbers, a header, a footer or Bates codes.",
    relatedTools: ["watermark-pdf"],
  },
  {
    slug: "remove-pdf-metadata",
    name: "Remove PDF metadata",
    category: "pdf",
    description: "Clear the author, dates and hidden document data.",
    relatedTools: ["pdf-inspector"],
  },
  {
    slug: "crop-pdf",
    name: "Crop PDF",
    category: "pdf",
    description: "Crop pages, change the page size or add margins.",
    relatedTools: ["organize-pdf", "pdf-to-image"],
  },
  {
    slug: "pdf-to-text",
    name: "PDF to text",
    category: "pdf",
    description: "Copy out the text of every page.",
    relatedTools: ["pdf-inspector"],
  },
  {
    slug: "pdf-inspector",
    name: "PDF inspector",
    category: "pdf",
    description: "See the version, pages, sizes, fonts and encryption.",
    relatedTools: ["remove-pdf-metadata", "pdf-to-text"],
  },
  {
    slug: "sign-pdf",
    name: "Sign PDF",
    category: "pdf",
    description: "Place a PNG signature on the pages of a PDF.",
    relatedTools: ["protect-pdf", "pdf-inspector"],
  },
  {
    slug: "fill-pdf-forms",
    name: "Fill PDF forms",
    category: "pdf",
    description: "Fill in the form fields of a PDF, with an option to flatten them.",
    relatedTools: ["sign-pdf", "pdf-inspector"],
  },
  {
    slug: "edit-pdf",
    name: "Edit PDF",
    category: "pdf",
    description: "Add text, shapes and images to the pages of a PDF.",
    relatedTools: ["sign-pdf", "fill-pdf-forms"],
  },
  {
    slug: "redact-pdf",
    name: "Redact PDF",
    category: "pdf",
    description: "Cover sensitive content with opaque boxes on the pages of a PDF.",
    relatedTools: ["edit-pdf", "pdf-inspector"],
  },
  {
    slug: "n-up-pdf",
    name: "N-up PDF",
    category: "pdf",
    description: "Place several pages of a PDF on each output sheet.",
    relatedTools: ["organize-pdf", "crop-pdf"],
  },
  {
    slug: "booklet-pdf",
    name: "Booklet PDF",
    category: "pdf",
    description: "Reorder pages into printer spreads for saddle-stitch folding.",
    relatedTools: ["n-up-pdf", "organize-pdf"],
  },
  // Image (13)
  {
    slug: "compress-image",
    name: "Compress image",
    category: "image",
    description: "Smaller files, at a quality or a target size.",
    relatedTools: ["resize-image", "convert-image"],
  },
  {
    slug: "resize-image",
    name: "Resize image",
    category: "image",
    description: "Resize one photo or a whole batch.",
    relatedTools: ["compress-image", "crop-image"],
  },
  {
    slug: "convert-image",
    name: "Convert image",
    category: "image",
    description: "Change between JPG, PNG and WebP.",
    relatedTools: ["compress-image", "image-border"],
  },
  {
    slug: "crop-image",
    name: "Crop image",
    category: "image",
    description: "Crop, rotate, flip or crop to a circle.",
    relatedTools: ["resize-image", "image-border"],
  },
  {
    slug: "blur-image",
    name: "Blur and pixelate",
    category: "image",
    description: "Hide faces, plates or numbers.",
    relatedTools: ["watermark-image", "add-text-to-image"],
  },
  {
    slug: "remove-photo-metadata",
    name: "Remove photo metadata",
    category: "image",
    description: "Strip GPS and camera data, pixels untouched.",
    relatedTools: ["compress-image"],
  },
  {
    slug: "watermark-image",
    name: "Watermark image",
    category: "image",
    description: "Add your name or logo to photos.",
    relatedTools: ["add-text-to-image", "blur-image"],
  },
  {
    slug: "image-filters",
    name: "Filters",
    category: "image",
    description: "Grayscale, sepia, brightness and more.",
    relatedTools: ["convert-image", "blur-image"],
  },
  {
    slug: "add-text-to-image",
    name: "Add text",
    category: "image",
    description: "Put a caption or any text on a photo.",
    relatedTools: ["watermark-image", "blur-image"],
  },
  {
    slug: "image-border",
    name: "Border and corners",
    category: "image",
    description: "Add a border or round the corners.",
    relatedTools: ["convert-image", "crop-image"],
  },
  {
    slug: "favicon-maker",
    name: "Favicon maker",
    category: "image",
    description: "Make a favicon and an ICO file from an image.",
    relatedTools: ["convert-image", "compress-image"],
  },
  {
    slug: "image-to-base64",
    name: "Image to Base64",
    category: "image",
    description: "Turn an image into a Base64 data URL.",
    relatedTools: ["convert-image"],
  },
  {
    slug: "combine-images",
    name: "Combine images",
    category: "image",
    description: "Stack screenshots or photos into one image.",
    relatedTools: ["resize-image", "convert-image"],
  },
];
