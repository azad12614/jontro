import type { FileInfo } from "@jontro/engine";
import MergeWorker from "@jontro/engine/merge/worker?worker";
import { useId, useRef, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { filesLossMessage, pdfFileName } from "@/lib/pdf-text";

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
  const nameId = useId();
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
          onAdd={add}
          onRemove={(id) => {
            setFiles((list) => list.filter((file) => file.id !== id));
            changed();
          }}
          onMove={move}
          describe={(id) => {
            const count = files.find((file) => file.id === id)?.info.pageCount;
            return count === undefined
              ? undefined
              : `${String(count)} ${count === 1 ? "page" : "pages"}`;
          }}
        />
        <CopyLossNote
          message={filesLossMessage(
            files.map((file) => ({ name: file.file.name, losses: file.info.losses })),
          )}
        />
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        <div>
          <label
            htmlFor={nameId}
            className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase"
          >
            Output file name
          </label>
          <input
            id={nameId}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            autoComplete="off"
            className="mt-2 h-11 w-full border-2 border-field bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
        </div>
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
          downloadLabel={`Download PDF (${String(pages)} pages)`}
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined) {
              downloadBytes(output, pdfFileName(name, DEFAULT_NAME), "application/pdf");
            }
          }}
          againLabel="Merge other PDFs"
          onAgain={() => {
            setFiles([]);
            reset();
          }}
        />
      </div>
    </div>
  );
}
