import { applyEffect } from "@jontro/engine/blur/pixels";
import { outputName } from "@jontro/engine/output/file-names";
import BlurWorker from "@jontro/engine/blur/worker?worker";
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
import { useSingleFile } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { boxName, EFFECTS, type EffectBox, previewBox, startRegion } from "@/lib/blur";
import { downloadBytes } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { copyLossMessage } from "@/lib/pdf-text";
import type { Region } from "@/lib/region";

/** The preview's longest side, enough to stay sharp on dense screens. */
const PREVIEW_SIDE = 1040;
const REDRAW_AFTER_MS = 80;

/** The image drawn small for the region selector. */
function drawPreview(bitmap: ImageBitmap): ImageBitmap | undefined {
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.transferToImageBitmap();
}

/** The preview with every box's effect on it; `scale` is the preview's size over the image's. */
function drawEffects(
  preview: ImageBitmap,
  scale: number,
  boxes: readonly EffectBox[],
): ImageBitmap | undefined {
  const canvas = new OffscreenCanvas(preview.width, preview.height);
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  context.drawImage(preview, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (const box of boxes) {
    applyEffect(pixels, previewBox(box.region, scale, canvas), box.effect, box.region, scale);
  }
  context.putImageData(pixels, 0, 0);
  return canvas.transferToImageBitmap();
}

/**
 * Blur and pixelate (PRD tool 21, M3 step 8). Boxes on one image, each with its own effect: blur,
 * pixelate or a black box (D-108). The selected box moves and resizes with the region selector
 * (D-094); the others show as outlines, and a click selects one.
 */
export function BlurTool() {
  const [boxes, setBoxes] = useState<readonly EffectBox[]>([]);
  const [selected, setSelected] = useState(0);
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [preview, setPreview] = useState<ImageBitmap>();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new BlurWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "blur-image",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
    onChoose: () => {
      setBoxes([]);
      setSize(undefined);
      setPreview(undefined);
    },
  });

  // The page decodes the image too, for the preview; the browser applies its EXIF orientation.
  useEffect(() => {
    if (file === undefined || info === undefined) return undefined;
    let live = true;
    void createImageBitmap(file.file).then(
      (decoded) => {
        if (live) {
          const image = { width: decoded.width, height: decoded.height };
          setSize(image);
          setPreview(drawPreview(decoded));
          setBoxes([{ region: startRegion(image, 0), effect: "blur" }]);
          setSelected(0);
          setOutput((current) => ({ ...current, format: formatOf(file.file) }));
        }
        decoded.close();
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [file, info]);

  // The preview is freed when a new one replaces it, or when the page closes the tool.
  useEffect(() => () => preview?.close(), [preview]);

  // Each box shows its effect live (D-128), drawn by the engine's own effect code on the preview.
  // It runs on the main thread, so it waits for the boxes to rest: a redraw on every pointer move
  // of a large box freezes the page.
  const [withEffects, setWithEffects] = useState<ImageBitmap>();
  useEffect(() => {
    if (preview === undefined || size === undefined) {
      setWithEffects(undefined);
      return undefined;
    }
    const timer = setTimeout(() => {
      setWithEffects(drawEffects(preview, preview.width / size.width, boxes));
    }, REDRAW_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [preview, size, boxes]);
  // Freed when a new drawing replaces it, never while it is still the one shown.
  useEffect(() => () => withEffects?.close(), [withEffects]);

  const current = boxes[selected];
  const update = (change: { region?: Region; effect?: EffectBox["effect"] }): void => {
    setBoxes((list) =>
      list.map((box, index) => (index === selected ? { ...box, ...change } : box)),
    );
    dismiss();
  };

  const result = state.phase === "done" ? state.outputs : undefined;
  const stage = (picture: ReactNode): ReactNode =>
    file !== undefined && (
      <PhotoStage file={file.file} pixels={size} onRemove={tray.onRemove}>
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
            (size === undefined || current === undefined ? (
              stage(<span className="py-24 text-header-muted">Drawing the preview…</span>)
            ) : (
              <RegionSelector
                label={boxName(selected, current.effect)}
                image={size}
                preview={withEffects}
                stage={stage}
                region={current.region}
                ratio={undefined}
                shape="rectangle"
                shade={false}
                others={boxes.flatMap((box, index) =>
                  index === selected
                    ? []
                    : [{ region: box.region, name: boxName(index, box.effect) }],
                )}
                onSelect={(index) => {
                  // `others` leaves the selected box out: indexes after it are one lower.
                  setSelected(index < selected ? index : index + 1);
                }}
                onChange={(region) => {
                  update({ region });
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
            runLabel={boxes.length > 1 ? `Apply ${String(boxes.length)} boxes` : "Apply"}
            canRun={file !== undefined && info !== undefined && boxes.length > 0}
            onRun={() => {
              if (file === undefined) return;
              void run(
                "blur-image",
                {
                  boxes: boxes.map(({ region, effect }) => ({ ...region, effect })),
                  output: outputOptions(output, location.search),
                },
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
                outputName(file.file.name, "blurred", output.format),
                IMAGE_MIME[output.format],
              );
            }}
            againLabel="Blur another image"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {size !== undefined && current !== undefined && (
          <>
            <RadioGroup
              legend={`Effect for box ${String(selected + 1)}`}
              options={EFFECTS}
              value={current.effect}
              ink="image"
              onChange={(effect) => {
                update({ effect });
              }}
            />
            <p className="text-[0.8125rem] text-muted">
              For numbers and text, a black box is the safest: blur and pixelate can sometimes be
              guessed back.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={secondaryButton}
                onClick={() => {
                  setBoxes((list) => [
                    ...list,
                    { region: startRegion(size, list.length), effect: current.effect },
                  ]);
                  setSelected(boxes.length);
                  dismiss();
                }}
              >
                Add box
              </button>
              <button
                type="button"
                className={secondaryButton}
                disabled={boxes.length < 2}
                onClick={() => {
                  setBoxes((list) => list.filter((_, index) => index !== selected));
                  setSelected((index) => Math.max(0, index - 1));
                  dismiss();
                }}
              >
                Delete box {selected + 1}
              </button>
            </div>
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
