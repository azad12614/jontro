import { outputName, zipFiles } from "@jontro/engine";
import ReverseBytesWorker from "@jontro/engine/reverse-bytes/worker?worker";
import { useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";

/** Test only: `?pause=<ms>` slows the run, so Playwright can see Working and press Cancel. */
function testPauseMs(): number {
  const pause = Number(new URLSearchParams(location.search).get("pause") ?? "0");
  return Number.isInteger(pause) && pause > 0 ? pause : 0;
}

/** The M1 dummy tool (PLAN.md, M1 "done when"). It exists only in the test build (D-048). */
export function ReverseBytesTool() {
  const [files, setFiles] = useState<readonly TrayFile[]>([]);
  const { state, run, cancel, reset } = useToolRunner(() => new ReverseBytesWorker());

  return (
    <div className="flex flex-col gap-6">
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
      />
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
        onCancel={cancel}
        downloadLabel="Download"
        onDownload={() => {
          if (state.phase !== "done") return;
          const outputs = state.outputs.map((bytes, index) => ({
            name: outputName(files[index]?.file.name ?? "file", "reversed"),
            bytes,
          }));
          const [only] = outputs;
          if (outputs.length === 1 && only !== undefined) {
            downloadBytes(only.bytes, only.name, "application/octet-stream");
          } else {
            downloadBytes(zipFiles(outputs), "reversed-files.zip", "application/zip");
          }
        }}
        againLabel="Reverse other files"
        onAgain={() => {
          setFiles([]);
          reset();
        }}
      />
    </div>
  );
}
