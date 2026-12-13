import {
  type EngineError,
  type FileInfo,
  ownBuffer,
  parseRunRequest,
  type WorkerResponse,
} from "./protocol";

type Answer<T> = ({ readonly ok: true } & T) | { readonly ok: false; readonly error: EngineError };

type ToolResult =
  | { readonly ok: true; readonly outputs: readonly Uint8Array<ArrayBuffer>[] }
  | { readonly ok: false; readonly error: EngineError };

/** One tool as the Worker runs it. The tool parses its own options and rejects unknown ones. */
export interface WorkerTool {
  readonly name: string;
  run(
    inputs: readonly Uint8Array<ArrayBuffer>[],
    options: unknown,
    reportProgress: (fraction: number) => void,
  ): Promise<ToolResult>;
  /** Reads one file before the run (D-067). Tools without it answer `inspect` with `internal`. */
  inspect?(input: Uint8Array<ArrayBuffer>): Promise<Answer<{ readonly info: FileInfo }>>;
  /**
   * Draws one page as a thumbnail. `input` is a new file to open, or undefined to reuse the open one.
   * Tools without it answer `render` with `internal`.
   */
  render?(
    input: Uint8Array<ArrayBuffer> | undefined,
    options: unknown,
  ): Promise<Answer<{ readonly image: ImageBitmap }>>;
}

export type PostResponse = (response: WorkerResponse, transfer: Transferable[]) => void;

/** Handles one message that arrived in the Worker. Never throws: every failure is posted as an error. */
export async function handleMessage(
  data: unknown,
  tool: WorkerTool,
  post: PostResponse,
): Promise<void> {
  const request = parseRunRequest(data);
  if (!request.ok) {
    post({ type: "error", jobId: null, error: { kind: "malformed-message" } }, []);
    return;
  }
  const { jobId } = request.value;
  if (request.value.tool !== tool.name) {
    post({ type: "error", jobId, error: { kind: "unknown-tool" } }, []);
    return;
  }

  const inputs = request.value.inputs.map((buffer) => new Uint8Array(buffer));
  if (request.value.type === "inspect") {
    // Exactly one file; anything else is a message that does not match (fail safe).
    await inspect(jobId, inputs.length === 1 ? inputs[0] : undefined, tool, post);
    return;
  }
  if (request.value.type === "render") {
    // At most one file; more is a message that does not match (fail safe).
    if (inputs.length > 1) post({ type: "error", jobId, error: { kind: "malformed-message" } }, []);
    else await render(jobId, inputs[0], request.value.options, tool, post);
    return;
  }
  const reportProgress = (fraction: number): void => {
    post({ type: "progress", jobId, fraction: Math.min(1, Math.max(0, fraction)) }, []);
  };

  let result: ToolResult;
  try {
    result = await tool.run(inputs, request.value.options, reportProgress);
  } catch {
    post({ type: "error", jobId, error: { kind: "internal" } }, []);
    return;
  }

  if (!result.ok) {
    post({ type: "error", jobId, error: result.error }, []);
    return;
  }
  const outputs = result.outputs.map(ownBuffer);
  // A buffer listed twice in a transfer list throws, so each one is listed once.
  post({ type: "done", jobId, outputs }, [...new Set(outputs)]);
}

async function inspect(
  jobId: number,
  input: Uint8Array<ArrayBuffer> | undefined,
  tool: WorkerTool,
  post: PostResponse,
): Promise<void> {
  if (input === undefined) {
    post({ type: "error", jobId, error: { kind: "malformed-message" } }, []);
    return;
  }
  try {
    const result = await tool.inspect?.(input);
    if (result === undefined) post({ type: "error", jobId, error: { kind: "internal" } }, []);
    else if (result.ok) post({ type: "inspected", jobId, info: result.info }, []);
    else post({ type: "error", jobId, error: result.error }, []);
  } catch {
    post({ type: "error", jobId, error: { kind: "internal" } }, []);
  }
}

async function render(
  jobId: number,
  input: Uint8Array<ArrayBuffer> | undefined,
  options: unknown,
  tool: WorkerTool,
  post: PostResponse,
): Promise<void> {
  try {
    const result = await tool.render?.(input, options);
    if (result === undefined) post({ type: "error", jobId, error: { kind: "internal" } }, []);
    else if (result.ok) post({ type: "rendered", jobId, image: result.image }, [result.image]);
    else post({ type: "error", jobId, error: result.error }, []);
  } catch {
    post({ type: "error", jobId, error: { kind: "internal" } }, []);
  }
}

/**
 * Tells the page what this Worker fetched since the last report, ahead of the next answer.
 * shortcut: a cancelled or crashed Worker never reports, so its last requests are not listed.
 */
function reportRequests(): void {
  const requests = performance.getEntriesByType("resource").map((entry) => ({
    name: entry.name,
    initiatorType:
      "initiatorType" in entry && typeof entry.initiatorType === "string"
        ? entry.initiatorType
        : "other",
    time: performance.timeOrigin + entry.startTime,
  }));
  if (requests.length === 0) return;
  performance.clearResourceTimings();
  postMessage({ type: "requests", requests });
}

/** Worker entry point: serves one tool. Call it once at the top of a tool's worker file. */
export function serveTool(tool: WorkerTool): void {
  addEventListener("message", (event: MessageEvent<unknown>) => {
    void handleMessage(event.data, tool, (response, transfer) => {
      reportRequests();
      postMessage(response, transfer);
    });
  });
}
