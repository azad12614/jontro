import type { FileInfo } from "@jontro/engine";
import PdfToImageWorker from "@jontro/engine/pdf-to-image/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import {
  type ImageFormat,
  imageNames,
  pagesInOrder,
  parseShrunk,
  shrunkMessage,
} from "@/lib/pdf-to-image";
import { fieldText, pagesInField } from "@/lib/split";
import { loadZip } from "@/lib/zip";

const FORMATS: readonly { readonly value: ImageFormat; readonly label: string }[] = [
  { value: "jpg", label: "JPG (smaller files)" },
  { value: "png", label: "PNG (sharp text, bigger files)" },
];

const DPIS = [
  { value: 72, label: "72 DPI (screen)" },
  { value: 150, label: "150 DPI (sharing)" },
  { value: 300, label: "300 DPI (print)" },
] as const;

type Dpi = (typeof DPIS)[number]["value"];

const MIME: Record<ImageFormat, string> = { jpg: "image/jpeg", png: "image/png" };

/**
 * PDF to image (PRD tool 5, D-075): chosen pages to JPG or PNG at 72, 150 or 300 DPI. Pages are
 * typed or clicked in the preview, as in split. One image downloads as is, several as a ZIP.
 */
export function PdfToImageTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);
  const [pages, setPages] = useState("1-");
  const [format, setFormat] = useState<ImageFormat>("jpg");
  const [dpi, setDpi] = useState<Dpi>(150);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new PdfToImageWorker(),
  );
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("pdf-to-image", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    setPages("1-");
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("pdf-to-image", next.file).then((found) => {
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
  const chosen = pagesInField(pages, pageCount);
  const images = state.phase === "done" ? state.outputs.slice(0, -1) : [];
  const report = state.phase === "done" ? state.outputs.at(-1) : undefined;
  const shrunk = report === undefined ? undefined : parseShrunk(report);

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
        {info !== undefined && (
          <>
            <PageRangeField
              value={pages}
              onChange={change(setPages)}
              pageCount={info.pageCount}
              label="Pages to turn into images"
            />
            <RadioGroup
              legend="Format"
              options={FORMATS}
              value={format}
              onChange={change(setFormat)}
            />
            <RadioGroup legend="Resolution" options={DPIS} value={dpi} onChange={change(setDpi)} />
          </>
        )}
        <CopyLossNote message={shrunk === undefined ? undefined : shrunkMessage(shrunk, dpi)} />
        <RunPanel
          // The last output is the shrunk report, not a file to count or download.
          state={state.phase === "done" ? { ...state, outputs: images } : state}
          runLabel="Make images"
          canRun={file !== undefined && info !== undefined && isValidPageRange(pages, pageCount)}
          onRun={() => {
            if (file !== undefined) void run("pdf-to-image", { format, dpi, pages }, [file.file]);
          }}
          onCancel={reset}
          downloadLabel={
            images.length > 1
              ? `Download ZIP (${String(images.length)} images)`
              : `Download ${format.toUpperCase()}`
          }
          onDownload={() => {
            if (file === undefined) return;
            const names = imageNames(file.file.name, pagesInOrder(pages, pageCount), format);
            const outputs = images.map((bytes, index) => ({
              name: names[index] ?? `image-${String(index + 1)}.${format}`,
              bytes,
            }));
            const [only] = outputs;
            if (outputs.length === 1 && only !== undefined) {
              downloadBytes(only.bytes, only.name, MIME[format]);
            } else {
              const zipName = file.file.name.replace(/\.pdf$/i, "") + "-images.zip";
              void loadZip().then(({ zipFiles }) => {
                downloadBytes(zipFiles(outputs), zipName, "application/zip");
              });
            }
          }}
          againLabel="Make images from another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
