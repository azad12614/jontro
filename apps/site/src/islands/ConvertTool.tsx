import type { FileInfo } from "@jontro/engine";
import ConvertWorker from "@jontro/engine/convert/worker?worker";
import { useRef, useState } from "react";

import { BeforeAfter } from "@/islands/shell/BeforeAfter";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  IMAGE_MIME,
  imageOutputNames,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { filesLossMessage } from "@/lib/pdf-text";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

/**
 * Convert image (PRD tool 17, M3 step 4a). JPG, PNG, WebP, BMP or GIF in, JPG, PNG or WebP out, one
 * image or a batch. Each image is checked as it is added, so a PDF or a damaged file is refused at
 * once, and an animated one gets the first-frame note (D-037).
 */
export function ConvertTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new ConvertWorker());
  // Batches of added files are checked one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      reset();
      for (const file of batch) {
        const info = await inspect("convert", file.file);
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
            runLabel={count > 1 ? `Convert ${String(count)} images` : "Convert"}
            canRun={count > 0 && checking === 0}
            onRun={() => {
              void run(
                "convert",
                { output: outputOptions(output, location.search) },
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
                "converted",
                output.format,
              );
              const outputs = results.map((bytes, index) => ({
                name: names[index] ?? `image-${String(index + 1)}.${output.format}`,
                bytes,
              }));
              downloadFiles(outputs, IMAGE_MIME[output.format], "converted-images.zip");
            }}
            againLabel="Convert other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <OutputFormatPicker
          collapsed={false}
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
