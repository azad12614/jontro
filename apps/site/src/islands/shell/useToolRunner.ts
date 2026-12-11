import { createToolRunner, fromWorker, type RunError } from "@jontro/engine";
import { useCallback, useEffect, useRef, useState } from "react";

import { loadZip } from "@/lib/zip";

export type RunState =
  | { readonly phase: "ready" }
  | { readonly phase: "working"; readonly fraction: number }
  | { readonly phase: "done"; readonly outputs: readonly Uint8Array<ArrayBuffer>[] }
  | { readonly phase: "error"; readonly error: RunError };

/**
 * Drives one tool's Worker from a React island. The Worker and the ZIP code load when the page is
 * idle, before any file is added, so no request happens after a file arrives (D-052).
 */
export function useToolRunner(createWorker: () => Worker) {
  const runnerRef = useRef<ReturnType<typeof createToolRunner> | undefined>(undefined);
  runnerRef.current ??= createToolRunner(fromWorker(createWorker));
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

  const run = useCallback(
    async (tool: string, options: unknown, files: readonly File[]): Promise<void> => {
      setState({ phase: "working", fraction: 0 });
      const inputs = await Promise.all(
        files.map(async (file) => new Uint8Array(await file.arrayBuffer())),
      );
      const result = await runner.run(tool, options, inputs, (fraction) => {
        setState({ phase: "working", fraction });
      });
      if (result.ok) setState({ phase: "done", outputs: result.outputs });
      else if (result.error.kind === "cancelled") setState({ phase: "ready" });
      else setState({ phase: "error", error: result.error });
    },
    [runner],
  );

  const cancel = useCallback(() => {
    runner.cancel();
  }, [runner]);

  /** Back to ready. A running job is stopped, so its result never shows for other files. */
  const reset = useCallback(() => {
    runner.cancel();
    setState({ phase: "ready" });
  }, [runner]);

  return { state, run, cancel, reset };
}
