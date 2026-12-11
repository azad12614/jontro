import type { WorkerTool } from "../worker/serve-tool";

/**
 * The M1 dummy tool: it reverses the bytes of each file. It proves the tool shell end to end
 * (PLAN.md, M1 "done when") and has no options.
 */
export const reverseBytesTool: WorkerTool = {
  name: "reverse-bytes",
  run(inputs, options, reportProgress) {
    const hasNoOptions =
      typeof options === "object" &&
      options !== null &&
      !Array.isArray(options) &&
      Object.keys(options).length === 0;
    if (!hasNoOptions) return Promise.resolve({ ok: false, error: { kind: "invalid-options" } });

    const outputs = inputs.map((input, index) => {
      const output = input.slice().reverse();
      reportProgress((index + 1) / inputs.length);
      return output;
    });
    return Promise.resolve({ ok: true, outputs });
  },
};
