// M3 step 1 probe (test build only): does the @jsquash/webp fallback (D-028) encode inside our own
// Worker under the page's CSP, in every browser, even where the canvas encodes WebP itself (D-089)?
import { encodeWebp } from "@jontro/engine/webp";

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

async function probe() {
  // Left half opaque red, right half transparent: checks colour and alpha both survive.
  const canvas = new OffscreenCanvas(64, 32);
  const context = canvas.getContext("2d");
  if (!context) return { error: "no 2d context" };
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 32, 32);
  const native = await canvas.convertToBlob({ type: "image/webp" });

  const bytes = await encodeWebp(context.getImageData(0, 0, 64, 32), 0.9);
  const header = String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12));
  const decoded = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
  const check = new OffscreenCanvas(decoded.width, decoded.height).getContext("2d");
  if (!check) return { error: "no 2d context" };
  check.drawImage(decoded, 0, 0);
  const [r = 0, g = 255, b = 255, a = 0] = check.getImageData(8, 16, 1, 1).data;
  return {
    nativeWebp: native.type === "image/webp",
    header,
    size: [decoded.width, decoded.height],
    // Lossy WebP may move pure red by a step or two.
    red: [r, g, b, a],
    redKept: r > 245 && g < 10 && b < 10 && a === 255,
    clear: [...check.getImageData(56, 16, 1, 1).data],
  };
}
