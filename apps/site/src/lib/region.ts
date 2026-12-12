// The region selector's geometry (D-094), in whole pixels of the image as shown (turned and flipped).
// Every function returns a region inside the image, at least 1 x 1, and with the ratio kept when
// one is given.

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Corner = "top-left" | "top-right" | "bottom-right" | "bottom-left";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The largest region of `ratio` (width / height) centred in the image; the whole image for none. */
export function fullRegion(image: Size, ratio: number | undefined): Region {
  if (ratio === undefined) return { x: 0, y: 0, ...image };
  const width = Math.max(1, Math.round(Math.min(image.width, image.height * ratio)));
  const height = Math.max(1, Math.round(Math.min(image.height, width / ratio)));
  return {
    x: Math.floor((image.width - width) / 2),
    y: Math.floor((image.height - height) / 2),
    width,
    height,
  };
}

/** The region moved by (dx, dy), stopped at the image's edges. */
export function moveRegion(region: Region, dx: number, dy: number, image: Size): Region {
  return {
    ...region,
    x: clamp(Math.round(region.x + dx), 0, image.width - region.width),
    y: clamp(Math.round(region.y + dy), 0, image.height - region.height),
  };
}

/**
 * The region with `corner` dragged to (px, py) and the opposite corner fixed. With a ratio, the
 * width leads and the height follows; both shrink together at the image's edges.
 */
export function dragCorner(
  region: Region,
  corner: Corner,
  px: number,
  py: number,
  image: Size,
  ratio: number | undefined,
): Region {
  const left = corner === "top-left" || corner === "bottom-left";
  const top = corner === "top-left" || corner === "top-right";
  const fixedX = left ? region.x + region.width : region.x;
  const fixedY = top ? region.y + region.height : region.y;
  // The most room there is from the fixed corner towards the dragged one.
  const roomX = left ? fixedX : image.width - fixedX;
  const roomY = top ? fixedY : image.height - fixedY;
  let width = clamp(Math.round(left ? fixedX - px : px - fixedX), 1, roomX);
  let height = clamp(Math.round(top ? fixedY - py : py - fixedY), 1, roomY);
  if (ratio !== undefined) {
    height = Math.round(width / ratio);
    if (height > roomY) {
      height = roomY;
      width = Math.round(height * ratio);
    }
    width = clamp(width, 1, roomX);
    height = clamp(height, 1, roomY);
  }
  return {
    x: left ? fixedX - width : fixedX,
    y: top ? fixedY - height : fixedY,
    width,
    height,
  };
}

/**
 * The region after one number field changed. X and Y move it; width and height resize it from its
 * top-left corner, the other side following the ratio.
 */
export function setField(
  region: Region,
  field: keyof Region,
  value: number,
  image: Size,
  ratio: number | undefined,
): Region {
  if (!Number.isFinite(value)) return region;
  if (field === "x") return moveRegion(region, value - region.x, 0, image);
  if (field === "y") return moveRegion(region, 0, value - region.y, image);
  const corner = {
    x: region.x + (field === "width" ? value : region.width),
    y: region.y + (field === "height" ? value : region.height),
  };
  if (ratio !== undefined && field === "height") {
    // Height leads here: turn it into the width that gives it.
    return dragCorner(region, "bottom-right", region.x + value * ratio, corner.y, image, ratio);
  }
  return dragCorner(region, "bottom-right", corner.x, corner.y, image, ratio);
}
