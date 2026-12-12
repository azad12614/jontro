// The layout of Combine and stitch (M3 step 7, D-106): where each image goes and the output size.
// Plain maths, so the page shows the size as the layout changes and Bun tests it.

export type Arrangement = "vertical" | "horizontal" | "grid";
export type Align = "start" | "centre" | "end";

export interface Layout {
  readonly arrangement: Arrangement;
  /** Grid only: images per row. */
  readonly columns: number;
  /** Pixels between images. */
  readonly gap: number;
  /** Across a stack: left, centre or right in a column; top, middle or bottom in a row. */
  readonly align: Align;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Placed {
  readonly width: number;
  readonly height: number;
  /** The top-left corner of each image, in input order. */
  readonly places: readonly { readonly x: number; readonly y: number }[];
}

const SHARE: Record<Align, number> = { start: 0, centre: 0.5, end: 1 };

/**
 * Each image keeps its own size (D-106). A grid's column is as wide as its widest image and a row
 * as tall as its tallest; a stack is a grid of one column or one row. Images sit in their cells by
 * `align` across the stack, and centred in a grid.
 */
export function combineLayout(sizes: readonly Size[], layout: Layout): Placed {
  const columns =
    layout.arrangement === "vertical"
      ? 1
      : layout.arrangement === "horizontal"
        ? Math.max(1, sizes.length)
        : layout.columns;
  const shareX = layout.arrangement === "vertical" ? SHARE[layout.align] : 0.5;
  const shareY = layout.arrangement === "horizontal" ? SHARE[layout.align] : 0.5;
  const rows = Math.ceil(sizes.length / columns);
  const columnWidths = Array.from({ length: columns }, () => 0);
  const rowHeights = Array.from({ length: rows }, () => 0);
  sizes.forEach(({ width, height }, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    columnWidths[column] = Math.max(columnWidths[column] ?? 0, width);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, height);
  });
  const starts = (lengths: readonly number[]) => {
    const out: number[] = [];
    let at = 0;
    for (const length of lengths) {
      out.push(at);
      at += length + layout.gap;
    }
    return out;
  };
  const columnStarts = starts(columnWidths);
  const rowStarts = starts(rowHeights);
  const places = sizes.map(({ width, height }, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return {
      x: (columnStarts[column] ?? 0) + Math.floor(((columnWidths[column] ?? 0) - width) * shareX),
      y: (rowStarts[row] ?? 0) + Math.floor(((rowHeights[row] ?? 0) - height) * shareY),
    };
  });
  const total = (lengths: readonly number[]) =>
    lengths.reduce((sum, length) => sum + length, 0) + layout.gap * Math.max(0, lengths.length - 1);
  return { width: total(columnWidths), height: total(rowHeights), places };
}
