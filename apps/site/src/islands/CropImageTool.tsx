import { outputName } from "@jontro/engine/output/file-names";
import { placement, type Turn, turnedSize } from "@jontro/engine/crop-image/crop-image";
import CropImageWorker from "@jontro/engine/crop-image/worker?worker";
import { type ReactNode, useEffect, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { INPUT_LIMITS } from "@/lib/limits";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { PhotoStage, STAGE_COLUMNS } from "@/islands/shell/PhotoStage";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RegionSelector } from "@/islands/shell/RegionSelector";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { fieldLabel } from "@/islands/shell/styles";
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
import { fullRegion, type Region } from "@/lib/region";

type Ratio = "free" | "1:1" | "4:3" | "16:9";
type Shape = "rectangle" | "circle";

const RATIOS: readonly { readonly value: Ratio; readonly label: string }[] = [
  { value: "free", label: "Free" },
  { value: "1:1", label: "1:1" },
  { value: "4:3", label: "4:3" },
  { value: "16:9", label: "16:9" },
];
const RATIO_VALUES: Record<Ratio, number | undefined> = {
  free: undefined,
  "1:1": 1,
  "4:3": 4 / 3,
  "16:9": 16 / 9,
};
const SHAPES: readonly { readonly value: Shape; readonly label: string }[] = [
  { value: "rectangle", label: "Rectangle" },
  { value: "circle", label: "Circle" },
];
/** Clockwise quarter turns, in order: "Turn right" steps forward, "Turn left" back. */
const TURNS: readonly Turn[] = [0, 90, 180, 270];
/** The preview's longest side, enough to stay sharp on dense screens. */
const PREVIEW_SIDE = 1040;

interface View {
  readonly turn: Turn;
  readonly flipHorizontal: boolean;
  readonly flipVertical: boolean;
}

const UPRIGHT: View = { turn: 0, flipHorizontal: false, flipVertical: false };

/** The image turned and flipped as the person sees it, drawn small for the region selector. */
function drawPreview(bitmap: ImageBitmap, view: View): ImageBitmap | undefined {
  const turned = turnedSize(bitmap.width, bitmap.height, view.turn);
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(turned.width, turned.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(turned.width * scale)),
    Math.max(1, Math.round(turned.height * scale)),
  );
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  context.scale(scale, scale);
  context.transform(...placement(bitmap.width, bitmap.height, { ...view, region: { x: 0, y: 0 } }));
  context.drawImage(bitmap, 0, 0);
  return canvas.transferToImageBitmap();
}

/**
 * Crop image (PRD tool 18, M3 step 4b): one photo, turned and flipped first, then cropped with the
 * region selector (D-094) to a free size, a ratio, or a circle. The engine applies the same turn,
 * flip and box, so the result matches the preview.
 */
export function CropImageTool() {
  const [view, setView] = useState<View>(UPRIGHT);
  const [ratio, setRatio] = useState<Ratio>("free");
  const [shape, setShape] = useState<Shape>("rectangle");
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [bitmap, setBitmap] = useState<ImageBitmap>();
  const [region, setRegion] = useState<Region>({ x: 0, y: 0, width: 1, height: 1 });
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new CropImageWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "crop-image",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
    onChoose: () => {
      setView(UPRIGHT);
      setBitmap(undefined);
    },
  });

  // The page decodes the photo too, for the preview; the browser applies its EXIF orientation.
  useEffect(() => {
    if (file === undefined || info === undefined) return undefined;
    let live = true;
    void createImageBitmap(file.file).then(
      (decoded) => {
        if (!live) return;
        setBitmap(decoded);
        setOutput((current) => ({ ...current, format: formatOf(file.file) }));
        setRegion(fullRegion({ width: decoded.width, height: decoded.height }, undefined));
        setRatio("free");
        setShape("rectangle");
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [file, info]);

  // The decoded photo is freed when a new one replaces it, or when the page closes the tool.
  useEffect(() => () => bitmap?.close(), [bitmap]);

  const [preview, setPreview] = useState<ImageBitmap>();
  useEffect(() => {
    const drawn = bitmap === undefined ? undefined : drawPreview(bitmap, view);
    setPreview(drawn);
    return () => drawn?.close();
  }, [bitmap, view]);

  const shown =
    bitmap === undefined ? undefined : turnedSize(bitmap.width, bitmap.height, view.turn);
  const lockedRatio = shape === "circle" ? 1 : RATIO_VALUES[ratio];

  /** A new view, ratio or shape starts the box again at its largest. Any change makes a result stale. */
  const restart = (next: { view?: View; ratio?: Ratio; shape?: Shape }): void => {
    const nextView = next.view ?? view;
    const nextShape = next.shape ?? shape;
    const nextRatio = next.ratio ?? ratio;
    if (next.view !== undefined) setView(nextView);
    if (next.ratio !== undefined) setRatio(nextRatio);
    if (next.shape !== undefined) setShape(nextShape);
    if (bitmap !== undefined) {
      const size = turnedSize(bitmap.width, bitmap.height, nextView.turn);
      setRegion(fullRegion(size, nextShape === "circle" ? 1 : RATIO_VALUES[nextRatio]));
    }
    dismiss();
  };

  const turn = (by: 1 | 3): void => {
    restart({ view: { ...view, turn: TURNS[(TURNS.indexOf(view.turn) + by) % 4] ?? 0 } });
  };

  const result = state.phase === "done" ? state.outputs : undefined;
  const stage = (picture: ReactNode): ReactNode =>
    file !== undefined && (
      <PhotoStage file={file.file} pixels={bitmap} onRemove={tray.onRemove}>
        {picture}
      </PhotoStage>
    );
  return (
    <div className={STAGE_COLUMNS.wrapper}>
      <div className={STAGE_COLUMNS.work}>
        <InputTray
          {...tray}
          stage={
            file !== undefined &&
            (shown === undefined ? (
              stage(<span className="py-24 text-header-muted">Drawing the preview…</span>)
            ) : (
              <RegionSelector
                label="Crop box"
                image={shown}
                preview={preview}
                region={region}
                ratio={lockedRatio}
                shape={shape}
                stage={stage}
                onChange={(next) => {
                  setRegion(next);
                  dismiss();
                }}
              />
            ))
          }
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
            runLabel="Crop image"
            canRun={file !== undefined && info !== undefined && shown !== undefined}
            onRun={() => {
              if (file === undefined) return;
              void run(
                "crop-image",
                { region, ...view, shape, output: outputOptions(output, location.search) },
                [file.file],
              );
            }}
            onCancel={reset}
            downloadLabel={`Download ${output.format.toUpperCase()}`}
            onDownload={() => {
              const [bytes] = result ?? [];
              if (file === undefined || bytes === undefined) return;
              downloadBytes(
                bytes,
                outputName(file.file.name, "cropped", output.format),
                IMAGE_MIME[output.format],
              );
            }}
            againLabel="Crop another image"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {shown !== undefined && (
          <>
            <RadioGroup
              legend="Shape"
              options={SHAPES}
              value={shape}
              ink="image"
              onChange={(value) => {
                restart({ shape: value });
              }}
            />
            {shape === "rectangle" && (
              <RadioGroup
                legend="Aspect ratio"
                options={RATIOS}
                value={ratio}
                ink="image"
                onChange={(value) => {
                  restart({ ratio: value });
                }}
              />
            )}
            <fieldset>
              <legend className={fieldLabel}>Rotate and flip</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => {
                    turn(3);
                  }}
                >
                  Turn left
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => {
                    turn(1);
                  }}
                >
                  Turn right
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  aria-pressed={view.flipHorizontal}
                  onClick={() => {
                    restart({ view: { ...view, flipHorizontal: !view.flipHorizontal } });
                  }}
                >
                  Flip across
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  aria-pressed={view.flipVertical}
                  onClick={() => {
                    restart({ view: { ...view, flipVertical: !view.flipVertical } });
                  }}
                >
                  Flip up and down
                </button>
                <button
                  type="button"
                  className={`${secondaryButton} col-span-2`}
                  onClick={() => {
                    restart({ view: UPRIGHT, ratio: "free", shape: "rectangle" });
                  }}
                >
                  Reset
                </button>
              </div>
            </fieldset>
            <OutputFormatPicker
              value={output}
              onChange={(value) => {
                setOutput(value);
                dismiss();
              }}
            />
          </>
        )}
      </SidePanel>
    </div>
  );
}
