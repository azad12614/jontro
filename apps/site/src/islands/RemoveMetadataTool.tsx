import { type FileInfo, outputName } from "@jontro/engine";
import RemoveMetadataWorker from "@jontro/engine/remove-metadata/worker?worker";
import { useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { parseReport } from "@/lib/inspector";
import { copyLossMessage } from "@/lib/pdf-text";

type Rows = NonNullable<FileInfo["hiddenData"]>;

/**
 * Remove PDF metadata (PRD tool 12, D-083): shows the hidden data as soon as a PDF is added, removes
 * it, then shows what is left. Attached files go too, unless the person keeps them.
 */
export function RemoveMetadataTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);
  const [keepAttachments, setKeepAttachments] = useState(false);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new RemoveMetadataWorker());

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    setKeepAttachments(false);
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not mark the new file ready.
    if (next !== undefined) {
      void inspect("remove-pdf-metadata", next.file).then((found) => {
        if (found !== undefined) setInfo(found);
      });
    }
  };

  const [cleaned, leftReport] = state.phase === "done" ? state.outputs : [];
  const left = leftReport === undefined ? undefined : parseReport(leftReport)?.[0];
  const before = info?.hiddenData;
  const hasAttachments = before?.some(
    ([label, value]) => label === "Embedded files" && value !== "0",
  );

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
        <CopyLossNote message={info === undefined ? undefined : copyLossMessage(info.losses)} />
        {left !== undefined ? (
          <HiddenDataTable title={left.title} rows={left.rows} />
        ) : (
          before !== undefined && <HiddenDataTable title="Hidden data" rows={before} />
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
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
        <RunPanel
          // The second output is the report of what is left, not a file to count or download.
          state={state.phase === "done" ? { ...state, outputs: state.outputs.slice(0, 1) } : state}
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
      </div>
    </div>
  );
}

/** The report table as the inspector draws it (DESIGN.md, Report). A second use: not shared yet. */
function HiddenDataTable({ title, rows }: { title: string; rows: Rows }) {
  return (
    <table className="w-full border-2 border-line bg-sunk text-[0.9375rem]">
      <caption className="pb-2 text-left text-[0.8125rem] font-semibold tracking-widest text-ink uppercase">
        {title}
      </caption>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-t border-line-soft first:border-t-0">
            <th scope="row" className="w-2/5 px-4 py-2.5 text-left font-semibold text-ink">
              {label}
            </th>
            <td className="px-4 py-2.5 font-data break-all text-ink">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
