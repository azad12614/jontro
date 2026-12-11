import { type CopyLoss, outputName } from "@jontro/engine";
import CropWorker from "@jontro/engine/crop/worker?worker";
import { useCallback, useId, useState } from "react";

import { CropView } from "@/islands/CropView";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { cropOptions, cutsSomething, NO_CROP, type Sides } from "@/lib/crop";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField } from "@/lib/split";

type Mode = "crop" | "resize" | "margins";
type Size = "a4" | "letter" | "a3" | "a5";

const MODES: readonly { readonly value: Mode; readonly label: string }[] = [
  { value: "crop", label: "Crop" },
  { value: "resize", label: "Resize pages" },
  { value: "margins", label: "Add margins" },
];

const SIZES: readonly { readonly value: Size; readonly label: string }[] = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
  { value: "a3", label: "A3" },
  { value: "a5", label: "A5" },
];

const RUN_LABELS: Record<Mode, string> = {
  crop: "Crop PDF",
  resize: "Resize pages",
  margins: "Add margins",
};

const SUFFIXES: Record<Mode, string> = { crop: "cropped", resize: "resized", margins: "margins" };

const MARGIN_SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const MAX_MARGIN_MM = 200;

const HIDDEN_NOT_DELETED =
  "Cropped areas are hidden, not deleted: the content stays in the file. To remove content, use a redaction tool.";

/**
 * Crop PDF (PRD tool 13, D-079): crop by dragging, resize pages to a paper size, or add margins,
 * on the chosen pages. Crop has one box for every chosen page, and a page may get its own.
 */
export function CropTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [pageCount, setPageCount] = useState<number | undefined>(undefined);
  const [losses, setLosses] = useState<readonly CopyLoss[]>([]);
  const [mode, setMode] = useState<Mode>("crop");
  const [pages, setPages] = useState("1-");
  const [crop, setCrop] = useState<Sides>(NO_CROP);
  const [exceptions, setExceptions] = useState<ReadonlyMap<number, Sides>>(new Map());
  const [size, setSize] = useState<Size>("a4");
  const [margins, setMargins] = useState<readonly string[]>(["10", "10", "10", "10"]);
  const marginId = useId();
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new CropWorker());
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("crop-pdf", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setPageCount(undefined);
    setLosses([]);
    setPages("1-");
    setCrop(NO_CROP);
    setExceptions(new Map());
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("crop-pdf", next.file).then((found) => {
        if (found === undefined) return;
        setPageCount(found.pageCount);
        setLosses(found.losses);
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

  const count = pageCount ?? 0;
  const chosen = pagesInField(pages, count);
  const chosenList = [...chosen].sort((a, b) => a - b);
  const crops = cropOptions(pages, crop, exceptions, chosen);
  const marginMm = margins.map(Number);
  const marginsValid = marginMm.every(
    (mm, side) => margins[side] !== "" && Number.isFinite(mm) && mm >= 0 && mm <= MAX_MARGIN_MM,
  );
  const options =
    mode === "crop"
      ? crops
      : mode === "resize"
        ? { pages, mode, size }
        : { pages, mode, margins: marginMm };
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    isValidPageRange(pages, count) &&
    (mode === "crop"
      ? cutsSomething(crops)
      : mode === "resize" || (marginsValid && marginMm.some((mm) => mm > 0)));
  const note = [copyLossMessage(losses), mode === "crop" ? HIDDEN_NOT_DELETED : undefined]
    .filter((sentence) => sentence !== undefined)
    .join(" ");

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
        {file !== undefined && pageCount !== undefined && mode === "crop" && (
          <CropView
            key={file.id}
            file={file.file}
            pages={chosenList}
            render={renderPage}
            crop={crop}
            exceptions={exceptions}
            onCrop={(page, sides) => {
              if (exceptions.has(page)) change(setExceptions)(new Map(exceptions).set(page, sides));
              else change(setCrop)(sides);
            }}
            onOwnCrop={(page, own) => {
              const next = new Map(exceptions);
              if (own) next.set(page, crop);
              else next.delete(page);
              change(setExceptions)(next);
            }}
          />
        )}
        {file !== undefined && pageCount !== undefined && mode !== "crop" && (
          <PageList
            key={file.id}
            file={file.file}
            pages={filePages(pageCount)}
            render={renderPage}
            chosen={chosen}
            onToggle={(page) => {
              const next = new Set(chosen);
              if (!next.delete(page)) next.add(page);
              change(setPages)(fieldText(next));
            }}
          />
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {pageCount !== undefined && (
          <>
            <RadioGroup
              legend="What to do"
              options={MODES}
              value={mode}
              onChange={change(setMode)}
            />
            <PageRangeField
              value={pages}
              onChange={change(setPages)}
              pageCount={pageCount}
              label="Pages"
            />
            {mode === "resize" && (
              <RadioGroup
                legend="Page size"
                options={SIZES}
                value={size}
                onChange={change(setSize)}
              />
            )}
            {mode === "margins" && (
              <fieldset>
                <legend className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase">
                  Margins (mm)
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {MARGIN_SIDES.map((side, index) => (
                    <div key={side}>
                      <label htmlFor={`${marginId}-${side}`} className="block text-sm text-ink">
                        {side}
                      </label>
                      <input
                        id={`${marginId}-${side}`}
                        type="number"
                        min={0}
                        max={MAX_MARGIN_MM}
                        value={margins[index] ?? ""}
                        onChange={(event) => {
                          change(setMargins)(
                            margins.map((value, at) => (at === index ? event.target.value : value)),
                          );
                        }}
                        className="mt-1 h-11 w-full border-2 border-field bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      />
                    </div>
                  ))}
                </div>
                {!marginsValid && (
                  <p className="mt-1.5 text-[0.8125rem] font-semibold text-error">
                    Each margin is a number from 0 to {MAX_MARGIN_MM} mm.
                  </p>
                )}
              </fieldset>
            )}
          </>
        )}
        <CopyLossNote message={note === "" ? undefined : note} />
        <RunPanel
          state={state}
          runLabel={RUN_LABELS[mode]}
          canRun={ready}
          onRun={() => {
            if (file !== undefined) void run("crop-pdf", options, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, SUFFIXES[mode]), "application/pdf");
            }
          }}
          againLabel="Use another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
