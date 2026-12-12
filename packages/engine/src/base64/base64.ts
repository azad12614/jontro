// Image to Base64 (PRD tool 26, D-112): our own Base64 encoder, so it is the same in every browser
// and Bun tests it. It is one quick pass over the bytes, so it runs on the page with no Worker.
import type { FileType } from "../file-type";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** The MIME type a data URL names, for each image type we read. */
const IMAGE_TYPES: Readonly<Record<Exclude<FileType, "pdf">, string>> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
};

/** Standard Base64 (RFC 4648), with `=` padding and no line breaks. */
export function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  // Joined in chunks: one string per 3 bytes would be slow on a large file.
  const chunk = 3 * 4096;
  for (let start = 0; start < bytes.length; start += chunk) {
    let text = "";
    const end = Math.min(start + chunk, bytes.length);
    for (let index = start; index < end; index += 3) {
      const a = bytes[index] ?? 0;
      const b = bytes[index + 1] ?? 0;
      const c = bytes[index + 2] ?? 0;
      const left = end - index;
      text += ALPHABET.charAt(a >> 2);
      text += ALPHABET.charAt(((a & 3) << 4) | (b >> 4));
      text += left > 1 ? ALPHABET.charAt(((b & 15) << 2) | (c >> 6)) : "=";
      text += left > 2 ? ALPHABET.charAt(c & 63) : "=";
    }
    parts.push(text);
  }
  return parts.join("");
}

/** A data URL: `data:<type>;base64,<Base64>`. */
export function dataUrl(type: Exclude<FileType, "pdf">, base64: string): string {
  return `data:${IMAGE_TYPES[type]};base64,${base64}`;
}
