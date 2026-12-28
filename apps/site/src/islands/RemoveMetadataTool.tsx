import { outputName } from "@jontro/engine/output/file-names";
import RemoveMetadataWorker from "@jontro/engine/remove-metadata/worker?worker";
import { useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { ReportTable } from "@/islands/shell/ReportTable";
import { InputTray } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { parseReport } from "@/lib/inspector";
import { copyLossMessage } from "@/lib/pdf-text";

/**
 * Remove PDF metadata (PRD tool 12, D-083): shows the hidden data as soon as a PDF is added, removes
 * it, then shows what is left. Attached files go too, unless the person keeps them.
 */
export function RemoveMetadataTool() {
  const [keepAttachments, setKeepAttachments] = useState(false);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new RemoveMetadataWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "remove-pdf-metadata",
    inspect,
    reset,
    onChoose: () => {
      setKeepAttachments(false);
    },
  });

  const [cleaned, leftReport] = state.phase === "done" ? state.outputs : [];
  const left = leftReport === undefined ? undefined : parseReport(leftReport)?.[0];
  const before = info?.hiddenData;
  const hasAttachments = before?.some(
    ([label, value]) => label === "Embedded files" && value !== "0",
  );

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={info === undefined ? undefined : copyLossMessage(info.losses)} />
        {left !== undefined ? (
          <ReportTable title={left.title} rows={left.rows} />
        ) : (
          before !== undefined && <ReportTable title="Hidden data" rows={before} />
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            // The second output is the report of what is left, not a file to count or download.
            state={
              state.phase === "done" ? { ...state, outputs: state.outputs.slice(0, 1) } : state
            }
            runLabel="Remove metadata"
            canRun={file !== undefined && info !== undefined}
            onRun={() => {
              if (file !== undefined)
                void run("remove-pdf-metadata", { keepAttachments }, [file.file]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (cleaned !== undefined && file !== undefined) {
                downloadBytes(cleaned, outputName(file.file.name, "clean"), "application/pdf");
              }
            }}
            againLabel="Clean another PDF"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {hasAttachments === true && (
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={keepAttachments}
              onChange={(event) => {
                setKeepAttachments(event.target.checked);
                dismiss();
              }}
              className="size-5 accent-pdf"
            />
            Keep attached files
          </label>
        )}
      </SidePanel>
    </div>
  );
}
