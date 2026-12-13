import { drawFrame, type Frame, framedSize, outputName } from "@jontro/engine";
import ImageBorderWorker from "@jontro/engine/image-border/worker?worker";
import { useEffect, useId, useRef, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { INPUT_LIMITS } from "@/lib/limits";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { RunPanel } from "@/islands/shell/RunPanel";
import { fieldLabel } from "@/islands/shell/styles";
import { useSingleFile } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { frameLimits, startingFrame } from "@/lib/image-border";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { copyLossMessage } from "@/lib/pdf-text";

/** The preview's longest side: twice its 520px box, so it stays sharp on dense screens. */
const PREVIEW_SIDE = 1040;

/**
 * Border and rounded corners (PRD tool 24, M3 step 7). One image, a border outside it in one colour,
 * and round outer corners. The preview draws with the engine's own `drawFrame` (D-105).
 */
export function ImageBorderTool() {
  const [frame, setFrame] = useState<Frame>({ border: 0, colour: "#ffffff", radius: 0 });
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [bitmap, setBitmap] = useState<ImageBitmap>();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new ImageBorderWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "image-border",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
    onChoose: () => {
      setBitmap(undefined);
    },
  });
  const borderId = useId();
  const colourId = useId();
  const radiusId = useId();

  // The page decodes the image too, for the preview; the browser applies its EXIF orientation.
  useEffect(() => {
    if (file === undefined || info === undefined) return undefined;
    let live = true;
    void createImageBitmap(file.file).then(
      (decoded) => {
        if (!live) return;
        setBitmap(decoded);
        setFrame(startingFrame(decoded.width, decoded.height));
        setOutput((current) => ({ ...current, format: formatOf(file.file) }));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [file, info]);

  // The decoded image is freed when a new one replaces it, or when the page closes the tool.
  useEffect(() => () => bitmap?.close(), [bitmap]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const size = bitmap === undefined ? undefined : framedSize(bitmap.width, bitmap.height, frame);
  useEffect(() => {
    const target = canvas.current;
    if (bitmap === undefined || target === null) return;
    const size = framedSize(bitmap.width, bitmap.height, frame);
    const scale = Math.min(1, PREVIEW_SIDE / Math.max(size.width, size.height));
    // drawFrame takes the Worker's canvas type: draw off screen, then copy onto the page.
    const drawn = new OffscreenCanvas(
      Math.max(1, Math.round(size.width * scale)),
      Math.max(1, Math.round(size.height * scale)),
    );
    const context = drawn.getContext("2d");
    if (context === null) return;
    context.scale(scale, scale);
    drawFrame(context, bitmap, bitmap.width, bitmap.height, frame);
    target.width = drawn.width;
    target.height = drawn.height;
    target.getContext("2d")?.drawImage(drawn, 0, 0);
  }, [bitmap, frame]);

  const change = (next: Partial<Frame>): void => {
    setFrame((current) => ({ ...current, ...next }));
    dismiss();
  };

  const limits =
    bitmap === undefined ? undefined : frameLimits(bitmap.width, bitmap.height, frame.border);
  const result = state.phase === "done" ? state.outputs : undefined;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={info === undefined ? undefined : copyLossMessage(info.losses)} />
        {size !== undefined && (
          <figure className="flex flex-col gap-2">
            <figcaption className="text-[0.9375rem] text-muted">
              Preview · {size.width} × {size.height} px
            </figcaption>
            <div className="flex max-h-[520px] items-center justify-center border-2 border-line bg-sunk p-2">
              <canvas
                ref={canvas}
                role="img"
                aria-label="Preview with the border"
                className="max-h-[500px] max-w-full object-contain"
              />
            </div>
          </figure>
        )}
        {file !== undefined && result !== undefined && (
          <BeforeAfter
            files={[file.file]}
            results={result}
            resultType={IMAGE_MIME[output.format]}
          />
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {limits !== undefined && (
          <>
            <div>
              <label htmlFor={borderId} className={fieldLabel}>
                Border width {frame.border} px
              </label>
              <input
                id={borderId}
                type="range"
                min={0}
                max={limits.border}
                value={Math.min(frame.border, limits.border)}
                onChange={(event) => {
                  change({ border: Number(event.target.value) });
                }}
                className="mt-2 w-full accent-image"
              />
            </div>
            <div>
              <label htmlFor={colourId} className={fieldLabel}>
                Border colour
              </label>
              <input
                id={colourId}
                type="color"
                value={frame.colour}
                onChange={(event) => {
                  const colour = event.target.value;
                  if (/^#[0-9a-f]{6}$/i.test(colour)) change({ colour: `#${colour.slice(1)}` });
                }}
                className="mt-2 block h-11 w-20 cursor-pointer border-2 border-line bg-field"
              />
            </div>
            <div>
              <label htmlFor={radiusId} className={fieldLabel}>
                Corner radius {frame.radius} px
              </label>
              <input
                id={radiusId}
                type="range"
                min={0}
                max={limits.radius}
                value={Math.min(frame.radius, limits.radius)}
                onChange={(event) => {
                  change({ radius: Number(event.target.value) });
                }}
                className="mt-2 w-full accent-image"
              />
            </div>
            {frame.radius > 0 && output.format === "jpg" && (
              <p className="text-[0.8125rem] text-muted">
                JPG has no transparency, so the round corners get the background colour. Choose PNG
                or WebP for see-through corners.
              </p>
            )}
            <OutputFormatPicker
              value={output}
              onChange={(value) => {
                setOutput(value);
                dismiss();
              }}
            />
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Add border"
          canRun={file !== undefined && info !== undefined && bitmap !== undefined}
          onRun={() => {
            if (file === undefined || limits === undefined) return;
            const clamped = {
              ...frame,
              border: Math.min(frame.border, limits.border),
              radius: Math.min(frame.radius, limits.radius),
            };
            void run(
              "image-border",
              { frame: clamped, output: outputOptions(output, location.search) },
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
              outputName(file.file.name, "border", output.format),
              IMAGE_MIME[output.format],
            );
          }}
          againLabel="Frame another image"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
