import { outputName } from "@jontro/engine/output/file-names";
import { renderText, type TextSettings } from "@jontro/engine/add-text/text-layout";
import type { TextFont } from "@jontro/engine/image/text-fonts";
import AddTextWorker from "@jontro/engine/add-text/worker?worker";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { INPUT_LIMITS } from "@/lib/limits";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { PhotoStage, STAGE_COLUMNS } from "@/islands/shell/PhotoStage";
import { PositionGrid } from "@/islands/shell/PositionGrid";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSingleFile } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { copyLossMessage } from "@/lib/pdf-text";
import { previewBitmap } from "@/lib/preview-bitmap";
import { loadFonts, textError } from "@/lib/text-fonts";
import { PLACES, SIZES } from "@/lib/watermark";

type Option<T> = readonly { readonly value: T; readonly label: string }[];

const FONTS: Option<TextFont> = [
  { value: "hind-siliguri", label: "Hind Siliguri" },
  { value: "barlow", label: "Barlow" },
  { value: "barlow-condensed", label: "Barlow Condensed" },
  { value: "chivo-mono", label: "Chivo Mono" },
];
const COLORS: Option<TextSettings["color"]> = [
  { value: "white", label: "White" },
  { value: "black", label: "Black" },
  { value: "yellow", label: "Yellow" },
  { value: "red", label: "Red" },
  { value: "blue", label: "Blue" },
];
const OUTLINES: Option<TextSettings["outline"]> = [
  { value: "none", label: "None" },
  { value: "thin", label: "Thin" },
  { value: "thick", label: "Thick" },
];
const LAYOUTS: Option<TextSettings["layout"]> = [
  { value: "on-image", label: "On the image" },
  { value: "bar-above", label: "Caption bar above" },
  { value: "bar-below", label: "Caption bar below" },
];
const BARS: Option<TextSettings["bar"]> = [
  { value: "white", label: "White" },
  { value: "black", label: "Black" },
];
const MAX_TEXT = 200;
const PREVIEW_SIDE = 800;
const FONT_ERROR = "The fonts could not load. Reload the page and try again.";

/**
 * Add text (PRD tool 23, M3 step 8, D-110): text on the image at a place on the 3 x 3 grid, or in a
 * caption bar above or below. Four of our own fonts, with Bangla always in Hind Siliguri (D-090). The
 * preview is drawn by the same `renderText` as the run.
 */
export function AddTextTool() {
  const [text, setText] = useState("");
  const [font, setFont] = useState<TextFont>("hind-siliguri");
  const [size, setSize] = useState<TextSettings["size"]>("medium");
  const [color, setColor] = useState<TextSettings["color"]>("white");
  const [outline, setOutline] = useState<TextSettings["outline"]>("thin");
  const [layout, setLayout] = useState<TextSettings["layout"]>("on-image");
  const [place, setPlace] = useState(7);
  const [bar, setBar] = useState<TextSettings["bar"]>("black");
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [photo, setPhoto] = useState<ImageBitmap>();
  const [pixels, setPixels] = useState<{ width: number; height: number }>();
  const [fontError, setFontError] = useState<string>();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new AddTextWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "add-text",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
  });

  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  useEffect(() => {
    if (file === undefined) return undefined;
    setOutput((current) => ({ ...current, format: formatOf(file.file) }));
    let live = true;
    let decoded: ImageBitmap | undefined;
    void previewBitmap(file.file, PREVIEW_SIDE).then(
      ({ bitmap, width, height }) => {
        decoded = bitmap;
        if (live) {
          setPhoto(bitmap);
          setPixels({ width, height });
        } else bitmap.close();
      },
      () => undefined,
    );
    return () => {
      live = false;
      setPhoto(undefined);
      setPixels(undefined);
      decoded?.close();
    };
  }, [file]);

  const problem = text === "" ? undefined : textError(text);
  const settings = useMemo(
    (): TextSettings | undefined =>
      text === "" || problem !== undefined
        ? undefined
        : { text, font, size, color, outline, layout, place, bar },
    [text, problem, font, size, color, outline, layout, place, bar],
  );

  // The preview: the image with the text, after the fonts are in (Chromium keeps the fallback it
  // found for a font string, D-090).
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (photo === undefined || target === null) return undefined;
    const stop = new AbortController();
    void (async () => {
      let drawn: OffscreenCanvas | ImageBitmap | undefined = photo;
      if (settings !== undefined) {
        try {
          await loadFonts(settings.font);
        } catch {
          if (!stop.signal.aborted) setFontError(FONT_ERROR);
          return;
        }
        drawn = renderText(photo, settings);
      }
      if (stop.signal.aborted || drawn === undefined) return;
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")?.drawImage(drawn, 0, 0);
    })();
    return () => {
      stop.abort();
    };
  }, [photo, settings]);

  const result = state.phase === "done" ? state.outputs : undefined;
  const stage = (picture: ReactNode): ReactNode =>
    file !== undefined && (
      <PhotoStage file={file.file} pixels={pixels} onRemove={tray.onRemove}>
        {picture}
      </PhotoStage>
    );
  return (
    <div className={STAGE_COLUMNS.wrapper}>
      <div className={STAGE_COLUMNS.work}>
        <InputTray
          {...tray}
          stage={stage(
            photo === undefined ? (
              <span className="py-24 text-header-muted">Drawing the preview…</span>
            ) : (
              <canvas
                ref={canvas}
                role="img"
                aria-label="Preview with the text"
                className="max-h-(--stage-h) max-w-full object-contain"
              />
            ),
          )}
        />
        <CopyLossNote message={info === undefined ? undefined : copyLossMessage(info.losses)} />
        {file !== undefined && result !== undefined && (
          <BeforeAfter
            files={[file.file]}
            results={result}
            resultType={IMAGE_MIME[output.format]}
          />
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Add text"
            canRun={file !== undefined && info !== undefined && settings !== undefined}
            onRun={() => {
              if (file === undefined || settings === undefined) return;
              void (async () => {
                let fonts: readonly File[];
                try {
                  fonts = await loadFonts(settings.font);
                } catch {
                  setFontError(FONT_ERROR);
                  return;
                }
                await run(
                  "add-text",
                  { text: settings, output: outputOptions(output, location.search) },
                  [...fonts, file.file],
                );
              })();
            }}
            onCancel={reset}
            downloadLabel={`Download ${output.format.toUpperCase()}`}
            onDownload={() => {
              const [bytes] = result ?? [];
              if (file === undefined || bytes === undefined) return;
              downloadBytes(
                bytes,
                outputName(file.file.name, "text", output.format),
                IMAGE_MIME[output.format],
              );
            }}
            againLabel="Add text to another image"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        <TextField
          label="Text"
          value={text}
          maxLength={MAX_TEXT}
          onChange={change(setText)}
          error={problem}
        />
        <RadioGroup
          legend="Font"
          options={FONTS}
          value={font}
          ink="image"
          onChange={change(setFont)}
        />
        <p className="-mt-2 text-[0.8125rem] text-muted">
          Bangla letters always use Hind Siliguri.
        </p>
        <RadioGroup
          legend="Size"
          options={SIZES}
          value={size}
          ink="image"
          onChange={change(setSize)}
        />
        <RadioGroup
          legend="Colour"
          options={COLORS}
          value={color}
          ink="image"
          onChange={change(setColor)}
        />
        <RadioGroup
          legend="Outline"
          options={OUTLINES}
          value={outline}
          ink="image"
          onChange={change(setOutline)}
        />
        <RadioGroup
          legend="Layout"
          options={LAYOUTS}
          value={layout}
          ink="image"
          onChange={change(setLayout)}
        />
        {layout === "on-image" ? (
          <PositionGrid
            places={PLACES.map((name, index) => ({ spot: index, name }))}
            value={place}
            ink="image"
            onChange={change(setPlace)}
          />
        ) : (
          <RadioGroup
            legend="Bar colour"
            options={BARS}
            value={bar}
            ink="image"
            onChange={change(setBar)}
          />
        )}
        <OutputFormatPicker
          value={output}
          onChange={(value) => {
            setOutput(value);
            dismiss();
          }}
        />
        {fontError !== undefined && (
          <p role="alert" className="text-[0.8125rem] font-semibold text-error">
            {fontError}
          </p>
        )}
      </SidePanel>
    </div>
  );
}
