import { firstUnwritableStamp, needsStampFont } from "@jontro/engine/pdf/stamp-text";
import { STAMP_SIZES } from "@jontro/engine/pdf/mark-layout";
import { stampLine, type StampFormat } from "@jontro/engine/page-numbers/stamp-line";
import { outputName } from "@jontro/engine/output/file-names";
import PageNumbersWorker from "@jontro/engine/page-numbers/worker?worker";
import { useCallback, useEffect, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { MarkPreview } from "@/islands/shell/MarkPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { PositionGrid } from "@/islands/shell/PositionGrid";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { TextField } from "@/islands/shell/TextField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField } from "@/lib/split";
import { FONT_ERROR, loadStampFont } from "@/lib/pdf-fonts";

type Size = "small" | "medium" | "large";

const FORMATS: readonly { readonly value: StampFormat; readonly label: string }[] = [
  { value: "number", label: "1" },
  { value: "page", label: "Page 1" },
  { value: "page-of", label: "Page 1 of 9" },
  { value: "slash", label: "1 / 9" },
  { value: "bates", label: "Bates (ACME000001)" },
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
/** Today on this computer, as YYYY-MM-DD. */
function today(): string {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The guard's message for a field, or undefined when its text can be written (D-152). */
function latinError(text: string): string | undefined {
  const stranger = firstUnwritableStamp(text);
  return stranger === undefined
    ? undefined
    : `Latin and Bangla text only for now. "${stranger}" cannot be written yet.`;
}

/**
 * Page numbers and stamps (PRD tool 7, D-081): one line on each chosen page, made of optional
 * text, a number in a ready format and an optional date, at one of six places. A header and a
 * footer take two runs.
 */
export function PageNumbersTool() {
  const [pages, setPages] = useState("1-");
  const [format, setFormat] = useState<StampFormat>("page-of");
  const [prefix, setPrefix] = useState("");
  const [text, setText] = useState("");
  const [withDate, setWithDate] = useState(false);
  const [start, setStart] = useState("1");
  const [place, setPlace] = useState(7);
  const [size, setSize] = useState<Size>("medium");
  const [font, setFont] = useState<File | undefined>(undefined);
  const [fontError, setFontError] = useState<string | undefined>(undefined);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new PageNumbersWorker(),
  );
  const { file, info, choose, tray } = useSinglePdf({
    tool: "pdf-page-numbers",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("pdf-page-numbers", pdf, page, width, rotation),
    [render],
  );

  // Load the Hind font when the stamp line needs it, before any run. The cached promise means no
  // second fetch, so the run makes 0 requests (runProof). A failed load shows an alert and blocks
  // the run. The prefix belongs to the same line as the text, so check them together.
  const userText = text + (format === "bates" ? prefix : "");
  const needsFont = needsStampFont(userText);
  useEffect(() => {
    if (!needsFont) {
      setFont(undefined);
      setFontError(undefined);
      return;
    }
    void loadStampFont().then(
      (loaded) => {
        setFont(loaded);
      },
      () => {
        setFontError(FONT_ERROR);
      },
    );
  }, [needsFont]);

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
  const previewPage = [...chosen].sort((a, b) => a - b)[0];
  const previewSize = previewPage === undefined ? undefined : info?.pageSizes?.[previewPage - 1];
  const drawable = textError === undefined && prefixError === undefined;
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    isValidPageRange(pages, count) &&
    fontError === undefined &&
    startError === undefined &&
    textError === undefined &&
    prefixError === undefined &&
    (!needsFont || font !== undefined);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={copyLossMessage(losses)} />
        {file !== undefined && previewPage !== undefined && previewSize !== undefined && (
          <MarkPreview
            // Its own prefix: the page list beside it has the file's id as its key.
            key={`preview-${String(file.id)}`}
            file={file.file}
            page={previewPage}
            pageSize={previewSize}
            render={renderPage}
            mark={
              drawable
                ? {
                    kind: "text",
                    text: example,
                    size: STAMP_SIZES[size],
                    bold: false,
                    color: "black",
                    opacity: 1,
                    angle: 0,
                    place,
                  }
                : undefined
            }
            fontReady={!needsFont || font !== undefined}
          />
        )}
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
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Add page numbers"
            canRun={ready}
            onRun={() => {
              if (file === undefined) return;
              let inputs: [File] | [File, File];
              if (needsFont) {
                if (font === undefined) return;
                inputs = [file.file, font];
              } else {
                inputs = [file.file];
              }
              const options = { ...stamp, pages, start: startNumber, place, size };
              void run("pdf-page-numbers", options, inputs);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "numbered"));
            }}
            againLabel="Number another PDF"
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
                label="Bates prefix"
                value={prefix}
                maxLength={MAX_PREFIX}
                onChange={change(setPrefix)}
                error={prefixError}
              />
            )}
            <TextField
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
      </SidePanel>
    </div>
  );
}
