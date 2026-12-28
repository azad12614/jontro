import { degrees, rgb, type PDFDocument, type PDFPage } from "@cantoo/pdf-lib";

import { detectFileType } from "../file-type";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { shownSize } from "../pdf/place";
import type { WorkerTool } from "../worker/serve-tool";

/** A colour as red, green, blue, each 0 to 1. */
export interface EditColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** One edit drawn on chosen pages, in PDF points from the lower-left corner. */
export type EditSpec =
  | {
      readonly kind: "text";
      readonly x: number;
      readonly y: number;
      readonly text: string;
      readonly size: number;
      readonly color: EditColor;
    }
  | {
      readonly kind: "rectangle";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly color: EditColor;
      readonly border: number;
    }
  | {
      readonly kind: "ellipse";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly color: EditColor;
    }
  | {
      readonly kind: "line";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly color: EditColor;
      readonly width: number;
    }
  | {
      readonly kind: "arrow";
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly color: EditColor;
      readonly width: number;
    }
  | {
      readonly kind: "image";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly imageIndex: number;
    };

/** Edit PDF (PLAN.md v1.2 step 4). One PDF plus optional image inputs. */
export interface EditOptions {
  readonly pages: string;
  readonly edits: readonly EditSpec[];
}

export const editTool: WorkerTool = {
  name: "edit-pdf",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const pageSizes = opened.pdf.getPages().map((page) => shownSize(page));
    return {
      ok: true,
      info: { pageCount: opened.pdf.getPageCount(), losses: copyLosses(opened.pdf), pageSizes },
    };
  },
  async run(inputs, options, reportProgress) {
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    const [pdf] = inputs;
    if (pdf === undefined || inputs.length < 1) return invalidOptions;
    const opened = await openPdf(pdf);
    if (!opened.ok) return opened;
    const pages = opened.pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = new Set(pagesInRanges(ranges.ranges));

    for (const number of chosen) {
      const page = pages[number - 1];
      if (page === undefined) return invalidOptions;
      for (const edit of parsed.edits) {
        if (edit.kind === "image") {
          const imageInput = inputs[1 + edit.imageIndex];
          if (imageInput === undefined) return invalidOptions;
          let embedded;
          try {
            embedded = await embedImage(opened.pdf, imageInput);
          } catch {
            return { ok: false, error: { kind: "broken-image" } };
          }
          page.drawImage(embedded, {
            x: edit.x,
            y: edit.y,
            width: edit.width,
            height: edit.height,
            rotate: degrees(0),
          });
        } else {
          drawEdit(page, edit);
        }
      }
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await opened.pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): EditOptions | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  const keys = Object.keys(options);
  if (keys.length !== 2) return undefined;
  if (!("pages" in options) || !("edits" in options)) return undefined;
  if (typeof options.pages !== "string") return undefined;
  if (!Array.isArray(options.edits)) return undefined;
  const edits: EditSpec[] = [];
  for (const edit of options.edits) {
    const parsedEdit = parseEdit(edit);
    if (parsedEdit === undefined) return undefined;
    edits.push(parsedEdit);
  }
  return { pages: options.pages, edits };
}

function parseEdit(edit: unknown): EditSpec | undefined {
  if (typeof edit !== "object" || edit === null) return undefined;
  if (!("kind" in edit) || typeof edit.kind !== "string") return undefined;
  const kind = edit.kind;
  const keys = Object.keys(edit);
  switch (kind) {
    case "text":
      if (keys.length !== 6) return undefined;
      return parseTextEdit(edit);
    case "rectangle":
      if (keys.length !== 7) return undefined;
      return parseRectangleEdit(edit);
    case "ellipse":
      if (keys.length !== 6) return undefined;
      return parseEllipseEdit(edit);
    case "line":
      if (keys.length !== 7) return undefined;
      return parseLineEdit(edit);
    case "arrow":
      if (keys.length !== 7) return undefined;
      return parseArrowEdit(edit);
    case "image":
      if (keys.length !== 6) return undefined;
      return parseImageEdit(edit);
    default:
      return undefined;
  }
}

function hasKeys(edit: unknown, keys: readonly string[]): edit is Record<string, unknown> {
  if (typeof edit !== "object" || edit === null) return false;
  return keys.every((key) => key in edit);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPositiveNumber(value: unknown): value is number {
  return isNumber(value) && value > 0;
}

function isNonNegativeNumber(value: unknown): value is number {
  return isNumber(value) && value >= 0;
}

function isInteger(value: unknown): value is number {
  return isNumber(value) && Number.isInteger(value);
}

function parseTextEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x", "y", "text", "size", "color"])) return undefined;
  if (!isNonNegativeNumber(edit.x) || !isNonNegativeNumber(edit.y)) return undefined;
  if (typeof edit.text !== "string" || edit.text.trim() === "") return undefined;
  if (!isPositiveNumber(edit.size)) return undefined;
  if (!isColor(edit.color)) return undefined;
  return {
    kind: "text",
    x: edit.x,
    y: edit.y,
    text: edit.text,
    size: edit.size,
    color: edit.color,
  };
}

function parseRectangleEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x", "y", "width", "height", "color", "border"])) return undefined;
  if (!isNonNegativeNumber(edit.x) || !isNonNegativeNumber(edit.y)) return undefined;
  if (!isPositiveNumber(edit.width) || !isPositiveNumber(edit.height)) return undefined;
  if (!isNonNegativeNumber(edit.border)) return undefined;
  if (!isColor(edit.color)) return undefined;
  return {
    kind: "rectangle",
    x: edit.x,
    y: edit.y,
    width: edit.width,
    height: edit.height,
    color: edit.color,
    border: edit.border,
  };
}

function parseEllipseEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x", "y", "width", "height", "color"])) return undefined;
  if (!isNonNegativeNumber(edit.x) || !isNonNegativeNumber(edit.y)) return undefined;
  if (!isPositiveNumber(edit.width) || !isPositiveNumber(edit.height)) return undefined;
  if (!isColor(edit.color)) return undefined;
  return {
    kind: "ellipse",
    x: edit.x,
    y: edit.y,
    width: edit.width,
    height: edit.height,
    color: edit.color,
  };
}

function parseLineEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x1", "y1", "x2", "y2", "color", "width"])) return undefined;
  if (!isNonNegativeNumber(edit.x1) || !isNonNegativeNumber(edit.y1)) return undefined;
  if (!isNonNegativeNumber(edit.x2) || !isNonNegativeNumber(edit.y2)) return undefined;
  if (!isColor(edit.color)) return undefined;
  if (!isPositiveNumber(edit.width)) return undefined;
  return {
    kind: "line",
    x1: edit.x1,
    y1: edit.y1,
    x2: edit.x2,
    y2: edit.y2,
    color: edit.color,
    width: edit.width,
  };
}

function parseArrowEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x1", "y1", "x2", "y2", "color", "width"])) return undefined;
  if (!isNonNegativeNumber(edit.x1) || !isNonNegativeNumber(edit.y1)) return undefined;
  if (!isNonNegativeNumber(edit.x2) || !isNonNegativeNumber(edit.y2)) return undefined;
  if (!isColor(edit.color)) return undefined;
  if (!isPositiveNumber(edit.width)) return undefined;
  return {
    kind: "arrow",
    x1: edit.x1,
    y1: edit.y1,
    x2: edit.x2,
    y2: edit.y2,
    color: edit.color,
    width: edit.width,
  };
}

function parseImageEdit(edit: unknown): EditSpec | undefined {
  if (!hasKeys(edit, ["x", "y", "width", "height", "imageIndex"])) return undefined;
  if (!isNonNegativeNumber(edit.x) || !isNonNegativeNumber(edit.y)) return undefined;
  if (!isPositiveNumber(edit.width) || !isPositiveNumber(edit.height)) return undefined;
  if (!isInteger(edit.imageIndex) || edit.imageIndex < 0) return undefined;
  return {
    kind: "image",
    x: edit.x,
    y: edit.y,
    width: edit.width,
    height: edit.height,
    imageIndex: edit.imageIndex,
  };
}

function isColor(value: unknown): value is EditColor {
  if (
    typeof value !== "object" ||
    value === null ||
    !("r" in value) ||
    !("g" in value) ||
    !("b" in value)
  ) {
    return false;
  }
  const color: { readonly r: unknown; readonly g: unknown; readonly b: unknown } = value;
  return (
    isNonNegativeNumber(color.r) &&
    color.r <= 1 &&
    isNonNegativeNumber(color.g) &&
    color.g <= 1 &&
    isNonNegativeNumber(color.b) &&
    color.b <= 1
  );
}

async function embedImage(pdf: PDFDocument, input: Uint8Array<ArrayBuffer>) {
  const head = input.slice(0, 32);
  const type = detectFileType(head);
  if (!type.ok || (type.type !== "png" && type.type !== "jpeg")) {
    throw new Error("unsupported image type");
  }
  if (type.type === "png") return await pdf.embedPng(input);
  return await pdf.embedJpg(input);
}

function drawEdit(page: PDFPage, edit: EditSpec): void {
  if (edit.kind === "text") {
    page.drawText(edit.text, {
      x: edit.x,
      y: edit.y,
      size: edit.size,
      color: rgb(edit.color.r, edit.color.g, edit.color.b),
      rotate: degrees(0),
    });
  } else if (edit.kind === "rectangle") {
    page.drawRectangle({
      x: edit.x,
      y: edit.y,
      width: edit.width,
      height: edit.height,
      borderColor: rgb(edit.color.r, edit.color.g, edit.color.b),
      borderWidth: edit.border,
    });
  } else if (edit.kind === "ellipse") {
    page.drawEllipse({
      x: edit.x + edit.width / 2,
      y: edit.y + edit.height / 2,
      xScale: edit.width / 2,
      yScale: edit.height / 2,
      borderColor: rgb(edit.color.r, edit.color.g, edit.color.b),
      borderWidth: 1,
    });
  } else if (edit.kind === "line") {
    page.drawLine({
      start: { x: edit.x1, y: edit.y1 },
      end: { x: edit.x2, y: edit.y2 },
      color: rgb(edit.color.r, edit.color.g, edit.color.b),
      thickness: edit.width,
    });
  } else if (edit.kind === "arrow") {
    drawArrow(page, edit);
  }
}

function drawArrow(page: PDFPage, edit: Extract<EditSpec, { readonly kind: "arrow" }>): void {
  const dx = edit.x2 - edit.x1;
  const dy = edit.y2 - edit.y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length === 0) return;
  const ux = dx / length;
  const uy = dy / length;
  const px = -uy;
  const py = ux;
  const arrowLength = Math.max(edit.width * 3, 8);
  const arrowWidth = Math.max(edit.width * 2, 4);
  const backX = edit.x2 - arrowLength * ux;
  const backY = edit.y2 - arrowLength * uy;
  const leftX = backX - arrowWidth * px;
  const leftY = backY - arrowWidth * py;
  const rightX = backX + arrowWidth * px;
  const rightY = backY + arrowWidth * py;
  const color = rgb(edit.color.r, edit.color.g, edit.color.b);
  page.drawLine({
    start: { x: edit.x1, y: edit.y1 },
    end: { x: edit.x2, y: edit.y2 },
    color,
    thickness: edit.width,
  });
  page.drawSvgPath(
    `M ${String(edit.x2)} ${String(edit.y2)} L ${String(leftX)} ${String(leftY)} L ${String(rightX)} ${String(rightY)} Z`,
    {
      color,
      borderWidth: 0,
      borderColor: color,
      rotate: degrees(0),
    },
  );
}
