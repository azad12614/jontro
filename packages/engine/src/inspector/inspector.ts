import { PDFArray, PDFDict, PDFDocument, PDFName, type PDFPage } from "@cantoo/pdf-lib";

import type { WorkerTool } from "../worker/serve-tool";
import { pdfVersion, readEncryption, readHiddenData } from "./read-pdf";

/** One report section: a title and its rows of label and value, all plain text. */
export interface ReportSection {
  readonly title: string;
  readonly rows: readonly (readonly [string, string])[];
}

const MM = 25.4 / 72;
/** Paper sizes in mm, portrait. A page within 2 mm of one takes its name. */
const PAPER = [
  ["A3", 297, 420],
  ["A4", 210, 297],
  ["A5", 148, 210],
  ["Letter", 215.9, 279.4],
  ["Legal", 215.9, 355.6],
] as const;

/** "A4 portrait", or "100 x 50 mm landscape" for an unnamed size; as the page is shown. */
function pageSizeName(page: PDFPage): string {
  const box = page.getCropBox();
  const turned = page.getRotation().angle % 180 !== 0;
  const width = (turned ? box.height : box.width) * MM;
  const height = (turned ? box.width : box.height) * MM;
  const way = width === height ? "square" : width > height ? "landscape" : "portrait";
  const [short, long] = [Math.min(width, height), Math.max(width, height)];
  const paper = PAPER.find(([, w, h]) => Math.abs(short - w) <= 2 && Math.abs(long - h) <= 2);
  const size = paper?.[0] ?? `${String(Math.round(width))} x ${String(Math.round(height))} mm`;
  return `${size} ${way}`;
}

/** Every font object in the file: its name without a subset tag, and whether it is embedded. */
export function readFonts(pdf: PDFDocument): { name: string; embedded: boolean }[] {
  const fonts = new Map<string, boolean>();
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue;
    if (object.lookupMaybe(PDFName.of("Type"), PDFName)?.decodeText() !== "Font") continue;
    const subtype = object.lookupMaybe(PDFName.of("Subtype"), PDFName)?.decodeText();
    // A CID font is listed through its Type0 parent.
    if (subtype === "CIDFontType0" || subtype === "CIDFontType2") continue;
    const base = object.lookupMaybe(PDFName.of("BaseFont"), PDFName)?.decodeText();
    const name = (base ?? (subtype === "Type3" ? "Type 3 font" : "Unnamed font")).replace(
      /^[A-Z]{6}\+/,
      "",
    );
    const descendant = object
      .lookupMaybe(PDFName.of("DescendantFonts"), PDFArray)
      ?.lookupMaybe(0, PDFDict);
    const descriptor = (descendant ?? object).lookupMaybe(PDFName.of("FontDescriptor"), PDFDict);
    const embedded =
      subtype === "Type3" ||
      ["FontFile", "FontFile2", "FontFile3"].some((key) => descriptor?.has(PDFName.of(key)));
    fonts.set(name, (fonts.get(name) ?? false) || embedded);
  }
  return [...fonts]
    .map(([name, embedded]) => ({ name, embedded }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const count = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

function kilobytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${String(Math.max(1, Math.round(bytes / 1024)))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The whole report. A protected PDF gets File and Security only: its content stays closed (D-066). */
export async function inspectReport(
  bytes: Uint8Array,
): Promise<readonly ReportSection[] | undefined> {
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    return undefined;
  }
  const pageCount = pdf.getPageCount();
  if (pageCount === 0) return undefined;
  const file: ReportSection = {
    title: "File",
    rows: [
      ["Size", kilobytes(bytes.length)],
      ["PDF version", pdfVersion(pdf, bytes) ?? "unknown"],
      ["Pages", String(pageCount)],
    ],
  };
  const encryption = await readEncryption(pdf, bytes);
  const security: ReportSection = {
    title: "Security",
    rows:
      encryption === null
        ? [["Encrypted", "No"]]
        : [
            ["Encrypted", `Yes, ${encryption.method}`],
            ["Password to open", encryption.needsPassword ? "Yes" : "No"],
            ["Limits", encryption.limits.length === 0 ? "None" : encryption.limits.join(", ")],
          ],
  };
  if (encryption !== null) return [file, security];

  const sizes = new Map<string, number>();
  for (const page of pdf.getPages()) {
    const name = pageSizeName(page);
    sizes.set(name, (sizes.get(name) ?? 0) + 1);
  }
  const fonts = readFonts(pdf);
  const hidden = readHiddenData(pdf, bytes);
  return [
    file,
    {
      title: "Pages",
      rows: [...sizes].map(([name, n]) => [name, count(n, "page", "pages")]),
    },
    {
      title: "Fonts",
      rows:
        fonts.length === 0
          ? [["Fonts", "None"]]
          : fonts.map(({ name, embedded }) => [name, embedded ? "Embedded" : "Not embedded"]),
    },
    security,
    {
      title: "Hidden data",
      rows: [
        ...hidden.info.map(({ field, value }): [string, string] => [field, value]),
        ["XMP metadata", hidden.xmpBytes === null ? "None" : kilobytes(hidden.xmpBytes)],
        ["Document ID", hidden.documentId === null ? "None" : "Yes"],
        ["Embedded files", String(hidden.embeddedFiles)],
        [
          "Comment authors",
          hidden.annotationAuthors.length === 0 ? "None" : hidden.annotationAuthors.join(", "),
        ],
        ["Old saved versions", String(hidden.oldVersions)],
      ],
    },
  ];
}

/**
 * PDF inspector (PRD tool 14, D-082). One input, no options. Read only. Output: UTF-8 JSON
 * `{ sections: [{ title, rows: [[label, value]] }] }`.
 */
export const inspectorTool: WorkerTool = {
  name: "pdf-inspector",
  async run(inputs, options) {
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1 || options !== undefined) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const sections = await inspectReport(input);
    if (sections === undefined) return { ok: false, error: { kind: "broken-pdf" } };
    return { ok: true, outputs: [new TextEncoder().encode(JSON.stringify({ sections }))] };
  },
};
