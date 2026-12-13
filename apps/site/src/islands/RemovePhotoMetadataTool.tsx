import { type FileInfo, outputName, uniqueNames } from "@jontro/engine";
import RemovePhotoMetadataWorker from "@jontro/engine/remove-photo-metadata/worker?worker";
import { useRef, useState } from "react";

import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { ReportTable } from "@/islands/shell/ReportTable";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

/**
 * Remove photo metadata (PRD tool 19, D-104). Each image is read as it is added, and what it carries
 * is shown at once: GPS, camera, dates, notes. The run copies the image data as it is, so the pixels
 * do not change; the colour profile and the orientation stay.
 */
export function RemovePhotoMetadataTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const { state, run, inspect, reset, dismiss } = useToolRunner(
    () => new RemovePhotoMetadataWorker(),
  );
  // Batches of added files are checked one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      reset();
      for (const file of batch) {
        const info = await inspect("remove-photo-metadata", file.file);
        if (info !== undefined) setFiles((list) => [...list, { ...file, info }]);
        setChecking((count) => count - 1);
      }
    });
  };

  const results = state.phase === "done" ? state.outputs : undefined;
  const count = files.length;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={files}
          addLabel="Add images"
          accept="image/jpeg,image/png,image/webp"
          limits={INPUT_LIMITS.image}
          onAdd={add}
          onRemove={(id) => {
            setFiles((list) => list.filter((file) => file.id !== id));
            if (state.phase === "working") reset();
            else dismiss();
          }}
        />
        {results !== undefined && (
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            {count > 1 ? `Metadata removed from ${String(count)} images.` : "Metadata removed."} The
            pixels are unchanged, and the colour profile and orientation are kept.
          </p>
        )}
        {files.map((file) => (
          <ReportTable
            key={file.id}
            title={`Found in ${file.file.name}`}
            rows={file.info.hiddenData ?? []}
          />
        ))}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel={
              count > 1 ? `Remove metadata from ${String(count)} images` : "Remove metadata"
            }
            canRun={count > 0 && checking === 0}
            onRun={() => {
              void run(
                "remove-photo-metadata",
                {},
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={count > 1 ? `Download ZIP (${String(count)} images)` : "Download image"}
            onDownload={() => {
              if (results === undefined) return;
              const names = uniqueNames(files.map((file) => outputName(file.file.name, "clean")));
              const outputs = results.map((bytes, index) => ({
                name: names[index] ?? `image-${String(index + 1)}`,
                bytes,
              }));
              // One image downloads with its own type; several go in a ZIP.
              const type = files[0]?.file.type ?? "";
              downloadFiles(outputs, type, "clean-images.zip");
            }}
            againLabel="Clean other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      />
    </div>
  );
}
