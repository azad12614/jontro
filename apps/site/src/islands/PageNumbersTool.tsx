import {
  type CopyLoss,
  firstNonLatin,
  outputName,
  type StampFormat,
  stampLine,
} from "@jontro/engine";
import PageNumbersWorker from "@jontro/engine/page-numbers/worker?worker";
import { useCallback, useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { PositionGrid } from "@/islands/shell/PositionGrid";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField } from "@/lib/split";

type Size = "small" | "medium" | "large";

const FORMATS: readonly { readonly value: StampFormat; readonly label: string }[] = [
  { value: "number", label: "1" },
  { value: "page", label: "Page 1" },
  { value: "page-of", label: "Page 1 of 9" },
  { value: "slash", label: "1 / 9" },
  { value: "bates", label: "Bates number (ACME000001)" },
];
const SIZES: readonly { readonly value: Size; readonly label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
const PLACES = [
  { spot: 0, name: "Top left" },
  { spot: 1, name: "Top centre" },
  { spot: 2, name: "Top right" },
  { spot: 6, name: "Bottom left" },
  { spot: 7, name: "Bottom centre" },
  { spot: 8, name: "Bottom right" },
] as const;
const MAX_TEXT = 60;
const MAX_PREFIX = 20;
const MAX_START = 999_999;
const label = "block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase";
const field =
  "mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Today on this computer, as YYYY-MM-DD. */
function today(): string {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The Latin guard's message for a field, or undefined when its text can be written (D-036). */
function latinError(text: string): string | undefined {
  const stranger = firstNonLatin(text);
  return stranger === undefined
    ? undefined
    : `Latin text only for now. "${stranger}" cannot be written yet.`;
}

/**
 * Page numbers and stamps (PRD tool 7, D-081): one line on each chosen page, made of optional
 * text, a number in a ready format and an optional date, at one of six places. A header and a
 * footer take two runs.
 */
export function PageNumbersTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [pageCount, setPageCount] = useState<number | undefined>(undefined);
  const [losses, setLosses] = useState<readonly CopyLoss[]>([]);
  const [pages, setPages] = useState("1-");
  const [format, setFormat] = useState<StampFormat>("page-of");
  const [prefix, setPrefix] = useState("");
  const [text, setText] = useState("");
  const [withDate, setWithDate] = useState(false);
  const [start, setStart] = useState("1");
  const [place, setPlace] = useState(7);
  const [size, setSize] = useState<Size>("medium");
  const ids = { prefix: useId(), text: useId(), start: useId() };
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new PageNumbersWorker(),
  );
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("pdf-page-numbers", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setPageCount(undefined);
    setLosses([]);
    setPages("1-");
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("pdf-page-numbers", next.file).then((found) => {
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
  const startNumber = Number(start);
  const startError =
    start === "" || !Number.isSafeInteger(startNumber) || startNumber < 0 || startNumber > MAX_START
      ? `A whole number from 0 to ${String(MAX_START)}.`
      : undefined;
  const textError = latinError(text);
  const prefixError = format === "bates" ? latinError(prefix) : undefined;
  const stamp = {
    format,
    prefix: format === "bates" ? prefix : "",
    text,
    date: withDate ? today() : null,
  };
  const first = startError === undefined ? startNumber : 1;
  const example = stampLine(stamp, first, first + Math.max(chosen.size, 1) - 1);
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    isValidPageRange(pages, count) &&
    startError === undefined &&
    textError === undefined &&
    prefixError === undefined;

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
        <CopyLossNote message={copyLossMessage(losses)} />
        {file !== undefined && pageCount !== undefined && (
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
            <PageRangeField
              value={pages}
              onChange={change(setPages)}
              pageCount={pageCount}
              label="Pages to number"
            />
            <RadioGroup
              legend="Format"
              options={FORMATS}
              value={format}
              onChange={change(setFormat)}
            />
            {format === "bates" && (
              <TextField
                id={ids.prefix}
                label="Bates prefix"
                value={prefix}
                maxLength={MAX_PREFIX}
                onChange={change(setPrefix)}
                error={prefixError}
              />
            )}
            <TextField
              id={ids.text}
              label="Text before the number (optional)"
              value={text}
              maxLength={MAX_TEXT}
              onChange={change(setText)}
              error={textError}
            />
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={withDate}
                onChange={(event) => {
                  change(setWithDate)(event.target.checked);
                }}
                className="size-5 accent-pdf"
              />
              Add today&apos;s date ({today()})
            </label>
            <TextField
              id={ids.start}
              label="Start at"
              value={start}
              maxLength={6}
              inputMode="numeric"
              onChange={change(setStart)}
              error={startError}
            />
            <PositionGrid places={PLACES} value={place} onChange={change(setPlace)} />
            <RadioGroup legend="Size" options={SIZES} value={size} onChange={change(setSize)} />
            <p className="text-[0.9375rem] text-ink">
              <span className="text-muted">Example: </span>
              <span className="font-data">{example}</span>
            </p>
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Add page numbers"
          canRun={ready}
          onRun={() => {
            if (file === undefined) return;
            const options = { ...stamp, pages, start: startNumber, place, size };
            void run("pdf-page-numbers", options, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, "numbered"), "application/pdf");
            }
          }}
          againLabel="Number another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}

function TextField({
  id,
  label: name,
  value,
  maxLength,
  inputMode,
  onChange,
  error,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly maxLength: number;
  readonly inputMode?: "numeric";
  readonly onChange: (value: string) => void;
  readonly error: string | undefined;
}) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        {name}
      </label>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : `${id}-error`}
        className={`${field} ${error === undefined ? "border-field" : "border-error"}`}
      />
      {error !== undefined && (
        <p id={`${id}-error`} className="mt-1.5 text-[0.8125rem] font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}
