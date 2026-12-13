import type { WorkerTool } from "../worker/serve-tool";

/** The longest test pause, so a wrong option cannot hang a test run. */
const MAX_PAUSE_MS = 10_000;

/**
 * The options: none, or `pauseMs`, a wait before the result. The pause exists only so that
 * Playwright can see the Working state and press Cancel. Anything else is rejected.
 */
function parsePauseMs(options: unknown): number | undefined {
  if (typeof options !== "object" || options === null || Array.isArray(options)) return undefined;
  const keys = Object.keys(options);
  if (keys.length === 0) return 0;
  if (keys.length !== 1 || !("pauseMs" in options)) return undefined;
  const { pauseMs } = options;
  return typeof pauseMs === "number" &&
    Number.isInteger(pauseMs) &&
    pauseMs >= 0 &&
    pauseMs <= MAX_PAUSE_MS
    ? pauseMs
    : undefined;
}

/**
 * The M1 dummy tool: it reverses the bytes of each file. It proves the tool shell end to end
 * (PLAN-v0.md, M1 "done when") and exists only in the test build (D-048).
 */
export const reverseBytesTool: WorkerTool = {
  name: "reverse-bytes",
  async run(inputs, options, reportProgress) {
    const pauseMs = parsePauseMs(options);
    if (pauseMs === undefined) return { ok: false, error: { kind: "invalid-options" } };

    const outputs = inputs.map((input, index) => {
      const output = input.slice().reverse();
      reportProgress((index + 1) / inputs.length);
      return output;
    });
    if (pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    return { ok: true, outputs };
  },
};
