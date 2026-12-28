/**
 * Messages between a tool page and its Worker (TECH.md section 3, "Worker protocol").
 * Every message is parsed on arrival. Anything that does not match is rejected with a typed error.
 */

/** Errors the Worker can report. Each is a plain object, so it survives structured clone. */
export type EngineError =
  | { readonly kind: "malformed-message" }
  | { readonly kind: "unknown-tool" }
  | { readonly kind: "invalid-options" }
  | { readonly kind: "unknown-file-type" }
  | { readonly kind: "unsupported-output-type" }
  | { readonly kind: "protected-pdf" }
  | { readonly kind: "needs-password" }
  | { readonly kind: "wrong-password" }
  | { readonly kind: "broken-pdf" }
  | { readonly kind: "broken-image" }
  | { readonly kind: "not-protected" }
  | { readonly kind: "non-latin-text" }
  | { readonly kind: "image-too-large" }
  | { readonly kind: "internal" };

const ENGINE_ERROR_KINDS = [
  "malformed-message",
  "unknown-tool",
  "invalid-options",
  "unknown-file-type",
  "unsupported-output-type",
  "protected-pdf",
  "needs-password",
  "wrong-password",
  "broken-pdf",
  "broken-image",
  "not-protected",
  "non-latin-text",
  "image-too-large",
  "internal",
] as const;

/** What a file loses in the new one (merge, split: PDF parts; image to PDF: animation). Shown before the run. */
export type CopyLoss = "form-fields" | "bookmarks" | "signature" | "animation";

const COPY_LOSSES = ["form-fields", "bookmarks", "signature", "animation"] as const;

/** What a tool learns about one file before the run (`inspect`, D-067). */
export interface FileInfo {
  readonly pageCount: number;
  readonly losses: readonly CopyLoss[];
  /** Remove metadata only (D-083): the hidden data rows, label and value, as the inspector shows them. */
  readonly hiddenData?: readonly (readonly [string, string])[];
  /** Watermark and page numbers only: each page's size as shown, in points, for the preview. */
  readonly pageSizes?: readonly PageSize[];
  /** Fill forms only: each form field's name and type, for the site's field UI. */
  readonly formFields?: readonly { readonly name: string; readonly type: string }[];
}

export interface PageSize {
  readonly width: number;
  readonly height: number;
}

/**
 * `run` runs the tool. `inspect` reads one file (`inputs[0]`) and answers with its `FileInfo`.
 * `render` draws a preview: one page of a PDF as a thumbnail (options `{ page, width, rotation }`), or
 * a small filtered copy of an image (the Filters settings, D-093). Its inputs are the file, or nothing
 * to reuse the file the Worker already holds open.
 */
export interface RunRequest {
  readonly type: "run" | "inspect" | "render";
  readonly jobId: number;
  readonly tool: string;
  readonly options: unknown;
  readonly inputs: readonly ArrayBuffer[];
}

export type WorkerResponse =
  | { readonly type: "progress"; readonly jobId: number; readonly fraction: number }
  | { readonly type: "done"; readonly jobId: number; readonly outputs: readonly ArrayBuffer[] }
  | { readonly type: "inspected"; readonly jobId: number; readonly info: FileInfo }
  | { readonly type: "rendered"; readonly jobId: number; readonly image: ImageBitmap }
  /** `jobId` is null when the request was too malformed to read its job id. */
  | { readonly type: "error"; readonly jobId: number | null; readonly error: EngineError };

/**
 * A request the Worker itself made (PDF.js files, the WebP `.wasm`). The page's Resource Timing list
 * does not have these, so the Worker sends them for the network log (D-051). `time` is milliseconds
 * since the epoch, as the Worker and the page count from different starts.
 */
export interface WorkerRequest {
  readonly name: string;
  readonly initiatorType: string;
  readonly time: number;
}

type Parsed<T> = { readonly ok: true; readonly value: T } | { readonly ok: false };

function parseBuffers(value: unknown): Parsed<readonly ArrayBuffer[]> {
  if (!Array.isArray(value)) return { ok: false };
  const buffers: ArrayBuffer[] = [];
  for (const item of value) {
    if (!(item instanceof ArrayBuffer)) return { ok: false };
    buffers.push(item);
  }
  return { ok: true, value: buffers };
}

function parseJobId(value: unknown): Parsed<number> {
  return Number.isSafeInteger(value) && typeof value === "number"
    ? { ok: true, value }
    : { ok: false };
}

function parseEngineError(value: unknown): Parsed<EngineError> {
  if (typeof value !== "object" || value === null || !("kind" in value)) return { ok: false };
  const kind = ENGINE_ERROR_KINDS.find((known) => known === value.kind);
  return kind === undefined ? { ok: false } : { ok: true, value: { kind } };
}

function parsePageSizes(value: unknown): Parsed<readonly PageSize[]> {
  if (!Array.isArray(value)) return { ok: false };
  const items: readonly unknown[] = value;
  const sizes: PageSize[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) return { ok: false };
    if (!("width" in item) || !("height" in item)) return { ok: false };
    const { width, height } = item;
    if (typeof width !== "number" || typeof height !== "number") return { ok: false };
    if (!(width > 0) || !(height > 0)) return { ok: false };
    sizes.push({ width, height });
  }
  return { ok: true, value: sizes };
}

function parseFileInfo(value: unknown): Parsed<FileInfo> {
  if (typeof value !== "object" || value === null) return { ok: false };
  if (!("pageCount" in value) || !("losses" in value) || !Array.isArray(value.losses)) {
    return { ok: false };
  }
  const { pageCount } = value;
  if (typeof pageCount !== "number" || !Number.isSafeInteger(pageCount) || pageCount < 1) {
    return { ok: false };
  }
  const losses: CopyLoss[] = [];
  for (const item of value.losses) {
    const loss = COPY_LOSSES.find((known) => known === item);
    if (loss === undefined) return { ok: false };
    losses.push(loss);
  }
  const info: {
    pageCount: number;
    losses: CopyLoss[];
    pageSizes?: readonly PageSize[];
    hiddenData?: readonly (readonly [string, string])[];
    formFields?: readonly { readonly name: string; readonly type: string }[];
  } = {
    pageCount,
    losses,
  };
  if ("pageSizes" in value && value.pageSizes !== undefined) {
    const pageSizes = parsePageSizes(value.pageSizes);
    if (!pageSizes.ok) return { ok: false };
    info.pageSizes = pageSizes.value;
  }
  if ("hiddenData" in value && value.hiddenData !== undefined) {
    if (!Array.isArray(value.hiddenData)) return { ok: false };
    const hiddenData: [string, string][] = [];
    const hiddenDataArray: readonly unknown[] = value.hiddenData;
    for (const row of hiddenDataArray) {
      if (!Array.isArray(row) || row.length !== 2) return { ok: false };
      const rowTuple: readonly unknown[] = row;
      const [label, text] = rowTuple;
      if (typeof label !== "string" || typeof text !== "string") return { ok: false };
      hiddenData.push([label, text]);
    }
    info.hiddenData = hiddenData;
  }
  if ("formFields" in value && value.formFields !== undefined) {
    if (!Array.isArray(value.formFields)) return { ok: false };
    const formFields: { readonly name: string; readonly type: string }[] = [];
    const formFieldsArray: readonly unknown[] = value.formFields;
    for (const item of formFieldsArray) {
      if (typeof item !== "object" || item === null) return { ok: false };
      if (!("name" in item) || !("type" in item)) return { ok: false };
      if (typeof item.name !== "string" || typeof item.type !== "string") return { ok: false };
      formFields.push({ name: item.name, type: item.type });
    }
    info.formFields = formFields;
  }
  return { ok: true, value: info };
}

const REQUEST_TYPES = ["run", "inspect", "render"] as const;

/** Parses a message that arrived in the Worker. */
export function parseRunRequest(data: unknown): Parsed<RunRequest> {
  if (typeof data !== "object" || data === null) return { ok: false };
  if (!("type" in data)) return { ok: false };
  const type = REQUEST_TYPES.find((known) => known === data.type);
  if (type === undefined) return { ok: false };
  if (!("jobId" in data) || !("tool" in data) || !("inputs" in data)) return { ok: false };
  const jobId = parseJobId(data.jobId);
  const inputs = parseBuffers(data.inputs);
  if (!jobId.ok || !inputs.ok || typeof data.tool !== "string") return { ok: false };
  const options = "options" in data ? data.options : undefined;
  return {
    ok: true,
    value: { type, jobId: jobId.value, tool: data.tool, options, inputs: inputs.value },
  };
}

/**
 * PDF.js's worker code starts itself in any Worker that imports it and posts this handshake once.
 * The runner skips exactly this shape; every other unknown message still fails safe (D-062).
 */
export function isPdfjsHandshake(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    "sourceName" in data &&
    data.sourceName === "worker" &&
    "targetName" in data &&
    data.targetName === "main" &&
    "action" in data &&
    data.action === "ready"
  );
}

/** Parses the Worker's own request report. Any other message is not one. */
export function parseWorkerRequests(data: unknown): Parsed<readonly WorkerRequest[]> {
  if (typeof data !== "object" || data === null) return { ok: false };
  if (!("type" in data) || data.type !== "requests") return { ok: false };
  if (!("requests" in data) || !Array.isArray(data.requests)) return { ok: false };
  const items: readonly unknown[] = data.requests;
  const requests: WorkerRequest[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) return { ok: false };
    if (!("name" in item) || !("initiatorType" in item) || !("time" in item)) return { ok: false };
    const { name, initiatorType, time } = item;
    if (typeof name !== "string" || !URL.canParse(name)) return { ok: false };
    if (typeof initiatorType !== "string" || typeof time !== "number") return { ok: false };
    requests.push({ name, initiatorType, time });
  }
  return { ok: true, value: requests };
}

/** Parses a message that arrived from the Worker. */
export function parseWorkerResponse(data: unknown): Parsed<WorkerResponse> {
  if (typeof data !== "object" || data === null) return { ok: false };
  if (!("type" in data) || !("jobId" in data)) return { ok: false };
  if (data.type === "error" && "error" in data) {
    const error = parseEngineError(data.error);
    if (!error.ok) return { ok: false };
    if (data.jobId === null)
      return { ok: true, value: { type: "error", jobId: null, error: error.value } };
    const jobId = parseJobId(data.jobId);
    return jobId.ok
      ? { ok: true, value: { type: "error", jobId: jobId.value, error: error.value } }
      : { ok: false };
  }
  const jobId = parseJobId(data.jobId);
  if (!jobId.ok) return { ok: false };
  if (data.type === "progress" && "fraction" in data) {
    const { fraction } = data;
    if (typeof fraction !== "number" || !(fraction >= 0 && fraction <= 1)) return { ok: false };
    return { ok: true, value: { type: "progress", jobId: jobId.value, fraction } };
  }
  if (data.type === "inspected" && "info" in data) {
    const info = parseFileInfo(data.info);
    return info.ok
      ? { ok: true, value: { type: "inspected", jobId: jobId.value, info: info.value } }
      : { ok: false };
  }
  if (data.type === "rendered" && "image" in data) {
    // Bun has no ImageBitmap, so in tests every image is rejected.
    const { image } = data;
    return typeof ImageBitmap === "function" && image instanceof ImageBitmap
      ? { ok: true, value: { type: "rendered", jobId: jobId.value, image } }
      : { ok: false };
  }
  if (data.type === "done" && "outputs" in data) {
    const outputs = parseBuffers(data.outputs);
    return outputs.ok
      ? { ok: true, value: { type: "done", jobId: jobId.value, outputs: outputs.value } }
      : { ok: false };
  }
  return { ok: false };
}

/**
 * The buffer to transfer for a byte view. A view over part of a larger buffer is copied first,
 * so the transfer never moves bytes the view does not own.
 */
export function ownBuffer(bytes: Uint8Array<ArrayBuffer>): ArrayBuffer {
  const coversWholeBuffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength;
  return coversWholeBuffer ? bytes.buffer : bytes.slice().buffer;
}
