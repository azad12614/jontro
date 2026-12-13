import type { FileInfo } from "@jontro/engine";
import ResizeWorker from "@jontro/engine/resize/worker?worker";
import { useRef, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  imageOutputNames,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { filesLossMessage } from "@/lib/pdf-text";
import {
  DEFAULT_RESIZE,
  MAX_PERCENT,
  MAX_SIDE,
  PRESETS,
  RESIZE_MODES,
  type ResizeForm,
  sizeOption,
} from "@/lib/resize";
import { wholeError } from "@/lib/whole-number";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

/**
 * Resize image (PRD tool 16, M3 step 5). By pixels, percent or a preset longest side, always keeping
 * the shape (D-102). One image or a batch. The format starts at the first image's own.
 */
export function ResizeTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [form, setForm] = useState<ResizeForm>(DEFAULT_RESIZE);
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new ResizeWorker());
  // Batches of added files are checked one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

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
        const info = await inspect("resize", file.file);
        if (info !== undefined) setFiles((list) => [...list, { ...file, info }]);
        setChecking((count) => count - 1);
      }
    });
  };

  /** A changed list or setting makes an old result stale. A run that is going stops. */
  const changed = (): void => {
    if (state.phase === "working") reset();
    else dismiss();
  };
  const update = (change: Partial<ResizeForm>): void => {
    setForm((current) => ({ ...current, ...change }));
    changed();
  };

  const size = sizeOption(form);
  const results = state.phase === "done" ? state.outputs : undefined;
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
        />
        <CopyLossNote
          message={filesLossMessage(
            files.map((file) => ({ name: file.file.name, losses: file.info.losses })),
          )}
        />
        <BeforeAfter
          files={files.map((file) => file.file)}
          results={results}
          resultType={IMAGE_MIME[output.format]}
        />
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel={count > 1 ? `Resize ${String(count)} images` : "Resize"}
            canRun={count > 0 && checking === 0 && size !== undefined}
            onRun={() => {
              if (size === undefined) return;
              void run(
                "resize",
                { size, output: outputOptions(output, location.search) },
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={
              count > 1
                ? `Download ZIP (${String(count)} images)`
                : `Download ${output.format.toUpperCase()}`
            }
            onDownload={() => {
              if (results === undefined) return;
              const names = imageOutputNames(
                files.map((file) => file.file.name),
                "resized",
                output.format,
              );
              const outputs = results.map((bytes, index) => ({
                name: names[index] ?? `image-${String(index + 1)}.${output.format}`,
                bytes,
              }));
              downloadFiles(outputs, IMAGE_MIME[output.format], "resized-images.zip");
            }}
            againLabel="Resize other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <RadioGroup
          legend="Resize by"
          options={RESIZE_MODES}
          value={form.mode}
          ink="image"
          onChange={(mode) => {
            update({ mode });
          }}
        />
        {form.mode === "pixels" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Width (px)"
                value={form.width}
                inputMode="numeric"
                placeholder="Auto"
                error={wholeError(form.width, MAX_SIDE)}
                onChange={(width) => {
                  update({ width });
                }}
              />
              <TextField
                label="Height (px)"
                value={form.height}
                inputMode="numeric"
                placeholder="Auto"
                error={wholeError(form.height, MAX_SIDE)}
                onChange={(height) => {
                  update({ height });
                }}
              />
            </div>
            <p className="text-[0.8125rem] text-muted">
              Leave one side blank and it follows the shape. With both, the image fits inside.
            </p>
          </>
        )}
        {form.mode === "percent" && (
          <TextField
            label="Percent (%)"
            value={form.percent}
            inputMode="numeric"
            error={wholeError(form.percent, MAX_PERCENT)}
            onChange={(percent) => {
              update({ percent });
            }}
          />
        )}
        {form.mode === "preset" && (
          <RadioGroup
            legend="Longest side"
            options={PRESETS}
            value={form.preset}
            ink="image"
            onChange={(preset) => {
              update({ preset });
            }}
          />
        )}
        <OutputFormatPicker
          value={output}
          onChange={(value) => {
            setOutput(value);
            changed();
          }}
        />
      </SidePanel>
    </div>
  );
}
