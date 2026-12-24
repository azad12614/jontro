import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
} from "@cantoo/pdf-lib";

// What a PDF holds besides its pages: read by the inspector (D-082) and by Remove metadata.

export interface Encryption {
  readonly method: string;
  readonly needsPassword: boolean;
  /** What the file asks readers not to do, in plain words. */
  readonly limits: readonly string[];
}

interface HiddenData {
  /** Info dictionary fields that are set, in a fixed order. */
  readonly info: readonly { readonly field: string; readonly value: string }[];
  /** The XMP metadata block's size in bytes, or null when there is none. */
  readonly xmpBytes: number | null;
  readonly documentId: string | null;
  readonly embeddedFiles: number;
  /** Distinct authors written on comments and other markup (not form fields). */
  readonly annotationAuthors: readonly string[];
  /** Earlier saved versions kept inside the file (incremental updates). */
  readonly oldVersions: number;
}

const decoder = new TextDecoder("latin1");

/** The header version ("1.7"), or the catalog's /Version when it is set. */
export function pdfVersion(pdf: PDFDocument, bytes: Uint8Array): string | undefined {
  const fromCatalog = pdf.catalog.lookupMaybe(PDFName.of("Version"), PDFName)?.decodeText();
  return fromCatalog ?? /%PDF-(\d\.\d)/.exec(decoder.decode(bytes.subarray(0, 1024)))?.[1];
}

/**
 * Earlier versions: one `startxref` per save; a linearized file has one more of its own. A marker
 * inside a stream (an attached PDF stored uncompressed) belongs to that stream, not to this file.
 */
export function oldVersions(pdf: PDFDocument, bytes: Uint8Array): number {
  const count = (data: Uint8Array): number => decoder.decode(data).split("startxref").length - 1;
  const inStreams = pdf.context
    .enumerateIndirectObjects()
    .reduce(
      (sum, [, object]) => sum + (object instanceof PDFRawStream ? count(object.contents) : 0),
      0,
    );
  const linearized = decoder.decode(bytes.subarray(0, 1024)).includes("/Linearized") ? 1 : 0;
  return Math.max(0, count(bytes) - inStreams - 1 - linearized);
}

/** The encryption of a file loaded with `ignoreEncryption`, or null when it has none. */
export async function readEncryption(
  pdf: PDFDocument,
  bytes: Uint8Array,
): Promise<Encryption | null> {
  const encrypt = pdf.context.lookupMaybe(pdf.context.trailerInfo.Encrypt, PDFDict);
  if (encrypt === undefined) return null;
  const number = (key: string): number | undefined =>
    encrypt.lookupMaybe(PDFName.of(key), PDFNumber)?.asNumber();
  const version = number("V") ?? 0;
  const cfm = encrypt
    .lookupMaybe(PDFName.of("CF"), PDFDict)
    ?.lookupMaybe(PDFName.of("StdCF"), PDFDict)
    ?.lookupMaybe(PDFName.of("CFM"), PDFName)
    ?.decodeText();
  const method =
    version >= 5
      ? "AES-256"
      : version === 4
        ? cfm === "AESV2"
          ? "AES-128"
          : "RC4 128-bit"
        : `RC4 ${String(number("Length") ?? 40)}-bit`;
  // Only to report whether a password is needed; the opened copy is thrown away (D-082).
  let needsPassword = false;
  try {
    await PDFDocument.load(bytes, { password: "", updateMetadata: false });
  } catch {
    needsPassword = true;
  }
  const allowed = number("P") ?? -1;
  const bit = (position: number): boolean => (allowed & (1 << (position - 1))) !== 0;
  const limits = [
    [3, "printing"],
    [5, "copying text"],
    [4, "changes"],
    [6, "comments"],
    [9, "filling forms"],
    [11, "page assembly"],
  ] as const;
  return {
    method,
    needsPassword,
    limits: limits.filter(([position]) => !bit(position)).map(([, name]) => name),
  };
}

/** Info keys in reading order, with plain names; any other key is listed after them as is. */
const INFO_NAMES: Readonly<Record<string, string>> = {
  Title: "Title",
  Author: "Author",
  Subject: "Subject",
  Keywords: "Keywords",
  Creator: "Creator",
  Producer: "Producer",
  CreationDate: "Created",
  ModDate: "Modified",
};

/** "D:20261211093000+06'00'" becomes "2026-12-11 09:30"; anything else stays as written. */
export function pdfDate(text: string): string {
  const match = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(text);
  if (match === null) return text;
  const [, year, month, day, hour, minute] = match;
  const date = [year, month, day].filter((part) => part !== undefined).join("-");
  return hour === undefined ? date : `${date} ${hour}:${minute ?? "00"}`;
}

/** Every field in the Info dictionary that holds text, known ones first. */
function readInfo(pdf: PDFDocument): { field: string; value: string }[] {
  const info = pdf.context.lookupMaybe(pdf.context.trailerInfo.Info, PDFDict);
  if (info === undefined) return [];
  const order = Object.keys(INFO_NAMES);
  const rank = (key: string): number => {
    const at = order.indexOf(key);
    return at === -1 ? order.length : at;
  };
  return info
    .keys()
    .map((key) => key.decodeText())
    .sort((a, b) => rank(a) - rank(b))
    .flatMap((key) => {
      const value = info.lookup(PDFName.of(key));
      if (!(value instanceof PDFString || value instanceof PDFHexString)) return [];
      const text = value.decodeText().trim();
      if (text === "") return [];
      const dated = key === "CreationDate" || key === "ModDate" ? pdfDate(text) : text;
      return [{ field: INFO_NAMES[key] ?? key, value: dated }];
    });
}

/** Metadata and other hidden data of an open (unencrypted) PDF. */
function readHiddenData(pdf: PDFDocument, bytes: Uint8Array): HiddenData {
  const info = readInfo(pdf);
  const xmp = pdf.catalog.lookup(PDFName.of("Metadata"));
  const id = pdf.context.lookupMaybe(pdf.context.trailerInfo.ID, PDFArray)?.get(0);
  const documentId =
    id instanceof PDFHexString ? id.asString() : id instanceof PDFString ? id.asString() : null;
  const authors = new Set<string>();
  let attachments = 0;
  for (const page of pdf.getPages()) {
    for (const item of page.node.Annots()?.asArray() ?? []) {
      const annotation = pdf.context.lookupMaybe(item, PDFDict);
      const subtype = annotation?.lookupMaybe(PDFName.of("Subtype"), PDFName)?.decodeText();
      if (annotation === undefined || subtype === "Widget") continue;
      if (subtype === "FileAttachment") attachments++;
      const author = annotation.get(PDFName.of("T"));
      if (author instanceof PDFString || author instanceof PDFHexString) {
        authors.add(author.decodeText());
      }
    }
  }
  const names = pdf.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  const files = names?.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict);
  return {
    info,
    xmpBytes: xmp instanceof PDFStream ? xmp.getContentsSize() : null,
    documentId,
    embeddedFiles: (files === undefined ? 0 : countNames(pdf, files)) + attachments,
    annotationAuthors: [...authors].sort(),
    oldVersions: oldVersions(pdf, bytes),
  };
}

/** Entries in a name tree: pairs in /Names, plus those of its /Kids. */
function countNames(pdf: PDFDocument, node: PDFDict, depth = 0): number {
  if (depth > 32) return 0;
  const own = (node.lookupMaybe(PDFName.of("Names"), PDFArray)?.size() ?? 0) / 2;
  const kids = node.lookupMaybe(PDFName.of("Kids"), PDFArray)?.asArray() ?? [];
  return kids.reduce<number>((sum, kid) => {
    const child = pdf.context.lookupMaybe(kid, PDFDict);
    return sum + (child === undefined ? 0 : countNames(pdf, child, depth + 1));
  }, Math.floor(own));
}

/** File sizes as people read them: whole KB, or MB with one decimal. */
export function kilobytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${String(Math.max(1, Math.round(bytes / 1024)))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Bytes taken by each category of stream content in the PDF. */
interface SizeBreakdown {
  readonly images: number;
  readonly fonts: number;
  readonly content: number;
  readonly metadata: number;
  readonly rest: number;
  readonly total: number;
}

/** Tally stream bytes by category so the inspector can show what can shrink. */
function sizeBreakdown(pdf: PDFDocument): SizeBreakdown {
  let images = 0;
  let fonts = 0;
  let content = 0;
  let metadata = 0;
  let rest = 0;

  const fontFiles = new Set<string>();
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    if (object.lookupMaybe(PDFName.of("Type"), PDFName)?.decodeText() !== "Font") continue;
    const descriptor = object.lookupMaybe(PDFName.of("FontDescriptor"), PDFDict);
    if (descriptor === undefined) continue;
    for (const key of ["FontFile", "FontFile2", "FontFile3"]) {
      const ref = descriptor.lookupMaybe(PDFName.of(key), PDFRef);
      if (ref !== undefined) fontFiles.add(ref.tag);
    }
  }

  let metadataRef: PDFRef | undefined;
  try {
    const metadataObj = pdf.catalog.lookup(PDFName.of("Metadata"));
    metadataRef = metadataObj instanceof PDFRef ? metadataObj : undefined;
  } catch {
    metadataRef = undefined;
  }

  for (const [ref, object] of pdf.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const size = object.contents.length;
    const dict = object.dict;

    const subtypeObj = dict.lookup(PDFName.of("Subtype"));
    const subtype = subtypeObj instanceof PDFName ? subtypeObj.decodeText() : undefined;

    if (subtype === "Image") {
      images += size;
    } else if (fontFiles.has(ref.tag)) {
      fonts += size;
    } else if (ref.tag === metadataRef?.tag) {
      metadata += size;
    } else if (subtype === "Type3") {
      // Type3 fonts draw with content streams; count them as content.
      content += size;
    } else {
      rest += size;
    }
  }

  const total = images + fonts + content + metadata + rest;
  return { images, fonts, content, metadata, rest, total };
}

/** The inspector's size breakdown rows. */
export function sizeBreakdownRows(pdf: PDFDocument): [string, string][] {
  const breakdown = sizeBreakdown(pdf);
  const total = breakdown.total;
  const share = (label: string, bytes: number): [string, string] => [
    label,
    bytes === 0 ? "None" : `${kilobytes(bytes)} (${String(Math.round((bytes / total) * 100))}%)`,
  ];
  return [
    share("Images", breakdown.images),
    share("Fonts", breakdown.fonts),
    share("Page content", breakdown.content),
    share("Metadata", breakdown.metadata),
    share("Other", breakdown.rest),
    ["Total", kilobytes(total)],
  ];
}

/** The inspector's Hidden data rows, also shown by Remove metadata before and after its run. */
export function hiddenDataRows(pdf: PDFDocument, bytes: Uint8Array): [string, string][] {
  const hidden = readHiddenData(pdf, bytes);
  return [
    ...hidden.info.map(({ field, value }): [string, string] => [field, value]),
    ["XMP metadata", hidden.xmpBytes === null ? "None" : kilobytes(hidden.xmpBytes)],
    ["Document ID", hidden.documentId === null ? "None" : "Yes"],
    ["Embedded files", String(hidden.embeddedFiles)],
    [
      "Comment authors",
      hidden.annotationAuthors.length === 0 ? "None" : hidden.annotationAuthors.join(", "),
    ],
    ["Old saved versions", String(hidden.oldVersions)],
  ];
}
