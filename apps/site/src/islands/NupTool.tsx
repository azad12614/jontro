import { outputName } from "@jontro/engine/output/file-names";
import type { NupOptions, NupPaper, NupPerSheet } from "@jontro/engine/n-up/n-up";
import NupWorker from "@jontro/engine/n-up/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";

const PER_SHEETS: readonly { readonly value: NupPerSheet; readonly label: string }[] = [
  { value: 2, label: "2 per sheet" },
  { value: 4, label: "4 per sheet" },
  { value: 6, label: "6 per sheet" },
  { value: 9, label: "9 per sheet" },
  { value: 16, label: "16 per sheet" },
];

const PAPERS: readonly { readonly value: NupPaper; readonly label: string }[] = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

/** Short side, then long side, in points (the same sizes as the engine's crop tool, D-079). */
const PAGE_SIZES: {
  readonly a4: readonly [number, number];
  readonly letter: readonly [number, number];
} = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};
/** Grid per count; only 2-up is landscape. */
const GRIDS: Record<
  NupPerSheet,
  { readonly cols: number; readonly rows: number; readonly landscape: boolean }
> = {
  2: { cols: 2, rows: 1, landscape: true },
  4: { cols: 2, rows: 2, landscape: false },
  6: { cols: 2, rows: 3, landscape: false },
  9: { cols: 3, rows: 3, landscape: false },
  16: { cols: 4, rows: 4, landscape: false },
};
const MM = 72 / 25.4;

/** Mirrors the engine's invalid-options check so the run key stays disabled
 * when margins and gutters leave no room for cells. */
function wouldBeInvalid(
  perSheet: NupPerSheet,
  paper: NupPaper,
  marginMm: number,
  gutterMm: number,
): boolean {
  const grid = GRIDS[perSheet];
  const [short, long] = PAGE_SIZES[paper];
  const sheetWidth = grid.landscape ? long : short;
  const sheetHeight = grid.landscape ? short : long;
  const margin = marginMm * MM;
  const gutter = gutterMm * MM;
  const usableWidth = sheetWidth - 2 * margin - (grid.cols - 1) * gutter;
  const usableHeight = sheetHeight - 2 * margin - (grid.rows - 1) * gutter;
  return usableWidth <= 0 || usableHeight <= 0;
}

/** N-up PDF (PLAN.md v1.2 step 6): place N source pages on each output sheet,
 * shrinking each to fit its cell without distortion. Text stays selectable. */
export function NupTool() {
  const [pages, setPages] = useState("1-");
  const [perSheet, setPerSheet] = useState<NupPerSheet>(2);
  const [paper, setPaper] = useState<NupPaper>("a4");
  const [marginMm, setMarginMm] = useState(10);
  const [gutterMm, setGutterMm] = useState(5);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new NupWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "n-up-pdf",
    inspect,
    reset,
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const renderPage = useCallback<RenderPage>(
    (pdf, p, widthPx, rotation) => render("n-up-pdf", pdf, p, widthPx, rotation),
    [render],
  );
  const count = pageCount ?? 0;
  const ready = file !== undefined && pageCount !== undefined;

  const options: NupOptions = { pages, perSheet, paper, marginMm, gutterMm };

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  const runDisabled = wouldBeInvalid(perSheet, paper, marginMm, gutterMm);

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
            runLabel="N-up PDF"
            canRun={ready && !runDisabled}
            onRun={() => {
              if (file === undefined) return;
              void run("n-up-pdf", options, [file.file]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "n-up"));
            }}
            againLabel="N-up another PDF"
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
              label="Pages to n-up"
            />
            <div>
              <RadioGroup
                legend="Pages per sheet"
                options={PER_SHEETS.map((p) => ({ value: p.value, label: p.label }))}
                value={perSheet}
                onChange={change(setPerSheet)}
              />
              <RadioGroup
                legend="Paper size"
                options={PAPERS.map((p) => ({ value: p.value, label: p.label }))}
                value={paper}
                onChange={change(setPaper)}
              />
              <TextField
                label="Margin (mm)"
                value={String(marginMm)}
                inputMode="numeric"
                onChange={change((value) => {
                  setMarginMm(Number(value));
                })}
              />
              <TextField
                label="Gutter (mm)"
                value={String(gutterMm)}
                inputMode="numeric"
                onChange={change((value) => {
                  setGutterMm(Number(value));
                })}
              />
              <p className="-mt-2 text-[0.8125rem] text-muted">
                Only 2-up is landscape; every other count is portrait. Margins and gutters shrink
                the cells, not the sheets.
              </p>
            </div>
          </>
        )}
      </SidePanel>
    </div>
  );
}
