import { NO_FILTERS } from "@jontro/engine/filters/pixels";
import type { FilterSettings } from "@jontro/engine/filters/pixels";
import { outputName } from "@jontro/engine/output/file-names";
import FiltersWorker from "@jontro/engine/filters/worker?worker";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { INPUT_LIMITS } from "@/lib/limits";
import { imageSize } from "@/lib/preview-bitmap";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { PhotoStage, STAGE_COLUMNS } from "@/islands/shell/PhotoStage";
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

type Toggle = "grayscale" | "sepia" | "invert";
type Level = "brightness" | "contrast" | "saturation";

const TOGGLES: readonly { readonly key: Toggle; readonly label: string }[] = [
  { key: "grayscale", label: "Grayscale" },
  { key: "sepia", label: "Sepia" },
  { key: "invert", label: "Invert" },
];
const LEVELS: readonly { readonly key: Level; readonly label: string }[] = [
  { key: "brightness", label: "Brightness" },
  { key: "contrast", label: "Contrast" },
  { key: "saturation", label: "Saturation" },
];
/** How long to wait before asking again when the Worker was busy with a run. */
const RETRY_DELAY = 150;

/**
 * Filters (PRD tool 22, M3 step 8): the six of D-092. The live preview is drawn in the Worker on a
 * small copy, by the same code as Run (D-093). Only the newest settings are drawn: while one preview
 * is being drawn, later changes wait, and only the last of them is sent.
 */
export function FiltersTool() {
  const [settings, setSettings] = useState<FilterSettings>(NO_FILTERS);
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [image, setImage] = useState<ImageBitmap>();
  const [pixels, setPixels] = useState<{ width: number; height: number }>();
  const { state, run, inspect, preview, reset, dismiss } = useToolRunner(() => new FiltersWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "filters",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
    onChoose: () => {
      setSettings(NO_FILTERS);
      setImage(undefined);
    },
  });
  useEffect(() => {
    if (file === undefined) return undefined;
    setOutput((current) => ({ ...current, format: formatOf(file.file) }));
    // The Photo Stage header names the image's own size.
    let live = true;
    void imageSize(file.file).then(
      (size) => {
        if (live) setPixels(size);
      },
      () => undefined,
    );
    return () => {
      live = false;
      setPixels(undefined);
    };
  }, [file]);
  const levelIds = useId();

  // One preview in flight; the newest settings wait in `next`.
  const next = useRef<FilterSettings | undefined>(undefined);
  const drawing = useRef(false);
  useEffect(() => {
    if (file === undefined || info === undefined) return;
    next.current = settings;
    if (drawing.current) return;
    drawing.current = true;
    void (async () => {
      while (next.current !== undefined) {
        const wanted = next.current;
        next.current = undefined;
        const drawn = await preview("filters", file.file, { settings: wanted });
        if (drawn === "retry") {
          next.current ??= wanted;
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        } else if (drawn !== undefined) {
          setImage((old) => {
            old?.close();
            return drawn;
          });
        }
      }
      drawing.current = false;
    })();
  }, [file, info, settings, preview]);

  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (image === undefined || target === null) return;
    target.width = image.width;
    target.height = image.height;
    target.getContext("2d")?.drawImage(image, 0, 0);
  }, [image]);

  const change = (update: Partial<FilterSettings>): void => {
    setSettings((current) => ({ ...current, ...update }));
    dismiss();
  };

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
            image === undefined ? (
              <span className="py-24 text-header-muted">Drawing the preview…</span>
            ) : (
              <canvas
                ref={canvas}
                role="img"
                aria-label="Preview with the filters"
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
            runLabel="Apply filters"
            canRun={file !== undefined && info !== undefined}
            onRun={() => {
              if (file === undefined) return;
              void run("filters", { settings, output: outputOptions(output, location.search) }, [
                file.file,
              ]);
            }}
            onCancel={reset}
            downloadLabel={`Download ${output.format.toUpperCase()}`}
            onDownload={() => {
              const [bytes] = result ?? [];
              if (file === undefined || bytes === undefined) return;
              downloadBytes(
                bytes,
                outputName(file.file.name, "filtered", output.format),
                IMAGE_MIME[output.format],
              );
            }}
            againLabel="Filter another image"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {info !== undefined && (
          <>
            <fieldset>
              <legend className={fieldLabel}>Effects</legend>
              <div className="mt-2 flex flex-col gap-1">
                {TOGGLES.map(({ key, label }) => (
                  <label key={key} className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={settings[key]}
                      onChange={(event) => {
                        change({ [key]: event.target.checked });
                      }}
                      className="size-5 accent-image"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            {LEVELS.map(({ key, label }) => (
              <div key={key}>
                <label htmlFor={`${levelIds}-${key}`} className={fieldLabel}>
                  {label} {settings[key] > 0 ? `+${String(settings[key])}` : settings[key]}
                </label>
                <input
                  id={`${levelIds}-${key}`}
                  type="range"
                  min={-100}
                  max={100}
                  value={settings[key]}
                  onChange={(event) => {
                    change({ [key]: Number(event.target.value) });
                  }}
                  className="mt-2 h-11 w-full accent-image"
                />
              </div>
            ))}
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                change(NO_FILTERS);
              }}
            >
              Reset filters
            </button>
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
