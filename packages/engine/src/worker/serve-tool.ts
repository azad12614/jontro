import { type EngineError, ownBuffer, parseRunRequest, type WorkerResponse } from "./protocol";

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
}

export type PostResponse = (response: WorkerResponse, transfer: ArrayBuffer[]) => void;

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

/** Worker entry point: serves one tool. Call it once at the top of a tool's worker file. */
export function serveTool(tool: WorkerTool): void {
  addEventListener("message", (event: MessageEvent<unknown>) => {
    void handleMessage(event.data, tool, (response, transfer) => {
      postMessage(response, transfer);
    });
  });
}
