// WebP encoding for browsers whose canvas cannot encode WebP (Safari, D-028). Loaded only on that
// path, so nobody else pays the download. The codec's own glue loads its .wasm file from our origin
// (D-096), the one network request it makes; our code here makes none.
import encode from "@jsquash/webp/encode";

/** Encodes the pixels as WebP. `quality` is 0 to 1, as for `convertToBlob`. */
export async function encodeWebp(
  image: ImageData,
  quality = 0.8,
): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await encode(image, { quality: Math.round(quality * 100) }));
}
