import { createToolRunner, fromWorker, type RunError } from "@jontro/engine/worker/runner";
import { readBytes } from "@jontro/engine/read-bytes";
import type { FileInfo } from "@jontro/engine/worker/protocol";
import { useCallback, useEffect, useRef, useState } from "react";

import { WORKER_REQUESTS_EVENT } from "@/lib/network-log";
import { loadZip } from "@/lib/zip";

export type RunState =
  | { readonly phase: "ready" }
  | { readonly phase: "working"; readonly fraction: number }
  /** `requests` counts what the page and its Worker fetched during the run, for the Done panel's proof line. */
  | {
      readonly phase: "done";
      readonly outputs: readonly Uint8Array<ArrayBuffer>[];
      readonly requests: number;
    }
  /** `fileName` names the file that was refused or could not be read, when there is one. */
  | { readonly phase: "error"; readonly error: RunError; readonly fileName?: string };

/** The requests the page and its Worker made since `time`, as the network log sees them. */
function requestsSince(time: number, fromWorker: readonly number[]): number {
  const own = performance.getEntriesByType("resource").map((entry) => entry.startTime);
  return [...own, ...fromWorker].filter((start) => start >= time).length;
}

/**
 * Drives one tool's Worker from a React island. The Worker and the ZIP code load when the page is
 * idle, before any file is added, so no request happens after a file arrives (D-052).
 */
export function useToolRunner(createWorker: () => Worker) {
  const runnerRef = useRef<ReturnType<typeof createToolRunner> | undefined>(undefined);
  /** When the Worker's own requests started, on the page's clock. */
  const workerTimes = useRef<number[]>([]);
  runnerRef.current ??= createToolRunner(fromWorker(createWorker), (requests) => {
    workerTimes.current.push(...requests.map(({ time }) => time - performance.timeOrigin));
    dispatchEvent(new CustomEvent(WORKER_REQUESTS_EVENT, { detail: requests }));
  });
  const runner = runnerRef.current;
  const [state, setState] = useState<RunState>({ phase: "ready" });

  useEffect(() => {
    const prepare = (): void => {
      runner.prepare();
      void loadZip();
    };
    // Safari before 18.4 has no requestIdleCallback. A short timeout is the fallback.
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(prepare, { timeout: 2000 });
      return () => {
        cancelIdleCallback(handle);
        runner.cancel();
      };
    }
    const handle = setTimeout(prepare, 200);
    return () => {
      clearTimeout(handle);
      runner.cancel();
    };
  }, [runner]);

  /** Bumped by every run and reset. A run that sees it change was stopped, and stays quiet. */
  const generation = useRef(0);
  /** Every page still being drawn. A run waits for them, as all share the Worker's one-job slot. */
  const drawing = useRef<Promise<unknown>>(Promise.resolve());
  /** Runs that wait for the slot or hold it. No new drawing starts while there is one. */
  const running = useRef(0);

  const start = useCallback(
    async (tool: string, options: unknown, files: readonly File[]): Promise<void> => {
      const mine = ++generation.current;
      const isCurrent = (): boolean => generation.current === mine;
      const startedAt = performance.now();
      setState({ phase: "working", fraction: 0 });
      const read = await Promise.all(files.map(readBytes));
      await drawing.current;
      // A reset during the read happened before the job existed, so there was nothing to cancel.
      if (!isCurrent()) return;
      const unreadable = files.find((_, index) => read[index] === undefined);
      if (unreadable !== undefined) {
        setState({ phase: "error", error: { kind: "unreadable-file" }, fileName: unreadable.name });
        return;
      }
      const inputs = read.filter((bytes) => bytes !== undefined);
      const result = await runner.run(tool, options, inputs, (fraction) => {
        if (isCurrent()) setState({ phase: "working", fraction });
      });
      if (!isCurrent()) return;
      setState(
        result.ok
          ? {
              phase: "done",
              outputs: result.outputs,
              requests: requestsSince(startedAt, workerTimes.current),
            }
          : { phase: "error", error: result.error },
      );
    },
    [runner],
  );

  const run = useCallback(
    async (tool: string, options: unknown, files: readonly File[]): Promise<void> => {
      running.current++;
      try {
        await start(tool, options, files);
      } finally {
        running.current--;
      }
    },
    [start],
  );

  /**
   * Reads one file before the run (D-067): its page count and what a copy loses. A file the tool
   * cannot use (protected, broken) shows in the Error panel at once and resolves undefined, as does
   * an inspect that a reset stopped.
   */
  const inspect = useCallback(
    async (tool: string, file: File): Promise<FileInfo | undefined> => {
      const mine = generation.current;
      const isCurrent = (): boolean => generation.current === mine;
      const input = await readBytes(file);
      if (!isCurrent()) return undefined;
      if (input === undefined) {
        setState({ phase: "error", error: { kind: "unreadable-file" }, fileName: file.name });
        return undefined;
      }
      const result = await runner.inspect(tool, input);
      if (!isCurrent()) return undefined;
      if (result.ok) return result.info;
      setState({ phase: "error", error: result.error, fileName: file.name });
      return undefined;
    },
    [runner],
  );

  /**
   * Draws a preview with the tool's own options: a PDF page for the page list, or the Filters copy
   * (D-093). Resolves the image, "retry" when the Worker was busy with a run or was stopped, or
   * undefined when it cannot be drawn.
   */
  const preview = useCallback(
    async (
      tool: string,
      file: File,
      options: unknown,
    ): Promise<ImageBitmap | "retry" | undefined> => {
      if (running.current > 0) return "retry";
      const job = runner.preview(tool, file, options);
      // Two previews can ask at once, and the refused one must not hide the one still drawing.
      drawing.current = Promise.all([drawing.current, job]).then(() => undefined);
      const result = await job;
      if (result.ok) return result.image;
      return result.error.kind === "busy" || result.error.kind === "cancelled"
        ? "retry"
        : undefined;
    },
    [runner],
  );

  /** A PDF page as a thumbnail, through `preview`. */
  const render = useCallback(
    (tool: string, file: File, page: number, width: number, rotation: number) =>
      preview(tool, file, { page, width, rotation }),
    [preview],
  );

  /** Cancel, a new file or "again": back to ready. A running job stops, and its result never shows. */
  const reset = useCallback(() => {
    generation.current++;
    runner.cancel();
    setState({ phase: "ready" });
  }, [runner]);

  /**
   * The input changed while nothing runs: clear an old result or error. Unlike `reset`, it leaves
   * inspects that are still checking added files alone.
   */
  const dismiss = useCallback(() => {
    setState((before) => (before.phase === "working" ? before : { phase: "ready" }));
  }, []);

  return { state, run, inspect, render, preview, reset, dismiss };
}
