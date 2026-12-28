import type { FileInfo } from "@jontro/engine/worker/protocol";
import MergeWorker from "@jontro/engine/merge/worker?worker";
import { useRef, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { filesLossMessage, pageCountText, pdfFileName } from "@/lib/pdf-text";
import { INPUT_LIMITS } from "@/lib/limits";

const DEFAULT_NAME = "merged.pdf";

interface MergeFile extends TrayFile {
  readonly info: FileInfo;
}

/**
 * Merge PDF (PRD tool 1). Each PDF is inspected as it is added (D-067): a protected or broken one
 * never enters the list and the Error panel names it. The list order is the page order.
 */
export function MergeTool() {
  const [files, setFiles] = useState<readonly MergeFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [name, setName] = useState(DEFAULT_NAME);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new MergeWorker());
  // Batches of added files are inspected one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      // The list changes, so an earlier result or error no longer applies.
      reset();
      for (const file of batch) {
        const info = await inspect("merge-pdf", file.file);
        if (info !== undefined) setFiles((list) => [...list, { ...file, info }]);
        setChecking((count) => count - 1);
      }
    });
  };

  /** A changed list makes an old result stale. A merge that is running stops. */
  const changed = (): void => {
    if (state.phase === "working") reset();
    else dismiss();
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

  const pages = files.reduce((sum, file) => sum + file.info.pageCount, 0);
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={files}
          addLabel="Add PDFs"
          accept="application/pdf"
          limits={INPUT_LIMITS.pdf}
          onAdd={add}
          onRemove={(id) => {
            setFiles((list) => list.filter((file) => file.id !== id));
            changed();
          }}
          onMove={move}
          describe={(id) => {
            const count = files.find((file) => file.id === id)?.info.pageCount;
            return count === undefined ? undefined : pageCountText(count);
          }}
        />
        <CopyLossNote
          message={filesLossMessage(
            files.map((file) => ({ name: file.file.name, losses: file.info.losses })),
          )}
        />
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel={files.length < 2 ? "Merge PDFs" : `Merge ${String(files.length)} PDFs`}
            canRun={files.length >= 2 && checking === 0}
            onRun={() => {
              void run(
                "merge-pdf",
                undefined,
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={`Download PDF (${pageCountText(pages)})`}
            onDownload={() => {
              downloadPdf(state, pdfFileName(name, DEFAULT_NAME));
            }}
            againLabel="Merge other PDFs"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <TextField label="Output file name" value={name} onChange={setName} />
      </SidePanel>
    </div>
  );
}
