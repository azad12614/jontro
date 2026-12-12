import InspectorWorker from "@jontro/engine/inspector/worker?worker";
import { useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { secondaryButton } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { parseReport, reportText } from "@/lib/inspector";
import { runErrorMessage } from "@/lib/run-errors";
import { ReportTable } from "@/islands/shell/ReportTable";

/**
 * PDF inspector (PRD tool 14, D-082): read only. The report shows as soon as a PDF is added, with
 * no Run button. A protected PDF shows its file and security facts only.
 */
export function InspectorTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [copied, setCopied] = useState<string | undefined>(undefined);
  const { state, run, reset } = useToolRunner(() => new InspectorWorker());

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setCopied(undefined);
    reset();
    if (next !== undefined) void run("pdf-inspector", undefined, [next.file]);
  };

  const [output] = state.phase === "done" ? state.outputs : [];
  const sections = output === undefined ? undefined : parseReport(output);

  return (
    <div className="flex max-w-[760px] flex-col gap-4">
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
      {state.phase === "working" && <p className="text-muted">Reading the PDF</p>}
      {(state.phase === "error" || (output !== undefined && sections === undefined)) && (
        <p role="alert" className="border-3 border-error bg-error-bg p-5 text-ink">
          {state.phase === "error"
            ? runErrorMessage(state.error)
            : "Something went wrong inside the tool. Reload the page and try again."}
        </p>
      )}
      {sections !== undefined && file !== undefined && (
        <section aria-label="Report" className="flex flex-col gap-5">
          <div className="flex items-center justify-end gap-3">
            <span aria-live="polite" className="text-sm text-muted">
              {copied}
            </span>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                navigator.clipboard.writeText(reportText(file.file.name, sections)).then(
                  () => {
                    setCopied("Copied");
                  },
                  () => {
                    setCopied("Copy did not work. Select the report and copy it.");
                  },
                );
              }}
            >
              Copy report
            </button>
          </div>
          {sections.map(({ title, rows }) => (
            <ReportTable key={title} title={title} rows={rows} />
          ))}
        </section>
      )}
    </div>
  );
}
