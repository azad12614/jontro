import { describe, expect, test } from "bun:test";

import { pdfShellTool } from "../src/pdf-shell/pdf-shell";
import { reverseBytesTool } from "../src/reverse-bytes/reverse-bytes";
import { parseRunRequest, parseWorkerResponse, type WorkerResponse } from "../src/worker/protocol";
import {
  createToolRunner,
  fromWorker,
  type SpawnWorker,
  type WorkerEvents,
} from "../src/worker/runner";
import { handleMessage, type WorkerTool } from "../src/worker/serve-tool";

function bytes(...values: number[]): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(values);
}

/** Runs `handleMessage` and collects what it posts. */
async function serve(data: unknown, tool: WorkerTool = reverseBytesTool) {
  const posted: { response: WorkerResponse; transfer: ArrayBuffer[] }[] = [];
  await handleMessage(data, tool, (response, transfer) => {
    posted.push({ response, transfer });
  });
  return posted;
}

/** An in-process Worker: our own `WorkerHandle` wired to `handleMessage`, with structured clone. */
function inProcessWorker(tool: WorkerTool = reverseBytesTool) {
  const state = { spawned: 0, terminated: 0 };
  const spawn: SpawnWorker = (events) => {
    state.spawned++;
    let alive = true;
    return {
      post: (request, transfer) => {
        const message = structuredClone(request, { transfer });
        void handleMessage(message, tool, (response, outTransfer) => {
          if (alive) events.onMessage(structuredClone(response, { transfer: outTransfer }));
        });
      },
      terminate: () => {
        alive = false;
        state.terminated++;
      },
    };
  };
  return { spawn, state };
}

describe("protocol parsing", () => {
  test("accepts a run request and rejects malformed ones", () => {
    const inputs = [new ArrayBuffer(2)];
    expect(parseRunRequest({ type: "run", jobId: 1, tool: "t", options: {}, inputs })).toEqual({
      ok: true,
      value: { type: "run", jobId: 1, tool: "t", options: {}, inputs },
    });
    for (const bad of [
      null,
      "run",
      { type: "run", jobId: 1.5, tool: "t", inputs },
      { type: "run", jobId: 1, tool: 7, inputs },
      { type: "run", jobId: 1, tool: "t", inputs: [Uint8Array.of(1)] },
      { type: "cancel", jobId: 1 },
    ]) {
      expect(parseRunRequest(bad)).toEqual({ ok: false });
    }
  });

  test("rejects responses with an unknown type, error kind or bad fraction", () => {
    for (const bad of [
      { type: "progress", jobId: 1, fraction: 1.5 },
      { type: "progress", jobId: 1, fraction: Number.NaN },
      { type: "error", jobId: 1, error: { kind: "something-new" } },
      { type: "done", jobId: 1, outputs: ["x"] },
      { type: "hello", jobId: 1 },
    ]) {
      expect(parseWorkerResponse(bad)).toEqual({ ok: false });
    }
  });
});

describe("handleMessage (Worker side)", () => {
  test("runs the tool, reports progress and transfers the outputs", async () => {
    const input = bytes(1, 2, 3).buffer;
    const posted = await serve({
      type: "run",
      jobId: 4,
      tool: "reverse-bytes",
      options: {},
      inputs: [input],
    });
    expect(posted.map(({ response }) => response.type)).toEqual(["progress", "done"]);
    const done = posted[1];
    if (done?.response.type !== "done") throw new Error("expected done");
    expect([...new Uint8Array(done.response.outputs[0] ?? new ArrayBuffer(0))]).toEqual([3, 2, 1]);
    expect(done.transfer).toEqual([...done.response.outputs]);
  });

  test("answers a malformed message, a wrong tool and unknown options with typed errors", async () => {
    expect(await serve({ type: "run" })).toEqual([
      {
        response: { type: "error", jobId: null, error: { kind: "malformed-message" } },
        transfer: [],
      },
    ]);
    const wrongTool = await serve({
      type: "run",
      jobId: 1,
      tool: "merge-pdf",
      options: {},
      inputs: [],
    });
    expect(wrongTool[0]?.response).toEqual({
      type: "error",
      jobId: 1,
      error: { kind: "unknown-tool" },
    });
    const badOptions = await serve({
      type: "run",
      jobId: 2,
      tool: "reverse-bytes",
      options: { x: 1 },
      inputs: [],
    });
    expect(badOptions[0]?.response).toEqual({
      type: "error",
      jobId: 2,
      error: { kind: "invalid-options" },
    });
  });

  test("turns a throwing tool into an internal error", async () => {
    const throwing: WorkerTool = { name: "boom", run: () => Promise.reject(new Error("boom")) };
    const posted = await serve(
      { type: "run", jobId: 3, tool: "boom", options: {}, inputs: [] },
      throwing,
    );
    expect(posted[0]?.response).toEqual({ type: "error", jobId: 3, error: { kind: "internal" } });
  });
});

describe("createToolRunner (page side)", () => {
  test("starts the Worker lazily and returns the outputs", async () => {
    const { spawn, state } = inProcessWorker();
    const runner = createToolRunner(spawn);
    expect(state.spawned).toBe(0);
    const progress: number[] = [];
    const result = await runner.run("reverse-bytes", {}, [bytes(1, 2), bytes(3, 4, 5)], (f) =>
      progress.push(f),
    );
    expect(result.ok && result.outputs.map((output) => [...output])).toEqual([
      [2, 1],
      [5, 4, 3],
    ]);
    expect(progress).toEqual([0.5, 1]);
    expect(state.spawned).toBe(1);
  });

  test("transfers the input buffers away from the caller", async () => {
    const input = bytes(1, 2, 3);
    await createToolRunner(inProcessWorker().spawn).run("reverse-bytes", {}, [input]);
    expect(input.byteLength).toBe(0);
  });

  test("rejects a second run while one is active", async () => {
    const pending: WorkerTool = { name: "slow", run: () => new Promise(() => undefined) };
    const runner = createToolRunner(inProcessWorker(pending).spawn);
    void runner.run("slow", {}, []);
    expect(await runner.run("slow", {}, [])).toEqual({ ok: false, error: { kind: "busy" } });
  });

  test("cancel terminates the Worker and the next run starts a new one", async () => {
    let calls = 0;
    const hangsOnce: WorkerTool = {
      name: "reverse-bytes",
      run: (inputs, options, report) =>
        calls++ === 0
          ? new Promise(() => undefined)
          : reverseBytesTool.run(inputs, options, report),
    };
    const { spawn, state } = inProcessWorker(hangsOnce);
    const runner = createToolRunner(spawn);
    const first = runner.run("reverse-bytes", {}, [bytes(1)]);
    runner.cancel();
    expect(await first).toEqual({ ok: false, error: { kind: "cancelled" } });
    expect(state.terminated).toBe(1);
    const second = await runner.run("reverse-bytes", {}, [bytes(1, 2)]);
    expect(second.ok && second.outputs.map((output) => [...output])).toEqual([[2, 1]]);
    expect(state.spawned).toBe(2);
  });

  test("a crash or an unreadable message fails the job and drops the Worker", async () => {
    let events: WorkerEvents | undefined;
    let terminated = 0;
    const spawn: SpawnWorker = (workerEvents) => {
      events = workerEvents;
      return {
        post: () => undefined,
        terminate: () => {
          terminated++;
        },
      };
    };
    const runner = createToolRunner(spawn);
    const crashed = runner.run("t", {}, []);
    events?.onCrash();
    expect(await crashed).toEqual({ ok: false, error: { kind: "worker-crashed" } });
    const garbled = runner.run("t", {}, []);
    events?.onMessage({ type: "done", jobId: 2, outputs: "nope" });
    expect(await garbled).toEqual({ ok: false, error: { kind: "malformed-message" } });
    expect(terminated).toBe(2);
  });

  test("skips the PDF.js handshake, but not a message that only looks like it", async () => {
    let events: WorkerEvents | undefined;
    const spawn: SpawnWorker = (workerEvents) => {
      events = workerEvents;
      return { post: () => undefined, terminate: () => undefined };
    };
    const runner = createToolRunner(spawn);
    const job = runner.run("t", {}, []);
    events?.onMessage({ sourceName: "worker", targetName: "main", action: "ready", data: {} });
    events?.onMessage({ type: "done", jobId: 1, outputs: [] });
    expect(await job).toEqual({ ok: true, outputs: [] });
    const next = runner.run("t", {}, []);
    events?.onMessage({ sourceName: "worker", targetName: "main", action: "test" });
    expect(await next).toEqual({ ok: false, error: { kind: "malformed-message" } });
  });
});

describe("a real Worker", () => {
  test("reverse-bytes runs end to end in a module Worker", async () => {
    const url = new URL("../src/reverse-bytes/worker.ts", import.meta.url);
    const workers: Worker[] = [];
    const runner = createToolRunner(
      fromWorker(() => {
        const worker = new Worker(url, { type: "module" });
        workers.push(worker);
        return worker;
      }),
    );
    const result = await runner.run("reverse-bytes", {}, [bytes(9, 8, 7)]);
    expect(result.ok && result.outputs.map((output) => [...output])).toEqual([[7, 8, 9]]);
    for (const worker of workers) worker.terminate();
  });
});

describe("prepare and the reverse-bytes options", () => {
  test("prepare starts the Worker before any run, and a run reuses it", async () => {
    const { spawn, state } = inProcessWorker();
    const runner = createToolRunner(spawn);
    runner.prepare();
    expect(state.spawned).toBe(1);
    await runner.run("reverse-bytes", {}, [bytes(1)]);
    expect(state.spawned).toBe(1);
  });

  test("reverse-bytes accepts a bounded pauseMs and rejects anything else", async () => {
    const run = (options: unknown) => reverseBytesTool.run([bytes(1, 2)], options, () => undefined);
    expect((await run({ pauseMs: 1 })).ok).toBe(true);
    for (const bad of [
      { pauseMs: -1 },
      { pauseMs: 1.5 },
      { pauseMs: 60_000 },
      { pause: 1 },
      [],
      null,
    ]) {
      expect(await run(bad)).toEqual({ ok: false, error: { kind: "invalid-options" } });
    }
  });
});

describe("inspect (D-067)", () => {
  async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(
      await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
    );
  }

  test("parses inspect requests and inspected answers, and rejects bad file info", () => {
    const request = { type: "inspect", jobId: 1, tool: "t", inputs: [new ArrayBuffer(1)] };
    expect(parseRunRequest(request).ok).toBe(true);
    const answer = (info: unknown) => parseWorkerResponse({ type: "inspected", jobId: 1, info });
    expect(answer({ pageCount: 2, losses: ["bookmarks"] })).toEqual({
      ok: true,
      value: { type: "inspected", jobId: 1, info: { pageCount: 2, losses: ["bookmarks"] } },
    });
    for (const info of [
      { pageCount: 0, losses: [] },
      { pageCount: 1.5, losses: [] },
      { pageCount: 1, losses: ["pictures"] },
      { pageCount: 1, losses: "bookmarks" },
      { pageCount: 1 },
    ]) {
      expect(answer(info)).toEqual({ ok: false });
    }
  });

  test("the runner inspects a real PDF in the same one-job slot as run", async () => {
    const runner = createToolRunner(inProcessWorker(pdfShellTool).spawn);
    expect(await runner.inspect("pdf-shell", await fixture("bookmarks.pdf"))).toEqual({
      ok: true,
      info: { pageCount: 2, losses: ["bookmarks"] },
    });
    expect(await runner.inspect("pdf-shell", await fixture("restricted.pdf"))).toEqual({
      ok: false,
      error: { kind: "protected-pdf" },
    });
    const first = runner.inspect("pdf-shell", await fixture("form.pdf"));
    expect(await runner.run("pdf-shell", { pages: "1" }, [])).toEqual({
      ok: false,
      error: { kind: "busy" },
    });
    expect(await first).toEqual({ ok: true, info: { pageCount: 1, losses: ["form-fields"] } });
  });

  test("a tool without inspect, or a request without a file, gets a typed error", async () => {
    const request = { type: "inspect", jobId: 3, tool: "reverse-bytes", inputs: [] };
    expect(await serve(request)).toEqual([
      { response: { type: "error", jobId: 3, error: { kind: "malformed-message" } }, transfer: [] },
    ]);
    expect(await serve({ ...request, inputs: [new ArrayBuffer(1), new ArrayBuffer(1)] })).toEqual([
      { response: { type: "error", jobId: 3, error: { kind: "malformed-message" } }, transfer: [] },
    ]);
    expect(await serve({ ...request, inputs: [new ArrayBuffer(1)] })).toEqual([
      { response: { type: "error", jobId: 3, error: { kind: "internal" } }, transfer: [] },
    ]);
  });

  test("an answer of the wrong type fails the job and drops the Worker", async () => {
    let events: WorkerEvents | undefined;
    let terminated = 0;
    const spawn: SpawnWorker = (workerEvents) => {
      events = workerEvents;
      return {
        post: () => undefined,
        terminate: () => {
          terminated++;
        },
      };
    };
    const runner = createToolRunner(spawn);
    const job = runner.inspect("t", bytes(1));
    events?.onMessage({ type: "done", jobId: 1, outputs: [] });
    expect(await job).toEqual({ ok: false, error: { kind: "malformed-message" } });
    expect(terminated).toBe(1);
  });

  test("the pdf-shell test tool checks its pages option against the file", async () => {
    const runner = createToolRunner(inProcessWorker(pdfShellTool).spawn);
    expect(
      (await runner.run("pdf-shell", { pages: "1-2" }, [await fixture("bookmarks.pdf")])).ok,
    ).toBe(true);
    for (const options of [{ pages: "3" }, { pages: 1 }, {}, { pages: "1", extra: true }]) {
      expect(await runner.run("pdf-shell", options, [await fixture("bookmarks.pdf")])).toEqual({
        ok: false,
        error: { kind: "invalid-options" },
      });
    }
  });
});
