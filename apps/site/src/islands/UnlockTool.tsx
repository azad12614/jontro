import { outputName } from "@jontro/engine";
import UnlockWorker from "@jontro/engine/unlock/worker?worker";
import { useId, useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";

/**
 * Unlock PDF (PRD tool 9, D-077): one protected PDF and the password the person knows. A PDF with
 * no password is refused on add. A wrong password shows the Error panel; the file stays.
 */
export function UnlockTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const passwordId = useId();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new UnlockWorker());

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setReady(false);
    setPassword("");
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not mark the new file ready.
    if (next !== undefined) {
      void inspect("unlock-pdf", next.file).then((found) => {
        if (found !== undefined) setReady(true);
      });
    }
  };

  const canRun = file !== undefined && ready && password !== "";
  const unlock = (): void => {
    if (file !== undefined && canRun) void run("unlock-pdf", { password }, [file.file]);
  };

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={file === undefined ? [] : [file]}
          addLabel="Add a PDF"
          accept="application/pdf"
          multiple={false}
          onAdd={(added) => {
            choose(toTrayFiles(added.slice(0, 1))[0]);
          }}
          onRemove={() => {
            choose(undefined);
          }}
        />
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {ready && (
          <div>
            <label
              htmlFor={passwordId}
              className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase"
            >
              Password
            </label>
            <input
              id={passwordId}
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                dismiss();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") unlock();
              }}
              autoComplete="off"
              className="mt-2 h-11 w-full border-2 border-field bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
            <p className="mt-2 text-sm text-muted">
              The password to open the PDF, or its owner password.
            </p>
          </div>
        )}
        <RunPanel
          state={state}
          runLabel="Unlock PDF"
          canRun={canRun}
          onRun={unlock}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, "unlocked"), "application/pdf");
            }
          }}
          againLabel="Unlock another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
