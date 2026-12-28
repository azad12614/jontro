import { outputName } from "@jontro/engine/output/file-names";
import type { RedactOptions } from "@jontro/engine/redact/redact";
import RedactWorker from "@jontro/engine/redact/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview, type OverlayMark } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { PageRangeField } from "@/islands/shell/PageRangeField";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { parseReport } from "@/lib/inspector";
import { ReportTable } from "@/islands/shell/ReportTable";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldLabel } from "@/islands/shell/styles";

interface RedactItem {
  readonly id: number;
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Redact PDF (PLAN.md v1.2 step 5): cover sensitive content with opaque boxes. Boxes are drawn
 * on the page preview and baked into the PDF as opaque black rectangles. */
export function RedactTool() {
  const [pages, setPages] = useState("1-");
  const [page, setPage] = useState(1);
  const [boxes, setBoxes] = useState<RedactItem[]>([]);
  const [nextBoxId, setNextBoxId] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new RedactWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "redact-pdf",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
      setPage(1);
      setBoxes([]);
      setNextBoxId(1);
      setX(0);
      setY(0);
      setWidth(0);
      setHeight(0);
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const renderPage = useCallback<RenderPage>(
    (pdf, p, widthPx, rotation) => render("redact-pdf", pdf, p, widthPx, rotation),
    [render],
  );
  const count = pageCount ?? 0;
  const ready = file !== undefined && pageCount !== undefined;

  const options: RedactOptions = {
    pages,
    boxes: boxes.map((b) => ({ page: b.page, x: b.x, y: b.y, width: b.width, height: b.height })),
  };

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  /** Boxes on the currently viewed page, shown on the overlay. */
  const pageBoxes = boxes.filter((b) => b.page === page);
  const marks: readonly OverlayMark[] = pageBoxes.map((b) => ({
    kind: "redaction",
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
  }));

  const runDisabled = boxes.length === 0;

  const addBox = (): void => {
    if (width <= 0 || height <= 0) return;
    setBoxes([...boxes, { id: nextBoxId, page, x, y, width, height }]);
    setNextBoxId((n) => n + 1);
    setX(0);
    setY(0);
    setWidth(0);
    setHeight(0);
    dismiss();
  };

  const deleteBox = (id: number): void => {
    setBoxes(boxes.filter((b) => b.id !== id));
    dismiss();
  };

  /** Second run output is the compliance report JSON; the first is the redacted PDF. */
  const reportBytes = state.phase === "done" ? state.outputs[1] : undefined;
  const sections = reportBytes === undefined ? undefined : parseReport(new Uint8Array(reportBytes));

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
              page={page}
              pageSize={pageSize}
              render={renderPage}
              marks={marks}
            />
            <PageList
              key={file.id}
              file={file.file}
              pages={filePages(count)}
              render={renderPage}
              chosen={new Set([page])}
              onToggle={(nextPage) => {
                setPage(nextPage);
              }}
            />
          </>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={
              state.phase === "done" ? { ...state, outputs: state.outputs.slice(0, 1) } : state
            }
            runLabel="Redact PDF"
            canRun={ready && !runDisabled}
            onRun={() => {
              if (file === undefined) return;
              void run("redact-pdf", options, [file.file]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "redacted"));
            }}
            againLabel="Redact another PDF"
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
              label="Pages to redact"
            />
            <div>
              <span className={fieldLabel}>Add a redaction box</span>
              <TextField
                label="Page"
                value={String(page)}
                inputMode="numeric"
                onChange={change((value) => {
                  setPage(Number(value));
                })}
              />
              <TextField
                label="X (points)"
                value={String(x)}
                inputMode="numeric"
                onChange={change((value) => {
                  setX(Number(value));
                })}
              />
              <TextField
                label="Y (points)"
                value={String(y)}
                inputMode="numeric"
                onChange={change((value) => {
                  setY(Number(value));
                })}
              />
              <TextField
                label="Width (points)"
                value={String(width)}
                inputMode="numeric"
                onChange={change((value) => {
                  setWidth(Number(value));
                })}
              />
              <TextField
                label="Height (points)"
                value={String(height)}
                inputMode="numeric"
                onChange={change((value) => {
                  setHeight(Number(value));
                })}
              />
              <button
                type="button"
                onClick={addBox}
                disabled={width <= 0 || height <= 0}
                className={`${secondaryButton} mt-4`}
              >
                Add box
              </button>
              {sections !== undefined && (
                <div className="mt-6">
                  <h2 className="text-[1.125rem] font-semibold text-ink">Compliance report</h2>
                  {sections.map((section) => (
                    <ReportTable key={section.title} title={section.title} rows={section.rows} />
                  ))}
                </div>
              )}
            </div>
            <div className="mt-6">
              <span className={fieldLabel}>Redaction boxes ({boxes.length})</span>
              {boxes.length === 0 ? (
                <p className="mt-2 text-[0.8125rem] text-muted">No boxes yet. Add one above.</p>
              ) : (
                <ul className="mt-2 divide-y divide-line-soft">
                  {boxes.map((b) => (
                    <li key={b.id} className="py-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          Page {String(b.page)} · {String(b.width)}×{String(b.height)} pt
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            deleteBox(b.id);
                          }}
                          className="border border-error px-2 py-1 text-xs text-[0.8125rem] text-error hover:bg-error-bg"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </SidePanel>
    </div>
  );
}
