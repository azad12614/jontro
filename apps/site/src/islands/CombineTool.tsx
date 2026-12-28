import { canvasFits } from "@jontro/engine/image/canvas-limit";
import { combineLayout, type Align, type Arrangement } from "@jontro/engine/combine/layout";
import type { FileInfo } from "@jontro/engine/worker/protocol";
import { outputName } from "@jontro/engine/output/file-names";
import CombineWorker from "@jontro/engine/combine/worker?worker";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { CombinePreview } from "@/islands/CombinePreview";
import { ImageFigure } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { RadioGroup, type RadioOption } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { fieldLabel } from "@/islands/shell/styles";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { filesLossMessage } from "@/lib/pdf-text";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
  /** The upright size, as the browser decodes it (EXIF orientation applied). */
  readonly width: number;
  readonly height: number;
}

const ARRANGEMENTS: readonly RadioOption<Arrangement>[] = [
  { value: "vertical", label: "Vertical", hint: "One above the other" },
  { value: "horizontal", label: "Horizontal", hint: "Side by side" },
  { value: "grid", label: "Grid", hint: "Rows and columns" },
];
const ALIGN_LABELS: Record<"vertical" | "horizontal", Record<Align, string>> = {
  vertical: { start: "Left", centre: "Centre", end: "Right" },
  horizontal: { start: "Top", centre: "Middle", end: "Bottom" },
};
const ALIGNS: readonly Align[] = ["start", "centre", "end"];
/** The canvas check allocates a canvas: it waits until the layout stops changing. */
const FIT_CHECK_DELAY = 300;

/**
 * Combine and stitch (PRD tool 27, M3 step 7). Two or more images, in the tray's order, stacked or
 * in a grid, each at its own size (D-106). The output size shows as the layout changes; past the
 * browser's canvas limit the page warns, and the result is scaled down to fit (D-095).
 */
export function CombineTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [arrangement, setArrangement] = useState<Arrangement>("vertical");
  const [columns, setColumns] = useState(2);
  const [gap, setGap] = useState(0);
  const [align, setAlign] = useState<Align>("centre");
  const [background, setBackground] = useState<`#${string}`>("#ffffff");
  const [output, setOutput] = useState<ImageOutput>({ ...DEFAULT_OUTPUT, format: "png" });
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new CombineWorker());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const columnsId = useId();
  const gapId = useId();
  const backgroundId = useId();

  /** A changed list or setting makes an old result stale. A run that is going stops. */
  const changed = (): void => {
    if (state.phase === "working") reset();
    else dismiss();
  };

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    const [first] = batch;
    if (files.length === 0 && first !== undefined) {
      setOutput((current) => ({ ...current, format: formatOf(first.file) }));
    }
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      reset();
      for (const file of batch) {
        const info = await inspect("combine", file.file);
        // The engine accepted it, so the browser decodes it: only its size is kept here.
        const size = info === undefined ? undefined : await createImageBitmap(file.file);
        if (info !== undefined && size !== undefined) {
          const { width, height } = size;
          size.close();
          setFiles((list) => [...list, { ...file, info, width, height }]);
        }
        setChecking((count) => count - 1);
      }
    });
  };

  const move = (id: number, by: -1 | 1): void => {
    setFiles((list) => {
      const from = list.findIndex((file) => file.id === id);
      const to = from + by;
      const moving = list[from];
      if (moving === undefined || to < 0 || to >= list.length) return list;
      const next = list.filter((file) => file.id !== id);
      next.splice(to, 0, moving);
      return next;
    });
    changed();
  };

  const layout = { arrangement, columns, gap, align };
  const placed = files.length > 0 ? combineLayout(files, layout) : undefined;
  const width = placed?.width ?? 0;
  const height = placed?.height ?? 0;

  const [fits, setFits] = useState(true);
  useEffect(() => {
    if (width === 0 || height === 0) return undefined;
    const timer = setTimeout(() => {
      setFits(canvasFits(width, height));
    }, FIT_CHECK_DELAY);
    return () => {
      clearTimeout(timer);
    };
  }, [width, height]);

  const [result] = state.phase === "done" ? state.outputs : [];
  // One Blob per result: the figure decodes again whenever it gets a new one.
  const resultBlob = useMemo(
    () => (result === undefined ? undefined : new Blob([result])),
    [result],
  );
  const count = files.length;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={files}
          addLabel="Add images"
          accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
          limits={INPUT_LIMITS.image}
          onAdd={add}
          onRemove={(id) => {
            setFiles((list) => list.filter((file) => file.id !== id));
            changed();
          }}
          onMove={move}
        />
        <CopyLossNote
          message={filesLossMessage(
            files.map((file) => ({ name: file.file.name, losses: file.info.losses })),
          )}
        />
        {placed !== undefined && (
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            Output size: {width} × {height} px.
            {!fits &&
              " That is bigger than this browser can draw, so Combine scales the whole image down to fit."}
          </p>
        )}
        {placed !== undefined && files.length > 1 && resultBlob === undefined && (
          <CombinePreview images={files} layout={placed} background={background} />
        )}
        {resultBlob !== undefined && (
          <ImageFigure
            title="Result"
            blob={resultBlob}
            {...(fits ? {} : { note: "scaled down to fit" })}
          />
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel={`Combine ${String(count)} images`}
            canRun={count >= 2 && checking === 0}
            onRun={() => {
              void run(
                "combine",
                {
                  layout,
                  background,
                  output: outputOptions({ ...output, background }, location.search),
                },
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={`Download ${output.format.toUpperCase()}`}
            onDownload={() => {
              const [first] = files;
              if (result === undefined || first === undefined) return;
              downloadBytes(
                result,
                outputName(first.file.name, "combined", output.format),
                IMAGE_MIME[output.format],
              );
            }}
            againLabel="Combine other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <RadioGroup
          legend="Layout"
          options={ARRANGEMENTS}
          value={arrangement}
          ink="image"
          onChange={(value) => {
            setArrangement(value);
            changed();
          }}
        />
        {arrangement === "grid" ? (
          <div>
            <label htmlFor={columnsId} className={fieldLabel}>
              Columns {columns}
            </label>
            <input
              id={columnsId}
              type="range"
              min={2}
              max={10}
              value={columns}
              onChange={(event) => {
                setColumns(Number(event.target.value));
                changed();
              }}
              className="mt-2 h-11 w-full accent-image"
            />
          </div>
        ) : (
          <RadioGroup
            legend="Align"
            options={ALIGNS.map((value) => ({ value, label: ALIGN_LABELS[arrangement][value] }))}
            value={align}
            ink="image"
            onChange={(value) => {
              setAlign(value);
              changed();
            }}
          />
        )}
        <div>
          <label htmlFor={gapId} className={fieldLabel}>
            Gap {gap} px
          </label>
          <input
            id={gapId}
            type="range"
            min={0}
            max={200}
            value={gap}
            onChange={(event) => {
              setGap(Number(event.target.value));
              changed();
            }}
            className="mt-2 h-11 w-full accent-image"
          />
        </div>
        <div>
          <label htmlFor={backgroundId} className={fieldLabel}>
            Background colour
          </label>
          <input
            id={backgroundId}
            type="color"
            value={background}
            onChange={(event) => {
              const colour = event.target.value;
              if (/^#[0-9a-f]{6}$/i.test(colour)) setBackground(`#${colour.slice(1)}`);
              changed();
            }}
            className="mt-2 block h-11 w-20 cursor-pointer border-2 border-line bg-field"
          />
        </div>
        <OutputFormatPicker
          value={output}
          showBackground={false}
          onChange={(value) => {
            setOutput(value);
            changed();
          }}
        />
      </SidePanel>
    </div>
  );
}
