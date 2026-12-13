import { readBytes } from "../read-bytes";
import {
  type EngineError,
  type FileInfo,
  isPdfjsHandshake,
  ownBuffer,
  parseWorkerRequests,
  parseWorkerResponse,
  type RunRequest,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol";

/** Errors the runner adds on the page side, on top of the errors the Worker reports. */
export type RunError =
  | EngineError
  | { readonly kind: "cancelled" }
  | { readonly kind: "worker-crashed" }
  | { readonly kind: "busy" }
  | { readonly kind: "unreadable-file" };

export type RunResult =
  | { readonly ok: true; readonly outputs: readonly Uint8Array<ArrayBuffer>[] }
  | { readonly ok: false; readonly error: RunError };

type InspectResult =
  { readonly ok: true; readonly info: FileInfo } | { readonly ok: false; readonly error: RunError };

type RenderResult =
  | { readonly ok: true; readonly image: ImageBitmap }
  | { readonly ok: false; readonly error: RunError };

/** The parts of a Worker the runner uses. Tests give a fake; pages wrap a real one with `fromWorker`. */
interface WorkerHandle {
  post(request: RunRequest, transfer: Transferable[]): void;
  terminate(): void;
}

export interface WorkerEvents {
  onMessage(data: unknown): void;
  onCrash(): void;
}

export type SpawnWorker = (events: WorkerEvents) => WorkerHandle;

/**
 * Wraps a real Worker. The page passes the constructor from a `?worker` import, for example
 * `() => new ReverseBytesWorker()`, so the bundler builds the worker file.
 */
export function fromWorker(create: () => Worker): SpawnWorker {
  return (events) => {
    const worker = create();
    worker.addEventListener("message", (event: MessageEvent<unknown>) => {
      events.onMessage(event.data);
    });
    worker.addEventListener("messageerror", () => {
      events.onCrash();
    });
    worker.addEventListener("error", () => {
      events.onCrash();
    });
    return {
      post: (request, transfer) => {
        worker.postMessage(request, transfer);
      },
      terminate: () => {
        worker.terminate();
      },
    };
  };
}

export interface ToolRunner {
  /**
   * Runs one job. The input buffers are transferred, so the caller must not use them afterwards.
   * Never rejects: every failure resolves as a typed error.
   */
  run(
    tool: string,
    options: unknown,
    inputs: readonly Uint8Array<ArrayBuffer>[],
    onProgress?: (fraction: number) => void,
  ): Promise<RunResult>;
  /**
   * Reads one file before the run (D-067), in the same Worker and the same one-job slot as `run`,
   * so `cancel` stops it too. The input buffer is transferred.
   */
  inspect(tool: string, input: Uint8Array<ArrayBuffer>): Promise<InspectResult>;
  /**
   * Draws one page of `file` (numbered from 1) as a thumbnail `width` pixels wide, in the same
   * one-job slot. The file's bytes go to the Worker only when it does not hold this file open yet.
   */
  render(
    tool: string,
    file: Blob,
    page: number,
    width: number,
    rotation: number,
  ): Promise<RenderResult>;
  /**
   * `render` with the tool's own options: a PDF page's `{ page, width, rotation }`, or the Filters
   * settings (D-093). The file's bytes go once; later previews send only the options.
   */
  preview(tool: string, file: Blob, options: unknown): Promise<RenderResult>;
  /** Stops the running job by terminating the Worker. The next run starts a new one. */
  cancel(): void;
  /**
   * Starts the Worker now, so its code loads before any file arrives (D-052). Call it when the page
   * is idle. A run starts the Worker anyway if this was not called.
   */
  prepare(): void;
}

type JobAnswer = Extract<
  WorkerResponse,
  { type: "done" } | { type: "inspected" } | { type: "rendered" }
>;

interface ActiveJob {
  readonly jobId: number;
  readonly onProgress: (fraction: number) => void;
  /** Settles the job's promise. A `done` for an inspect job (or the reverse) is a malformed message. */
  readonly settle: (answer: JobAnswer | RunError) => void;
}

/**
 * Creates a runner for one tool page. The Worker starts lazily on the first run. `onRequests` gets
 * the requests the Worker itself made, before the answer that follows them.
 */
export function createToolRunner(
  spawn: SpawnWorker,
  onRequests: (requests: readonly WorkerRequest[]) => void = () => undefined,
): ToolRunner {
  let worker: WorkerHandle | undefined;
  let active: ActiveJob | undefined;
  let nextJobId = 1;
  /** The file the current Worker holds open for `render`. A new Worker holds none. */
  let openFile: Blob | undefined;

  function finish(answer: JobAnswer | RunError): void {
    const job = active;
    active = undefined;
    job?.settle(answer);
  }

  function stopWorker(): void {
    worker?.terminate();
    worker = undefined;
    openFile = undefined;
  }

  function onMessage(data: unknown): void {
    if (isPdfjsHandshake(data)) return;
    const report = parseWorkerRequests(data);
    if (report.ok) {
      onRequests(report.value);
      return;
    }
    const response = parseWorkerResponse(data);
    if (!response.ok) {
      // A message we cannot read means the Worker is not in a known state. Fail safe.
      stopWorker();
      finish({ kind: "malformed-message" });
      return;
    }
    const message = response.value;
    if (active === undefined) return;
    if (message.jobId !== null && message.jobId !== active.jobId) return;
    if (message.type === "progress") active.onProgress(message.fraction);
    else if (message.type === "error") finish(message.error);
    else finish(message);
  }

  function onCrash(): void {
    stopWorker();
    finish({ kind: "worker-crashed" });
  }

  function start(
    type: RunRequest["type"],
    tool: string,
    options: unknown,
    inputs: readonly Uint8Array<ArrayBuffer>[],
    onProgress: (fraction: number) => void,
  ): Promise<JobAnswer | RunError> {
    if (active !== undefined) return Promise.resolve({ kind: "busy" });
    worker ??= spawn({ onMessage, onCrash });
    const jobId = nextJobId++;
    const buffers = inputs.map(ownBuffer);
    const request: RunRequest = { type, jobId, tool, options, inputs: buffers };
    const handle = worker;
    return new Promise((settle) => {
      active = { jobId, onProgress, settle };
      try {
        handle.post(request, [...new Set(buffers)]);
      } catch {
        // For example a buffer that an earlier run already transferred (detached).
        finish({ kind: "internal" });
      }
    });
  }

  /** Read through a call: a plain check after an `await` would be narrowed away by the linter. */
  const busy = (): boolean => active !== undefined;

  /** The answer must match the request type; anything else leaves the Worker in an unknown state. */
  function wrongAnswer(): { readonly ok: false; readonly error: RunError } {
    stopWorker();
    return { ok: false, error: { kind: "malformed-message" } };
  }

  return {
    async run(tool, options, inputs, onProgress = () => undefined) {
      const answer = await start("run", tool, options, inputs, onProgress);
      if ("kind" in answer) return { ok: false, error: answer };
      if (answer.type !== "done") return wrongAnswer();
      return { ok: true, outputs: answer.outputs.map((buffer) => new Uint8Array(buffer)) };
    },
    async inspect(tool, input) {
      const answer = await start("inspect", tool, undefined, [input], () => undefined);
      if ("kind" in answer) return { ok: false, error: answer };
      if (answer.type !== "inspected") return wrongAnswer();
      return { ok: true, info: answer.info };
    },
    render(tool, file, page, width, rotation) {
      return this.preview(tool, file, { page, width, rotation });
    },
    async preview(tool, file, options) {
      if (active !== undefined) return { ok: false, error: { kind: "busy" } };
      const send = file !== openFile;
      const bytes = send ? await readBytes(file) : undefined;
      if (send && bytes === undefined) return { ok: false, error: { kind: "unreadable-file" } };
      const inputs = bytes === undefined ? [] : [bytes];
      // A run can take the Worker during the read. Nothing is sent then, so the open file stays known.
      if (busy()) return { ok: false, error: { kind: "busy" } };
      // Until the Worker confirms it opened the new file, it holds no file we know of.
      if (send) openFile = undefined;
      const answer = await start("render", tool, options, inputs, () => undefined);
      if ("kind" in answer) return { ok: false, error: answer };
      if (answer.type !== "rendered") return wrongAnswer();
      if (send) openFile = file;
      return { ok: true, image: answer.image };
    },
    prepare() {
      worker ??= spawn({ onMessage, onCrash });
    },
    cancel() {
      if (active === undefined) return;
      stopWorker();
      finish({ kind: "cancelled" });
    },
  };
}
