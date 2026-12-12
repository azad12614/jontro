// Probe (test build only), inside our own Worker, through the image tools' encodeOutput:
// - M3 step 1: the @jsquash/webp fallback (D-028) encodes in every browser, forced even where the
//   canvas encodes WebP itself (D-089);
// - M3 step 3: a JPEG gets white behind transparent areas, not black (D-037).
import { encodeOutput } from "@jontro/engine/encode-output";

addEventListener("message", () => {
  void probe().then(
    (result) => {
      postMessage(result);
    },
    (error: unknown) => {
      postMessage({ error: String(error) });
    },
  );
});

/** The pixel at (x, 16) of the encoded image, as the browser decodes it. */
async function pixelAt(bytes: Uint8Array<ArrayBuffer>, type: string, x: number) {
  const decoded = await createImageBitmap(new Blob([bytes], { type }));
  const check = new OffscreenCanvas(decoded.width, decoded.height).getContext("2d");
  if (!check) throw new Error("no 2d context");
  check.drawImage(decoded, 0, 0);
  return {
    size: [decoded.width, decoded.height],
    pixel: [...check.getImageData(x, 16, 1, 1).data],
  };
}

/** True when each channel is within `tolerance` of `expected`: lossy codecs move colours a little. */
function near(pixel: number[], expected: number[], tolerance = 10): boolean {
  return expected.every((value, index) => Math.abs((pixel[index] ?? -999) - value) <= tolerance);
}

async function probe() {
  // Left half opaque red, right half transparent: checks colour and alpha both survive.
  const canvas = new OffscreenCanvas(64, 32);
  const context = canvas.getContext("2d");
  if (!context) return { error: "no 2d context" };
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 32, 32);
  const native = await canvas.convertToBlob({ type: "image/webp" });

  const webp = await encodeOutput(canvas, { type: "image/webp", quality: 0.9 }, true);
  const jpeg = await encodeOutput(canvas, { type: "image/jpeg", quality: 0.9 });
  if (!webp.ok || !jpeg.ok) return { error: "encode failed", webp: webp.ok, jpeg: jpeg.ok };
  const bytes = webp.bytes;
  const red = await pixelAt(bytes, "image/webp", 8);
  const clear = await pixelAt(bytes, "image/webp", 56);
  const jpegClear = await pixelAt(jpeg.bytes, "image/jpeg", 56);
  return {
    nativeWebp: native.type === "image/webp",
    header: String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)),
    size: red.size,
    red: red.pixel,
    redKept: near(red.pixel, [255, 0, 0, 255]),
    clear: clear.pixel,
    jpegClear: jpegClear.pixel,
    jpegClearIsWhite: near(jpegClear.pixel, [255, 255, 255, 255]),
  };
}
