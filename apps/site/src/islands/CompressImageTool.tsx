import type { FileInfo } from "@jontro/engine";
import CompressImageWorker from "@jontro/engine/compress-image/worker?worker";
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
import {
  COMPRESS_GOALS,
  type CompressGoal,
  compressNames,
  compressSummary,
  goalOption,
  MAX_TARGET_KB,
} from "@/lib/compress-image";
import { downloadFiles } from "@/lib/download";
import { formatOf, IMAGE_MIME, type ImageOutput, outputOptions } from "@/lib/image-output";
import { filesLossMessage } from "@/lib/pdf-text";
import { wholeError } from "@/lib/whole-number";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

/** Quality 75: a clear cut on most photos, still clean to the eye (D-103). */
const COMPRESS_OUTPUT: ImageOutput = { format: "jpg", quality: 75, background: "#ffffff" };

/**
 * Compress image (PRD tool 15, M3 step 5). A quality, or a target size the search reaches by quality
 * first and then by pixel size (D-091). The format starts at the first image's own (D-103). An image
 * that cannot get smaller comes back unchanged (D-037).
 */
export function CompressImageTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [goal, setGoal] = useState<CompressGoal>("quality");
  const [targetKb, setTargetKb] = useState("100");
  const [output, setOutput] = useState<ImageOutput>(COMPRESS_OUTPUT);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new CompressImageWorker());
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
        const info = await inspect("compress-image", file.file);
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

  const goalValue = goalOption(goal, targetKb);
  const results = state.phase === "done" ? state.outputs : undefined;
  const named = files.map((file, index) => ({
    name: file.file.name,
    size: { before: file.file.size, after: results?.[index]?.byteLength ?? file.file.size },
  }));
  const sizes = named.map((file) => file.size);
  const anySmaller = sizes.some((size) => size.after < size.before);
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
        {results !== undefined && (
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            {compressSummary(sizes, goalValue?.by === "size" ? goalValue.bytes : undefined)}
          </p>
        )}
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
            runLabel={count > 1 ? `Compress ${String(count)} images` : "Compress"}
            canRun={count > 0 && checking === 0 && goalValue !== undefined}
            onRun={() => {
              if (goalValue === undefined) return;
              void run(
                "compress-image",
                { goal: goalValue, output: outputOptions(output, location.search) },
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={
              count > 1
                ? `Download ZIP (${String(count)} images)`
                : `Download ${output.format.toUpperCase()}`
            }
            canDownload={anySmaller}
            onDownload={() => {
              if (results === undefined) return;
              const names = compressNames(named, output.format);
              const outputs = results.map((bytes, index) => ({
                name: names[index] ?? `image-${String(index + 1)}.${output.format}`,
                bytes,
              }));
              downloadFiles(outputs, IMAGE_MIME[output.format], "compressed-images.zip");
            }}
            againLabel="Compress other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <RadioGroup
          legend="Goal"
          options={COMPRESS_GOALS}
          value={goal}
          ink="image"
          onChange={(value) => {
            setGoal(value);
            changed();
          }}
        />
        {goal === "size" && (
          <>
            <TextField
              label="Target size (KB)"
              value={targetKb}
              inputMode="numeric"
              error={wholeError(targetKb, MAX_TARGET_KB)}
              onChange={(value) => {
                setTargetKb(value);
                changed();
              }}
            />
            <p className="text-[0.8125rem] text-muted">
              Each image is made to fit. The quality goes down first, but not past half; then the
              pixel size goes down. The quality below is the highest it tries.
            </p>
          </>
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
