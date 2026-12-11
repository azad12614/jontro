import type { FileInfo } from "@jontro/engine";
import SplitWorker from "@jontro/engine/split/worker?worker";
import { useCallback, useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField, type SplitMode, splitNames } from "@/lib/split";
import { loadZip } from "@/lib/zip";

const MODES: readonly { readonly mode: SplitMode; readonly label: string }[] = [
  { mode: "keep", label: "Pages to keep, in one PDF" },
  { mode: "ranges", label: "One PDF per range" },
  { mode: "every", label: "Every N pages" },
  { mode: "odd-even", label: "Odd and even pages" },
];

const label = "block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase";

/**
 * Split PDF (PRD tool 2, D-072): four modes, one PDF or a ZIP out. In "Pages to keep", a click on
 * a page in the preview adds it to the field or takes it out, and the field marks the pages.
 */
export function SplitTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);
  const [mode, setMode] = useState<SplitMode>("keep");
  const [pages, setPages] = useState("1");
  const [every, setEvery] = useState("2");
  const everyId = useId();
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new SplitWorker());
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("split-pdf", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    setPages("1");
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("split-pdf", next.file).then((found) => {
        if (found !== undefined) setInfo(found);
      });
    }
  };

  /** Any change to the settings makes an old result stale. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  const pageCount = info?.pageCount ?? 0;
  const everyNumber = Number(every);
  const everyValid = Number.isInteger(everyNumber) && everyNumber >= 1 && everyNumber <= pageCount;
  const settingsValid =
    mode === "keep" || mode === "ranges"
      ? isValidPageRange(pages, pageCount)
      : mode === "every"
        ? everyValid
        : pageCount >= 1;
  const options =
    mode === "keep" || mode === "ranges"
      ? { mode, pages }
      : mode === "every"
        ? { mode, every: everyNumber }
        : { mode };
  const chosen = pagesInField(pages, pageCount);
  const outputCount = state.phase === "done" ? state.outputs.length : 0;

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
        {file !== undefined && info !== undefined && (
          <PageList
            key={file.id}
            file={file.file}
            pages={filePages(info.pageCount)}
            render={renderPage}
            {...(mode === "keep"
              ? {
                  chosen,
                  onToggle: (page: number) => {
                    const next = new Set(chosen);
                    if (!next.delete(page)) next.add(page);
                    change(setPages)(fieldText(next));
                  },
                }
              : {})}
          />
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {info !== undefined && (
          <>
            <fieldset>
              <legend className={label}>How to split</legend>
              <div className="mt-2 flex flex-col gap-1">
                {MODES.map((option) => (
                  <label key={option.mode} className="flex min-h-11 items-center gap-3">
                    <input
                      type="radio"
                      name="split-mode"
                      checked={mode === option.mode}
                      onChange={() => {
                        change(setMode)(option.mode);
                      }}
                      className="size-5 accent-pdf"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {(mode === "keep" || mode === "ranges") && (
              <PageRangeField
                value={pages}
                onChange={change(setPages)}
                pageCount={info.pageCount}
                label={mode === "keep" ? "Pages to keep" : "Ranges"}
              />
            )}
            {mode === "every" && (
              <div>
                <label htmlFor={everyId} className={label}>
                  Pages in each file
                </label>
                <input
                  id={everyId}
                  value={every}
                  onChange={(event) => {
                    change(setEvery)(event.target.value);
                  }}
                  inputMode="numeric"
                  autoComplete="off"
                  aria-invalid={!everyValid}
                  aria-describedby={`${everyId}-help`}
                  className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${everyValid ? "border-field" : "border-error"}`}
                />
                <p
                  id={`${everyId}-help`}
                  className={`mt-1.5 text-[0.8125rem] ${everyValid ? "text-muted" : "font-semibold text-error"}`}
                >
                  {everyValid
                    ? "The last file may have fewer pages."
                    : `Enter a whole number from 1 to ${String(info.pageCount)}.`}
                </p>
              </div>
            )}
            <CopyLossNote message={copyLossMessage(info.losses)} />
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Split PDF"
          canRun={file !== undefined && info !== undefined && settingsValid}
          onRun={() => {
            if (file !== undefined) void run("split-pdf", options, [file.file]);
          }}
          onCancel={reset}
          downloadLabel={
            outputCount > 1 ? `Download ZIP (${String(outputCount)} PDFs)` : "Download PDF"
          }
          onDownload={() => {
            if (state.phase !== "done" || file === undefined) return;
            const names = splitNames(file.file.name, mode, state.outputs.length, pages, pageCount);
            const outputs = state.outputs.map((bytes, index) => ({
              name: names[index] ?? `part-${String(index + 1)}.pdf`,
              bytes,
            }));
            const [only] = outputs;
            if (outputs.length === 1 && only !== undefined) {
              downloadBytes(only.bytes, only.name, "application/pdf");
            } else {
              const zipName = file.file.name.replace(/\.pdf$/i, "") + "-split.zip";
              void loadZip().then(({ zipFiles }) => {
                downloadBytes(zipFiles(outputs), zipName, "application/zip");
              });
            }
          }}
          againLabel="Split another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
