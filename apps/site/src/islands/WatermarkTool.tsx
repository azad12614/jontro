import { detectFileType } from "@jontro/engine/file-type";
import { readBytes } from "@jontro/engine/read-bytes";
import { firstUnwritableStamp, needsStampFont } from "@jontro/engine/pdf/stamp-text";
import { WATERMARK_COLORS, WATERMARK_SIZES } from "@jontro/engine/pdf/mark-layout";
import { outputName } from "@jontro/engine/output/file-names";
import WatermarkWorker from "@jontro/engine/watermark/worker?worker";
import { useCallback, useEffect, useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { MarkPreview, type PreviewMark } from "@/islands/shell/MarkPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { PositionGrid } from "@/islands/shell/PositionGrid";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { TextField } from "@/islands/shell/TextField";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField } from "@/lib/split";
import {
  type Color,
  COLORS,
  type Kind,
  KINDS,
  MAX_TEXT,
  PLACES,
  type Size,
  SIZES,
} from "@/lib/watermark";
import { fieldLabel } from "@/islands/shell/styles";
import { FONT_ERROR, loadStampFont } from "@/lib/pdf-fonts";

const SCALES = [
  { value: 0.25, label: "25%" },
  { value: 0.5, label: "50%" },
  { value: 0.75, label: "75%" },
] as const;
const ANGLES = [
  { value: 0, label: "0°" },
  { value: 45, label: "45°" },
  { value: 90, label: "90°" },
] as const;
/**
 * Watermark (PRD tool 6, D-080): text or a PNG or JPG image on the chosen pages, with opacity,
 * angle and a place on a 3 x 3 grid. Text outside Latin is caught as it is typed (D-036).
 */
export function WatermarkTool() {
  const [pages, setPages] = useState("1-");
  const [kind, setKind] = useState<Kind>("text");
  const [text, setText] = useState("DRAFT");
  const [size, setSize] = useState<Size>("large");
  const [color, setColor] = useState<Color>("gray");
  const [image, setImage] = useState<File | undefined>(undefined);
  const [imageError, setImageError] = useState<string | undefined>(undefined);
  const [scale, setScale] = useState<(typeof SCALES)[number]["value"]>(0.5);
  const [opacity, setOpacity] = useState(30);
  const [angle, setAngle] = useState<(typeof ANGLES)[number]["value"]>(45);
  const [place, setPlace] = useState(4);
  const opacityId = useId();
  const imageId = useId();
  const [font, setFont] = useState<File | undefined>(undefined);
  const [fontError, setFontError] = useState<string | undefined>(undefined);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new WatermarkWorker(),
  );
  const { file, info, choose, tray } = useSinglePdf({
    tool: "watermark-pdf",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("watermark-pdf", pdf, page, width, rotation),
    [render],
  );

  // Load the Hind font when the text needs it, before any run. The cached promise means no second
  // fetch, so the run makes 0 requests (runProof). A failed load shows an alert and blocks the run.
  const needsFont = needsStampFont(text);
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

  const pickImage = async (picked: File | undefined): Promise<void> => {
    dismiss();
    setImage(undefined);
    setImageError(undefined);
    if (picked === undefined) return;
    const head = await readBytes(picked.slice(0, 32));
    if (head === undefined) {
      setImageError(`${picked.name} cannot be read. It may have been moved or deleted.`);
      return;
    }
    const type = detectFileType(head);
    if (type.ok && (type.type === "png" || type.type === "jpeg")) setImage(picked);
    else setImageError(`${picked.name} is not a PNG or JPG image.`);
  };

  const count = pageCount ?? 0;
  const chosen = pagesInField(pages, count);
  const stranger = firstUnwritableStamp(text);
  const textError =
    stranger !== undefined
      ? `Latin and Bangla text only for now. "${stranger}" cannot be written yet.`
      : text.trim() === ""
        ? "Type the text of the mark."
        : undefined;
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    isValidPageRange(pages, count) &&
    fontError === undefined &&
    (kind === "text"
      ? textError === undefined && (!needsFont || font !== undefined)
      : image !== undefined);
  const common = { kind, pages, opacity: opacity / 100, angle, place };
  const previewPage = [...chosen].sort((a, b) => a - b)[0];
  const previewSize = previewPage === undefined ? undefined : info?.pageSizes?.[previewPage - 1];
  const look = { angle, place, opacity: opacity / 100 };
  const mark: PreviewMark | undefined =
    kind === "text"
      ? textError === undefined
        ? {
            ...look,
            kind,
            text,
            size: WATERMARK_SIZES[size],
            bold: true,
            color: `rgb(${WATERMARK_COLORS[color].map((part) => part * 255).join(" ")})`,
          }
        : undefined
      : image === undefined
        ? undefined
        : { ...look, kind, file: image, scale };
  const options = kind === "text" ? { ...common, text, size, color } : { ...common, scale };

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
            mark={mark}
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
            runLabel="Add watermark"
            canRun={ready}
            onRun={() => {
              if (file === undefined) return;
              let inputs: [File] | [File, File];
              if (kind === "image" && image !== undefined) {
                inputs = [file.file, image];
              } else if (needsFont) {
                if (font === undefined) return;
                inputs = [file.file, font];
              } else {
                inputs = [file.file];
              }
              void run("watermark-pdf", options, inputs);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "watermarked"));
            }}
            againLabel="Mark another PDF"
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
              label="Pages to mark"
            />
            <RadioGroup legend="Mark" options={KINDS} value={kind} onChange={change(setKind)} />
            {kind === "text" ? (
              <>
                <TextField
                  label="Text"
                  value={text}
                  maxLength={MAX_TEXT}
                  onChange={change(setText)}
                  error={textError}
                />
                <RadioGroup legend="Size" options={SIZES} value={size} onChange={change(setSize)} />
                <RadioGroup
                  legend="Colour"
                  options={COLORS}
                  value={color}
                  onChange={change(setColor)}
                />
              </>
            ) : (
              <>
                <div>
                  <span className={fieldLabel}>Image</span>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label htmlFor={imageId} className={`${secondaryButton} cursor-pointer`}>
                      Choose a PNG or JPG
                    </label>
                    <input
                      id={imageId}
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      onChange={(event) => {
                        void pickImage(event.target.files?.[0]);
                        event.target.value = "";
                      }}
                    />
                    <span className="text-sm text-muted">{image?.name ?? "No image chosen"}</span>
                  </div>
                  {imageError !== undefined && (
                    <p role="alert" className="mt-1.5 text-[0.8125rem] font-semibold text-error">
                      {imageError}
                    </p>
                  )}
                </div>
                <RadioGroup
                  legend="Image size, of the page width"
                  options={SCALES}
                  value={scale}
                  onChange={change(setScale)}
                />
              </>
            )}
            <div>
              <label htmlFor={opacityId} className={fieldLabel}>
                Opacity {opacity}%
              </label>
              <input
                id={opacityId}
                type="range"
                min={10}
                max={100}
                step={10}
                value={opacity}
                onChange={(event) => {
                  change(setOpacity)(Number(event.target.value));
                }}
                className="mt-2 h-11 w-full accent-pdf"
              />
            </div>
            <RadioGroup legend="Angle" options={ANGLES} value={angle} onChange={change(setAngle)} />
            <PositionGrid
              places={PLACES.map((name, spot) => ({ spot, name }))}
              value={place}
              onChange={change(setPlace)}
            />
          </>
        )}
      </SidePanel>
    </div>
  );
}
