import { outputName } from "@jontro/engine/output/file-names";
import type { BookletOptions } from "@jontro/engine/booklet/booklet";
import BookletWorker from "@jontro/engine/booklet/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { PageRangeField } from "@/islands/shell/PageRangeField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";

/** Booklet PDF (PLAN.md v1.2 step 7): reorder pages into printer spreads for
 * saddle-stitch folding. 2-up on landscape sheets, padded to a multiple of 4.
 * Nothing to place interactively: just pick pages and run. */
export function BookletTool() {
  const [pages, setPages] = useState("1-");
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new BookletWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "booklet-pdf",
    inspect,
    reset,
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const renderPage = useCallback<RenderPage>(
    (pdf, p, widthPx, rotation) => render("booklet-pdf", pdf, p, widthPx, rotation),
    [render],
  );
  const count = pageCount ?? 0;
  const ready = file !== undefined && pageCount !== undefined;

  const options: BookletOptions = { pages };

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={copyLossMessage(losses)} />
        {file !== undefined && pageCount !== undefined && pageSize !== undefined && (
          <>
            <OverlayPreview
              key={`preview-${String(file.id)}`}
              file={file.file}
              page={1}
              pageSize={pageSize}
              render={renderPage}
              marks={[]}
            />
            <PageList
              key={file.id}
              file={file.file}
              pages={filePages(count)}
              render={renderPage}
              chosen={new Set([1])}
            />
          </>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Booklet PDF"
            canRun={ready}
            onRun={() => {
              if (file === undefined) return;
              void run("booklet-pdf", options, [file.file]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "booklet"));
            }}
            againLabel="Booklet another PDF"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {pageCount !== undefined && (
          <>
            <PageRangeField
              value={pages}
              onChange={change(setPages)}
              pageCount={pageCount}
              label="Pages to booklet"
            />
            <p className="-mt-2 text-[0.8125rem] text-muted">
              2 pages per landscape sheet, padded to a multiple of 4 so the booklet folds cleanly.
            </p>
          </>
        )}
      </SidePanel>
    </div>
  );
}
