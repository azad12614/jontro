// M3 step 1b probe (test build only), inside our own Worker:
// - Bangla text with Hind Siliguri from bytes the page hands over (D-090);
// - the canvas size limit, found at runtime (D-095);
// - how well Canvas downscales, to decide whether @jsquash/resize is needed.
import { addFont } from "@jontro/engine/image/font";
import { canvasFits } from "@jontro/engine/image/canvas-limit";

import { inkProfile } from "./ink-profile";

addEventListener("message", (event: MessageEvent<unknown>) => {
  if (!(event.data instanceof ArrayBuffer)) return;
  void probe(event.data).then(
    (result) => {
      postMessage(result);
    },
    (error: unknown) => {
      postMessage({ error: String(error) });
    },
  );
});

async function probe(font: ArrayBuffer) {
  return { font: await bangla(font), limit: limit(), resize: resize() };
}

function context2d(width: number, height: number): OffscreenCanvasRenderingContext2D {
  const context = new OffscreenCanvas(width, height).getContext("2d");
  if (!context) throw new Error("no 2d context");
  return context;
}

async function bangla(font: ArrayBuffer) {
  const context = context2d(200, 80);
  // The fallback is drawn under another family name: Chromium keeps the fallback it resolved for a
  // font string, so the loaded family's string must first be used after the font is added.
  const fallback = inkProfile(context, "Not Loaded");
  await addFont("Hind Siliguri", font, "600");
  return {
    fallback,
    // WebKit keeps the font a canvas already resolved, so each draw gets a fresh canvas.
    loaded: inkProfile(context2d(200, 80), "Hind Siliguri"),
  };
}

function limit() {
  // The longest side, on a 1-pixel strip so the search costs almost no memory.
  let low = 1;
  let high = 1 << 17;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (canvasFits(middle, 1)) low = middle;
    else high = middle;
  }
  return {
    maxSide: low,
    // 268 MB, enough to show a large canvas works. Over-limit areas are not tried in CI: Firefox
    // allocated a 1 GB canvas one pixel over Chromium's 268,435,456-pixel limit (M3 step 1b).
    fits8192Square: canvasFits(8192, 8192),
  };
}

/** Spread of grey levels: 0 is a flat grey, a high value is moiré. */
function spread(pixels: Uint8ClampedArray): number {
  let sum = 0;
  let squares = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i] ?? 0;
    sum += value;
    squares += value * value;
  }
  const mean = sum / count;
  return Math.round(Math.sqrt(squares / count - mean * mean));
}

function resize() {
  // A black column every third pixel, made about 8 times smaller: a good filter gives a flat grey,
  // a poor one moiré. The uneven size keeps sample points from lining up with the stripes.
  const size = 800;
  const target = 97;
  const source = context2d(size, size);
  source.fillStyle = "#fff";
  source.fillRect(0, 0, size, size);
  source.fillStyle = "#000";
  for (let x = 0; x < size; x += 3) source.fillRect(x, 0, 1, size);

  const direct = context2d(target, target);
  direct.imageSmoothingQuality = "high";
  direct.drawImage(source.canvas, 0, 0, target, target);

  // Halving step by step, the usual trick when one step aliases.
  let halved = source;
  for (
    let side = Math.max(target, size / 2);
    halved.canvas.width > target;
    side = Math.max(target, Math.round(side / 2))
  ) {
    const next = context2d(side, side);
    next.imageSmoothingQuality = "high";
    next.drawImage(halved.canvas, 0, 0, side, side);
    halved = next;
  }
  return {
    direct: spread(direct.getImageData(0, 0, target, target).data),
    halved: spread(halved.getImageData(0, 0, target, target).data),
  };
}
