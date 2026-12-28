import { outputName } from "@jontro/engine/output/file-names";
import ReverseBytesWorker from "@jontro/engine/reverse-bytes/worker?worker";
import { useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import type { InputLimits } from "@/lib/limits";

/** Test only: `?pause=<ms>` slows the run, so Playwright can see Working and press Cancel. */
function testPauseMs(): number {
  const pause = Number(new URLSearchParams(location.search).get("pause") ?? "0");
  return Number.isInteger(pause) && pause > 0 ? pause : 0;
}

/** Small limits, so Playwright can test the warning and each refusal with small files. */
const TEST_LIMITS: InputLimits = {
  warnBytes: 1_000_000,
  maxBytes: 2_000_000,
  maxFiles: 3,
  maxBatchBytes: 3_000_000,
};

/** The M1 dummy tool (PLAN-v0.md, M1 "done when"). It exists only in the test build (D-048). */
export function ReverseBytesTool() {
  const [files, setFiles] = useState<readonly TrayFile[]>([]);
  const { state, run, reset } = useToolRunner(() => new ReverseBytesWorker());

  return (
    // DESIGN.md: the tool frame splits into a work area and a control column, which wrap below 900px.
    <div className="flex flex-wrap items-start gap-6">
      <div className="min-w-0 flex-[999_1_560px]">
        <InputTray
          files={files}
          addLabel="Add files"
          onAdd={(added) => {
            setFiles((current) => [...current, ...toTrayFiles(added)]);
            reset();
          }}
          onRemove={(id) => {
            setFiles((current) => current.filter((file) => file.id !== id));
            reset();
          }}
          limits={TEST_LIMITS}
        />
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Reverse bytes"
            canRun={files.length > 0}
            onRun={() => {
              const pauseMs = testPauseMs();
              void run(
                "reverse-bytes",
                pauseMs > 0 ? { pauseMs } : {},
                files.map(({ file }) => file),
              );
            }}
            onCancel={reset}
            downloadLabel="Download"
            onDownload={() => {
              if (state.phase !== "done") return;
              const outputs = state.outputs.map((bytes, index) => ({
                name: outputName(files[index]?.file.name ?? "file", "reversed"),
                bytes,
              }));
              downloadFiles(outputs, "application/octet-stream", "reversed-files.zip");
            }}
            againLabel="Reverse other files"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      />
    </div>
  );
}
