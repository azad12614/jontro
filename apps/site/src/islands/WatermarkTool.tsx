import { type CopyLoss, detectFileType, firstNonLatin, outputName } from "@jontro/engine";
import WatermarkWorker from "@jontro/engine/watermark/worker?worker";
import { useCallback, useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { isValidPageRange, PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldText, pagesInField } from "@/lib/split";

type Kind = "text" | "image";
type Size = "small" | "medium" | "large";
type Color = "gray" | "red" | "blue";

const KINDS: readonly { readonly value: Kind; readonly label: string }[] = [
  { value: "text", label: "Text" },
  { value: "image", label: "Image" },
];
const SIZES: readonly { readonly value: Size; readonly label: string }[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
const COLORS: readonly { readonly value: Color; readonly label: string }[] = [
  { value: "gray", label: "Gray" },
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
];
const SCALES = [
  { value: 0.25, label: "25% of the page width" },
  { value: 0.5, label: "50% of the page width" },
  { value: 0.75, label: "75% of the page width" },
] as const;
const ANGLES = [
  { value: 0, label: "0° (flat)" },
  { value: 45, label: "45°" },
  { value: 90, label: "90° (up the page)" },
] as const;
const PLACES = [
  "Top left",
  "Top centre",
  "Top right",
  "Middle left",
  "Centre",
  "Middle right",
  "Bottom left",
  "Bottom centre",
  "Bottom right",
] as const;
const MAX_TEXT = 100;
const label = "block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase";

/**
 * Watermark (PRD tool 6, D-080): text or a PNG or JPG image on the chosen pages, with opacity,
 * angle and a place on a 3 x 3 grid. Text outside Latin is caught as it is typed (D-036).
 */
export function WatermarkTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [pageCount, setPageCount] = useState<number | undefined>(undefined);
  const [losses, setLosses] = useState<readonly CopyLoss[]>([]);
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
  const textId = useId();
  const opacityId = useId();
  const imageId = useId();
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(
    () => new WatermarkWorker(),
  );
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("watermark-pdf", pdf, page, width, rotation),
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
      void inspect("watermark-pdf", next.file).then((found) => {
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

  const pickImage = async (picked: File | undefined): Promise<void> => {
    dismiss();
    setImage(undefined);
    setImageError(undefined);
    if (picked === undefined) return;
    const head = new Uint8Array(await picked.slice(0, 32).arrayBuffer());
    const type = detectFileType(head);
    if (type.ok && (type.type === "png" || type.type === "jpeg")) setImage(picked);
    else setImageError(`${picked.name} is not a PNG or JPG image.`);
  };

  const count = pageCount ?? 0;
  const chosen = pagesInField(pages, count);
  const stranger = firstNonLatin(text);
  const textError =
    stranger !== undefined
      ? `Latin text only for now. "${stranger}" cannot be written yet.`
      : text.trim() === ""
        ? "Type the text of the mark."
        : undefined;
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    isValidPageRange(pages, count) &&
    (kind === "text" ? textError === undefined : image !== undefined);
  const common = { kind, pages, opacity: opacity / 100, angle, place };
  const options = kind === "text" ? { ...common, text, size, color } : { ...common, scale };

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
              label="Pages to mark"
            />
            <RadioGroup legend="Mark" options={KINDS} value={kind} onChange={change(setKind)} />
            {kind === "text" ? (
              <>
                <div>
                  <label htmlFor={textId} className={label}>
                    Text
                  </label>
                  <input
                    id={textId}
                    value={text}
                    maxLength={MAX_TEXT}
                    onChange={(event) => {
                      change(setText)(event.target.value);
                    }}
                    autoComplete="off"
                    aria-invalid={textError !== undefined}
                    aria-describedby={textError === undefined ? undefined : `${textId}-error`}
                    className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${textError === undefined ? "border-field" : "border-error"}`}
                  />
                  {textError !== undefined && (
                    <p
                      id={`${textId}-error`}
                      className="mt-1.5 text-[0.8125rem] font-semibold text-error"
                    >
                      {textError}
                    </p>
                  )}
                </div>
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
                  <span className={label}>Image</span>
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
                  legend="Image size"
                  options={SCALES}
                  value={scale}
                  onChange={change(setScale)}
                />
              </>
            )}
            <div>
              <label htmlFor={opacityId} className={label}>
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
                className="mt-2 w-full accent-pdf"
              />
            </div>
            <RadioGroup legend="Angle" options={ANGLES} value={angle} onChange={change(setAngle)} />
            <fieldset>
              <legend className={label}>Position</legend>
              <div className="mt-2 grid w-fit grid-cols-3 gap-1">
                {PLACES.map((name, spot) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={place === spot}
                    onClick={() => {
                      change(setPlace)(spot);
                    }}
                    className="grid size-11 place-items-center border-2 border-line bg-sunk focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus aria-pressed:border-pdf"
                  >
                    <span
                      className={`size-3 ${place === spot ? "bg-pdf" : "border-2 border-line-soft"}`}
                    />
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Add watermark"
          canRun={ready}
          onRun={() => {
            if (file === undefined) return;
            const inputs =
              kind === "image" && image !== undefined ? [file.file, image] : [file.file];
            void run("watermark-pdf", options, inputs);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, "watermarked"), "application/pdf");
            }
          }}
          againLabel="Mark another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
