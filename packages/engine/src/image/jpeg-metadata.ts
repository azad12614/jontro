// The JPEG segment walker (M3 step 6, TECH.md spike learning 4). It reads the markers up to the
// start of scan, then copies the image data as it is: no decode, so the pixels cannot change.
import { ascii, concat, startsWith } from "./bytes";
import { type ExifSummary, type Orientation, orientationOnlyExif, readExif } from "./exif";

const SOI = 0xd8;
const SOS = 0xda;
const EOI = 0xd9;
const APP0 = 0xe0;
const APP1 = 0xe1;
const APP2 = 0xe2;
const APP13 = 0xed;
const APP14 = 0xee;
const COM = 0xfe;

const EXIF_ID = "Exif\0\0";
const ICC_ID = "ICC_PROFILE\0";
const XMP_IDS = ["http://ns.adobe.com/xap/1.0/\0", "http://ns.adobe.com/xmp/extension/\0"];

/** One marker segment: `start` at its 0xFF, `end` just past it. */
interface Segment {
  readonly marker: number;
  readonly start: number;
  readonly end: number;
}

interface Layout {
  readonly segments: readonly Segment[];
  /** Where the first start of scan begins. From there on is image data. */
  readonly scan: number;
  /** Just past the end-of-image marker; anything after it is not part of the image. */
  readonly end: number;
}

/** What a JPEG carries besides its pixels. */
export interface JpegMetadata {
  readonly exif: ExifSummary | undefined;
  readonly xmp: boolean;
  readonly iptc: boolean;
  readonly comment: string | undefined;
  /** App segments we drop that are none of the above (maker notes, previews). */
  readonly otherApps: number;
  /** Bytes after the end of the image: phones put a second picture there, with its own EXIF. */
  readonly trailing: boolean;
  readonly profile: boolean;
}

/** Undefined when the markers do not parse: the tool then refuses the file as broken. */
export function readJpegMetadata(bytes: Uint8Array): JpegMetadata | undefined {
  const layout = walk(bytes);
  if (layout === undefined) return undefined;
  let exif: ExifSummary | undefined;
  let xmp = false;
  let iptc = false;
  let comment: string | undefined;
  let otherApps = 0;
  let profile = false;
  for (const segment of layout.segments) {
    const kind = classify(bytes, segment);
    if (kind === "exif") exif ??= readExif(bytes.subarray(segment.start + 10, segment.end));
    else if (kind === "xmp") xmp = true;
    else if (kind === "iptc") iptc = true;
    else if (kind === "profile") profile = true;
    else if (kind === "comment") {
      comment ??= new TextDecoder().decode(bytes.subarray(segment.start + 4, segment.end)).trim();
    } else if (kind === "other-app") otherApps += 1;
  }
  return {
    exif,
    xmp,
    iptc,
    comment: comment === "" ? undefined : comment?.slice(0, 120),
    otherApps,
    trailing: layout.end < bytes.length,
    profile,
  };
}

/**
 * The JPEG without its metadata: keeps JFIF (APP0), the colour profile (APP2), Adobe's colour
 * transform (APP14) and every image segment. With an orientation other than upright, a minimal
 * EXIF with only that goes back in, so the photo still shows the right way up (D-037).
 */
export function removeJpegMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | undefined {
  const layout = walk(bytes);
  if (layout === undefined) return undefined;
  const orientation = readJpegMetadata(bytes)?.exif?.orientation ?? 1;
  const kept = layout.segments.filter((segment) => {
    const kind = classify(bytes, segment);
    return kind === "keep" || kind === "profile";
  });
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  const [first] = kept;
  const afterJfif = first?.marker === APP0 ? 1 : 0;
  for (const segment of kept.slice(0, afterJfif))
    parts.push(bytes.subarray(segment.start, segment.end));
  if (orientation !== 1) parts.push(exifSegment(orientation));
  for (const segment of kept.slice(afterJfif))
    parts.push(bytes.subarray(segment.start, segment.end));
  parts.push(bytes.subarray(layout.scan, layout.end));
  return concat(parts);
}

/** The orientation of a JPEG, 1 when it has no EXIF or the EXIF does not parse. */
export function jpegOrientation(bytes: Uint8Array): Orientation {
  return readJpegMetadata(bytes)?.exif?.orientation ?? 1;
}

type Kind = "exif" | "xmp" | "iptc" | "comment" | "profile" | "other-app" | "keep";

function classify(bytes: Uint8Array, { marker, start }: Segment): Kind {
  const data = start + 4;
  if (marker === COM) return "comment";
  if (marker === APP1) {
    if (startsWith(bytes, data, EXIF_ID)) return "exif";
    return XMP_IDS.some((id) => startsWith(bytes, data, id)) ? "xmp" : "other-app";
  }
  if (marker === APP13) return "iptc";
  if (marker === APP2) return startsWith(bytes, data, ICC_ID) ? "profile" : "other-app";
  if (marker === APP0 || marker === APP14) return "keep";
  return marker > APP0 && marker <= 0xef ? "other-app" : "keep";
}

/** The marker segments before the first scan, and where the image ends. */
function walk(bytes: Uint8Array): Layout | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const segments: Segment[] = [];
  let offset = 2;
  for (;;) {
    if (offset + 4 > bytes.length || bytes[offset] !== 0xff) return undefined;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1; // A fill byte before a marker.
      continue;
    }
    if (marker === SOS) break;
    const end = offset + 2 + view.getUint16(offset + 2);
    if (end < offset + 4 || end > bytes.length) return undefined;
    segments.push({ marker, start: offset, end });
    offset = end;
  }
  // Inside image data a 0xFF byte is always followed by 0x00 or a restart marker, so the first
  // 0xFF 0xD9 after the scan header is the end of the image.
  for (let index = offset + 2; index + 1 < bytes.length; index++) {
    if (bytes[index] === 0xff && bytes[index + 1] === EOI) {
      return { segments, scan: offset, end: index + 2 };
    }
  }
  return { segments, scan: offset, end: bytes.length };
}

function exifSegment(orientation: Orientation): Uint8Array {
  const tiff = orientationOnlyExif(orientation);
  const body = 2 + EXIF_ID.length + tiff.length;
  const header = [0xff, APP1, body >> 8, body & 0xff];
  return concat([Uint8Array.from(header), ascii(EXIF_ID), tiff]);
}
