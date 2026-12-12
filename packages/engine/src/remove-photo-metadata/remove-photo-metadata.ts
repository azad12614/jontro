import { detectFileType } from "../file-type";
import type { ExifSummary } from "../image/exif";
import { readJpegMetadata, removeJpegMetadata } from "../image/jpeg-metadata";
import { readPngMetadata, removePngMetadata } from "../image/png-metadata";
import { readWebpMetadata, removeWebpMetadata } from "../image/webp-metadata";
import type { WorkerTool } from "../worker/serve-tool";

type Row = readonly [string, string];

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;
const unknownType = { ok: false, error: { kind: "unknown-file-type" } } as const;
const broken = { ok: false, error: { kind: "broken-image" } } as const;

/**
 * Remove photo metadata (PRD tool 19, D-104). Inputs: one or more JPG, PNG or WebP images. Options:
 * `{}`. Outputs: each image without its metadata, in order. No decode and no re-encode: the image
 * bytes are copied, so the pixels cannot change. The colour profile and the orientation stay.
 * `inspect` gives what was found as rows, for the page to show before the run.
 */
export const removePhotoMetadataTool: WorkerTool = {
  name: "remove-photo-metadata",
  inspect(input) {
    const rows = metadataRows(input);
    if (!rows.ok) return Promise.resolve(rows);
    return Promise.resolve({
      ok: true,
      info: { pageCount: 1, losses: [], hiddenData: rows.rows },
    });
  },
  run(inputs, options, reportProgress) {
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 0) {
      return Promise.resolve(invalidOptions);
    }
    if (inputs.length === 0) return Promise.resolve(invalidOptions);
    const outputs = [];
    for (const [index, input] of inputs.entries()) {
      const type = imageType(input);
      if (type === undefined) return Promise.resolve(unknownType);
      const cleaned = REMOVERS[type](input);
      if (cleaned === undefined) return Promise.resolve(broken);
      outputs.push(cleaned);
      reportProgress((index + 1) / inputs.length);
    }
    return Promise.resolve({ ok: true, outputs });
  },
};

const REMOVERS = {
  jpeg: removeJpegMetadata,
  png: removePngMetadata,
  webp: removeWebpMetadata,
} as const;

/** JPEG, PNG and WebP carry metadata we remove. BMP and GIF are refused, like a PDF. */
function imageType(bytes: Uint8Array): keyof typeof REMOVERS | undefined {
  const detected = detectFileType(bytes);
  if (!detected.ok) return undefined;
  const { type } = detected;
  return type === "jpeg" || type === "png" || type === "webp" ? type : undefined;
}

/** What the image carries, as label and value rows; the kept parts say "Kept". */
function metadataRows(
  bytes: Uint8Array,
): { readonly ok: true; readonly rows: readonly Row[] } | typeof unknownType | typeof broken {
  const type = imageType(bytes);
  if (type === undefined) return unknownType;
  const found: Row[] = [];
  let exif: ExifSummary | undefined;
  let profile: boolean;
  if (type === "jpeg") {
    const metadata = readJpegMetadata(bytes);
    if (metadata === undefined) return broken;
    ({ exif, profile } = metadata);
    if (metadata.xmp) found.push(["XMP data", "Yes"]);
    if (metadata.iptc) found.push(["IPTC data", "Yes"]);
    if (metadata.comment !== undefined) found.push(["Comment", metadata.comment]);
    if (metadata.otherApps > 0) found.push(["Other app data", count(metadata.otherApps, "block")]);
    if (metadata.trailing) found.push(["Data after the image", "Yes"]);
  } else if (type === "png") {
    const metadata = readPngMetadata(bytes);
    if (metadata === undefined) return broken;
    ({ exif, profile } = metadata);
    if (metadata.textKeys.length > 0) found.push(["Text notes", metadata.textKeys.join(", ")]);
    if (metadata.savedTime !== undefined) found.push(["Saved time", metadata.savedTime]);
    if (metadata.otherChunks > 0) found.push(["Other data", count(metadata.otherChunks, "chunk")]);
  } else {
    const metadata = readWebpMetadata(bytes);
    if (metadata === undefined) return broken;
    ({ exif, profile } = metadata);
    if (metadata.xmp) found.push(["XMP data", "Yes"]);
    if (metadata.otherChunks > 0) found.push(["Other data", count(metadata.otherChunks, "chunk")]);
  }
  const exifRows: Row[] =
    exif === undefined ? [] : [...exif.rows, ["EXIF data", count(exif.fieldCount, "field")]];
  const removable = [...exifRows, ...found];
  const kept: Row[] = [];
  if (profile) kept.push(["Colour profile", "Kept"]);
  if (exif !== undefined && exif.orientation !== 1) kept.push(["Orientation", "Kept"]);
  return {
    ok: true,
    rows: [...(removable.length > 0 ? removable : [["Metadata", "None found"] as const]), ...kept],
  };
}

function count(value: number, noun: string): string {
  return `${String(value)} ${noun}${value === 1 ? "" : "s"}`;
}
