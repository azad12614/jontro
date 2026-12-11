import { outputName } from "@jontro/engine";
import ProtectWorker from "@jontro/engine/protect/worker?worker";
import { useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { PasswordField } from "@/islands/shell/PasswordField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useSinglePdf } from "@/islands/shell/useSinglePdf";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";

const PERMISSIONS = [
  { key: "printing", label: "Allow printing" },
  { key: "copying", label: "Allow copying text" },
  { key: "changing", label: "Allow changes" },
] as const;

type Allowed = Record<(typeof PERMISSIONS)[number]["key"], boolean>;

/**
 * Protect PDF (PRD tool 8, D-078): an open password typed twice, and optional limits with their
 * own owner password, which must differ from the open one.
 */
export function ProtectTool() {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [limit, setLimit] = useState(false);
  const [owner, setOwner] = useState("");
  const [allowed, setAllowed] = useState<Allowed>({
    printing: true,
    copying: false,
    changing: false,
  });
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new ProtectWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "protect-pdf",
    inspect,
    reset,
  });
  const losses = info?.losses;

  /** Any change to the settings makes an old result stale. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  const mismatch = again !== "" && again !== password ? "The passwords do not match." : undefined;
  const sameOwner =
    limit && owner !== "" && owner === password
      ? "Use a different password here, or anyone who opens the file can lift the limits."
      : undefined;
  const canRun =
    file !== undefined &&
    losses !== undefined &&
    password !== "" &&
    again === password &&
    (!limit || (owner !== "" && owner !== password));

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={losses === undefined ? undefined : copyLossMessage(losses)} />
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {losses !== undefined && (
          <>
            <PasswordField
              label="Password"
              value={password}
              onChange={change(setPassword)}
              help="Needed to open the PDF."
            />
            <PasswordField
              label="Type it again"
              value={again}
              onChange={change(setAgain)}
              error={mismatch}
            />
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={limit}
                onChange={(event) => {
                  change(setLimit)(event.target.checked);
                }}
                className="size-5 accent-pdf"
              />
              Also limit printing, copying and changes
            </label>
            {limit && (
              <fieldset className="flex flex-col gap-2 border-l-2 border-field pl-4">
                <legend className="sr-only">Limits</legend>
                <PasswordField
                  label="Owner password"
                  value={owner}
                  onChange={change(setOwner)}
                  help="Lifts the limits. Keep it different from the open password."
                  error={sameOwner}
                />
                {PERMISSIONS.map(({ key, label }) => (
                  <label key={key} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={allowed[key]}
                      onChange={(event) => {
                        change(setAllowed)({ ...allowed, [key]: event.target.checked });
                      }}
                      className="size-5 accent-pdf"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Protect PDF"
          canRun={canRun}
          onRun={() => {
            if (file === undefined) return;
            const limits = limit ? { ownerPassword: owner, ...allowed } : null;
            void run("protect-pdf", { password, limits }, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, "protected"), "application/pdf");
            }
          }}
          againLabel="Protect another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
