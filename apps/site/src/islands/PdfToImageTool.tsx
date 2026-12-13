import PdfToImageWorker from "@jontro/engine/pdf-to-image/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup, type RadioOption } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import { IMAGE_MIME, type ImageFormat, webpFallbackForced } from "@/lib/image-output";
import { imageNames, pagesInOrder, parseShrunk, shrunkMessage } from "@/lib/pdf-to-image";
import { fieldText, pagesInField } from "@/lib/split";

const FORMATS: readonly RadioOption<ImageFormat>[] = [
  { value: "jpg", label: "JPG", hint: "Smaller files" },
  { value: "png", label: "PNG", hint: "Sharp text, bigger files" },
  { value: "webp", label: "WebP", hint: "Smallest files, newer apps" },
];

const DPIS = [
  { value: 72, label: "72 DPI", hint: "Screen" },
  { value: 150, label: "150 DPI", hint: "Sharing" },
  { value: 300, label: "300 DPI", hint: "Print" },
] as const;

type Dpi = (typeof DPIS)[number]["value"];

/**
 * PDF to image (PRD tool 5, D-075): chosen pages to JPG, PNG or WebP (D-058) at 72, 150 or 300 DPI. Pages are
 * typed or clicked in the preview, as in split. One image downloads as is, several as a ZIP.
 */
export function PdfToImageTool() {
  const [pages, setPages] = useState("1-");
  const [format, setFormat] = useState<ImageFormat>("jpg");
  const [dpi, setDpi] = useState<Dpi>(150);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new PdfToImageWorker(),
  );
  const { file, info, choose, tray } = useSinglePdf({
    tool: "pdf-to-image",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
    },
  });
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("pdf-to-image", pdf, page, width, rotation),
    [render],
  );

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
        <InputTray {...tray} />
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
      <SidePanel
        footer={
          <RunPanel
            // The last output is the shrunk report, not a file to count or download.
            state={state.phase === "done" ? { ...state, outputs: images } : state}
            runLabel="Make images"
            canRun={file !== undefined && info !== undefined && isValidPageRange(pages, pageCount)}
            onRun={() => {
              if (file === undefined) return;
              void run(
                "pdf-to-image",
                { format, dpi, pages, forceWebpFallback: webpFallbackForced(location.search) },
                [file.file],
              );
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
              const zipName = file.file.name.replace(/\.pdf$/i, "") + "-images.zip";
              downloadFiles(outputs, IMAGE_MIME[format], zipName);
            }}
            againLabel="Make images from another PDF"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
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
      </SidePanel>
    </div>
  );
}
