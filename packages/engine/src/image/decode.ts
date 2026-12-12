// Opens an input image for the image tools (M3 step 3). The browser decodes it, and applies its EXIF
// orientation, so the pixels are the right way up (M1 step 7). Animated images give their first
// frame, and the tool says so (D-037).
import { detectFileType, type FileType } from "../file-type";
import type { EngineError } from "../worker/protocol";
import { isAnimated } from "./read-header";

type ImageType = Exclude<FileType, "pdf">;

export type DecodeResult =
  | {
      readonly ok: true;
      readonly bitmap: ImageBitmap;
      readonly type: ImageType;
      readonly animated: boolean;
    }
  | { readonly ok: false; readonly error: EngineError };

/** Decodes one image. A PDF or an unknown file is `unknown-file-type`; a damaged one `broken-image`. */
export async function decodeImage(bytes: Uint8Array<ArrayBuffer>): Promise<DecodeResult> {
  const detected = detectFileType(bytes);
  if (!detected.ok || detected.type === "pdf") {
    return { ok: false, error: { kind: "unknown-file-type" } };
  }
  const { type } = detected;
  try {
    const bitmap = await createImageBitmap(new Blob([bytes]));
    return { ok: true, bitmap, type, animated: isAnimated(type, bytes) };
  } catch {
    return { ok: false, error: { kind: "broken-image" } };
  }
}
