import InspectorWorker from "@jontro/engine/inspector/worker?worker";
import { useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { secondaryButton } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { parseReport, reportText } from "@/lib/inspector";
import { runErrorMessage } from "@/lib/run-errors";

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
            <table key={title} className="w-full border-2 border-line bg-sunk text-[0.9375rem]">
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
          ))}
        </section>
      )}
    </div>
  );
}
