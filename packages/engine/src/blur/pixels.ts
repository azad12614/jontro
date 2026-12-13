// Blur, pixelate and black out (M3 step 8, D-108) as our own pixel code on RGBA bytes: the same
// result in every browser (Safari's canvas has no `filter`), and Bun tests it. Each effect reads and
// writes only the pixels inside its box, and none of the box's original pixels are left.

export type Effect = "blur" | "pixelate" | "black";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** An image's pixels: RGBA bytes, row by row. */
export interface Pixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

/** Box blur passes: three come close to a Gaussian blur. */
const BLUR_PASSES = 3;

/** The blur radius for a box: a tenth of its short side, at least 4 pixels (D-108). */
export function blurRadius({ width, height }: Box): number {
  return Math.max(4, Math.round(Math.min(width, height) / 10));
}

/** The pixel block side for a box: an eighth of its short side, at least 6 pixels (D-108). */
export function blockSize({ width, height }: Box): number {
  return Math.max(6, Math.round(Math.min(width, height) / 8));
}

/**
 * Applies one effect to one box, in place. The box must lie inside the image. On a small preview,
 * `full` is the box on the real image and `scale` the preview's size over the image's, so the preview
 * is as strong as the result and no stronger.
 */
export function applyEffect(
  pixels: Pixels,
  box: Box,
  effect: Effect,
  full: Box = box,
  scale = 1,
): void {
  const scaled = (size: number) => Math.max(1, Math.round(size * scale));
  if (effect === "black") blackOut(pixels, box);
  else if (effect === "pixelate") pixelate(pixels, box, scaled(blockSize(full)));
  else blur(pixels, box, scaled(blurRadius(full)));
}

function blackOut({ data, width }: Pixels, box: Box): void {
  for (let y = box.y; y < box.y + box.height; y++) {
    for (let x = box.x; x < box.x + box.width; x++) {
      const at = (y * width + x) * 4;
      data[at] = 0;
      data[at + 1] = 0;
      data[at + 2] = 0;
      data[at + 3] = 255;
    }
  }
}

/** Each block of the box gets the average colour of its own pixels. */
function pixelate({ data, width }: Pixels, box: Box, block: number): void {
  for (let top = box.y; top < box.y + box.height; top += block) {
    for (let left = box.x; left < box.x + box.width; left += block) {
      const right = Math.min(left + block, box.x + box.width);
      const bottom = Math.min(top + block, box.y + box.height);
      const sum = [0, 0, 0, 0];
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const at = (y * width + x) * 4;
          for (let channel = 0; channel < 4; channel++) {
            sum[channel] = (sum[channel] ?? 0) + (data[at + channel] ?? 0);
          }
        }
      }
      const count = (right - left) * (bottom - top);
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const at = (y * width + x) * 4;
          for (let channel = 0; channel < 4; channel++) {
            data[at + channel] = (sum[channel] ?? 0) / count;
          }
        }
      }
    }
  }
}

/** Box blur passes across, then down, inside the box; edges repeat the box's edge pixels. */
function blur({ data, width }: Pixels, box: Box, radius: number): void {
  const area = new Float32Array(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const from = ((box.y + y) * width + box.x + x) * 4;
      area.set(data.subarray(from, from + 4), (y * box.width + x) * 4);
    }
  }
  const line = new Float32Array(Math.max(box.width, box.height) * 4);
  for (let pass = 0; pass < BLUR_PASSES; pass++) {
    for (let y = 0; y < box.height; y++) blurLine(area, y * box.width, 1, box.width, radius, line);
    for (let x = 0; x < box.width; x++) blurLine(area, x, box.width, box.height, radius, line);
  }
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      const to = ((box.y + y) * width + box.x + x) * 4;
      data.set(area.subarray((y * box.width + x) * 4, (y * box.width + x) * 4 + 4), to);
    }
  }
}

/**
 * One box blur along a line of `length` pixels, starting at pixel `start`, `stride` pixels apart.
 * A running sum keeps it linear in the line length, whatever the radius.
 */
function blurLine(
  area: Float32Array,
  start: number,
  stride: number,
  length: number,
  radius: number,
  line: Float32Array,
): void {
  const at = (index: number) => (start + Math.min(length - 1, Math.max(0, index)) * stride) * 4;
  const span = 2 * radius + 1;
  const sum = [0, 0, 0, 0];
  for (let index = -radius; index <= radius; index++) {
    for (let channel = 0; channel < 4; channel++) {
      sum[channel] = (sum[channel] ?? 0) + (area[at(index) + channel] ?? 0);
    }
  }
  for (let index = 0; index < length; index++) {
    for (let channel = 0; channel < 4; channel++) {
      line[index * 4 + channel] = (sum[channel] ?? 0) / span;
      sum[channel] =
        (sum[channel] ?? 0) +
        (area[at(index + radius + 1) + channel] ?? 0) -
        (area[at(index - radius) + channel] ?? 0);
    }
  }
  for (let index = 0; index < length; index++) {
    area.set(line.subarray(index * 4, index * 4 + 4), (start + index * stride) * 4);
  }
}
