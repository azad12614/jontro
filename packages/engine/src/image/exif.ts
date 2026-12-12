// Our own EXIF reader (M3 step 6, revises D-020: `exif-reader` needs Node's Buffer). EXIF is a TIFF
// block: IFD0, then the Exif and GPS IFDs it points to. We read only the fields Remove metadata
// shows, and the orientation it keeps. Bad offsets end the read; they never throw.
import { startsWith } from "./bytes";

/** EXIF orientation: 1 is upright; 5 to 8 swap width and height. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const TAG = {
  orientation: 0x0112,
  make: 0x010f,
  model: 0x0110,
  software: 0x0131,
  dateTime: 0x0132,
  artist: 0x013b,
  copyright: 0x8298,
  exifIfd: 0x8769,
  gpsIfd: 0x8825,
  dateTaken: 0x9003,
  lens: 0xa434,
  latitudeRef: 1,
  latitude: 2,
  longitudeRef: 3,
  longitude: 4,
} as const;

/** Bytes per value of each TIFF type: BYTE, ASCII, SHORT, LONG, RATIONAL, ..., SRATIONAL. */
const TYPE_SIZES: Readonly<Record<number, number>> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  6: 1,
  7: 1,
  8: 2,
  9: 4,
  10: 8,
};

/** The longest text we show from one field. */
const MAX_TEXT = 120;

export interface ExifSummary {
  readonly orientation: Orientation;
  /** The fields people care about, as label and value rows, in a fixed order. */
  readonly rows: readonly (readonly [string, string])[];
  /** Every field in IFD0 and the Exif and GPS IFDs. */
  readonly fieldCount: number;
}

interface Entry {
  readonly type: number;
  readonly count: number;
  /** Where the value starts, from the start of the TIFF block. */
  readonly at: number;
}

/**
 * Reads a TIFF block ("II" or "MM" first). Some PNG and WebP writers put JPEG's "Exif\0\0" before it,
 * so that is skipped. Undefined when the header does not parse.
 */
export function readExif(block: Uint8Array): ExifSummary | undefined {
  const tiff = startsWith(block, 0, "Exif\0\0") ? block.subarray(6) : block;
  if (tiff.length < 8) return undefined;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const order = view.getUint16(0);
  if (order !== 0x4949 && order !== 0x4d4d) return undefined;
  const little = order === 0x4949;
  if (view.getUint16(2, little) !== 42) return undefined;

  const ifd = (offset: number): Map<number, Entry> => {
    const entries = new Map<number, Entry>();
    if (offset + 2 > tiff.length) return entries;
    const count = view.getUint16(offset, little);
    for (let index = 0; index < count; index++) {
      const entry = offset + 2 + index * 12;
      if (entry + 12 > tiff.length) break;
      const type = view.getUint16(entry + 2, little);
      const valueCount = view.getUint32(entry + 4, little);
      const size = (TYPE_SIZES[type] ?? 0) * valueCount;
      const at = size <= 4 ? entry + 8 : view.getUint32(entry + 8, little);
      if (size === 0 || at + size > tiff.length) continue;
      entries.set(view.getUint16(entry, little), { type, count: valueCount, at });
    }
    return entries;
  };
  const short = (entry: Entry | undefined) =>
    entry?.type === 3 ? view.getUint16(entry.at, little) : undefined;
  const long = (entry: Entry | undefined) =>
    entry?.type === 4 ? view.getUint32(entry.at, little) : undefined;
  const text = (entry: Entry | undefined) => {
    if (entry?.type !== 2) return undefined;
    const raw = new TextDecoder().decode(tiff.subarray(entry.at, entry.at + entry.count));
    // Control characters (the NUL ending, padding) are not text to show.
    const clean = Array.from(raw, (char) => (char < " " || char === "\u007f" ? " " : char))
      .join("")
      .trim();
    return clean === "" ? undefined : clean.slice(0, MAX_TEXT);
  };
  const degrees = (entry: Entry | undefined) => {
    if (entry?.type !== 5 || entry.count !== 3) return undefined;
    const part = (index: number) => {
      const denominator = view.getUint32(entry.at + index * 8 + 4, little);
      return denominator === 0 ? 0 : view.getUint32(entry.at + index * 8, little) / denominator;
    };
    return part(0) + part(1) / 60 + part(2) / 3600;
  };

  const main = ifd(view.getUint32(4, little));
  const exifOffset = long(main.get(TAG.exifIfd));
  const gpsOffset = long(main.get(TAG.gpsIfd));
  const exif = exifOffset === undefined ? new Map<number, Entry>() : ifd(exifOffset);
  const gps = gpsOffset === undefined ? new Map<number, Entry>() : ifd(gpsOffset);

  const rows: [string, string][] = [];
  const latitude = degrees(gps.get(TAG.latitude));
  const longitude = degrees(gps.get(TAG.longitude));
  if (latitude !== undefined && longitude !== undefined) {
    const north = text(gps.get(TAG.latitudeRef)) !== "S";
    const east = text(gps.get(TAG.longitudeRef)) !== "W";
    rows.push([
      "GPS position",
      `${latitude.toFixed(5)}° ${north ? "N" : "S"}, ${longitude.toFixed(5)}° ${east ? "E" : "W"}`,
    ]);
  }
  const camera = [text(main.get(TAG.make)), text(main.get(TAG.model))].filter(Boolean).join(" ");
  if (camera !== "") rows.push(["Camera", camera]);
  const optional: [string, string | undefined][] = [
    ["Lens", text(exif.get(TAG.lens))],
    ["Date taken", dateText(text(exif.get(TAG.dateTaken)) ?? text(main.get(TAG.dateTime)))],
    ["Software", text(main.get(TAG.software))],
    ["Author", text(main.get(TAG.artist))],
    ["Copyright", text(main.get(TAG.copyright))],
  ];
  for (const [label, value] of optional) if (value !== undefined) rows.push([label, value]);

  const value = short(main.get(TAG.orientation));
  return {
    orientation: ORIENTATIONS.find((known) => known === value) ?? 1,
    rows,
    fieldCount: main.size + exif.size + gps.size,
  };
}

/** EXIF writes dates as "2026:01:02 03:04:05"; people read "2026-01-02 03:04:05". */
function dateText(value: string | undefined): string | undefined {
  return value?.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
}

/**
 * The smallest TIFF block that keeps a photo the right way up: one IFD with only the orientation
 * (TECH.md spike learning 4). Big-endian, 26 bytes.
 */
export function orientationOnlyExif(orientation: Orientation): Uint8Array<ArrayBuffer> {
  const tiff = new Uint8Array(26);
  const view = new DataView(tiff.buffer);
  view.setUint16(0, 0x4d4d); // "MM": big-endian.
  view.setUint16(2, 42);
  view.setUint32(4, 8); // IFD0 right after the header.
  view.setUint16(8, 1); // One field.
  view.setUint16(10, TAG.orientation);
  view.setUint16(12, 3); // SHORT
  view.setUint32(14, 1);
  view.setUint16(18, orientation); // A SHORT sits at the start of the 4-byte value; the rest is 0.
  return tiff; // The next-IFD offset (bytes 22 to 25) stays 0: no more IFDs.
}
