import type { FileInfo } from "@jontro/engine";
import PdfShellWorker from "@jontro/engine/pdf-shell/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";

/** The M2 step 4 and 5 test tool: the shared PDF parts on one page. Test build only (D-048). */
export function PdfShellTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);
  const [pages, setPages] = useState("1");
  const { state, run, inspect, render, reset } = useToolRunner(() => new PdfShellWorker());
  // Stable, so the page list does not restart its drawing on every re-render.
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("pdf-shell", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("pdf-shell", next.file).then((found) => {
        if (found !== undefined) setInfo(found);
      });
    }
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
        {info !== undefined && <CopyLossNote message={copyLossMessage(info.losses)} />}
        {info !== undefined && (
          <PageRangeField value={pages} onChange={setPages} pageCount={info.pageCount} />
        )}
        {file !== undefined && info !== undefined && (
          <PageList
            key={file.id}
            file={file.file}
            pages={filePages(info.pageCount)}
            render={renderPage}
          />
        )}
      </div>
      <div className="flex-[1_1_300px]">
        <RunPanel
          state={state}
          runLabel="Check pages"
          canRun={
            file !== undefined && info !== undefined && isValidPageRange(pages, info.pageCount)
          }
          onRun={() => {
            if (file !== undefined) void run("pdf-shell", { pages }, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined) downloadBytes(output, "checked.pdf", "application/pdf");
          }}
          againLabel="Check another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
