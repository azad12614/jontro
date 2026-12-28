import type { FileInfo } from "@jontro/engine/worker/protocol";
import ImageToPdfWorker from "@jontro/engine/image-to-pdf/worker?worker";
import { useRef, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { TextField } from "@/islands/shell/TextField";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { filesLossMessage, pageCountText, pdfFileName } from "@/lib/pdf-text";
import { INPUT_LIMITS } from "@/lib/limits";

type PageSize = "image" | "a4" | "letter";
type Margin = "none" | "small" | "large";

const PAGE_SIZES: readonly { readonly value: PageSize; readonly label: string }[] = [
  { value: "image", label: "Same as image" },
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

const MARGINS: readonly { readonly value: Margin; readonly label: string }[] = [
  { value: "none", label: "None" },
  { value: "small", label: "Small · 10 mm" },
  { value: "large", label: "Large · 25 mm" },
];

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

/**
 * Image to PDF (PRD tool 4, D-076). Each image is checked as it is added, as in merge; the list
 * order is the page order. One page per image, fitted inside the margins and never cropped.
 */
export function ImageToPdfTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [pageSize, setPageSize] = useState<PageSize>("image");
  const [margin, setMargin] = useState<Margin>("none");
  const [name, setName] = useState("");
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new ImageToPdfWorker());
  // Batches of added files are checked one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      reset();
      for (const file of batch) {
        const info = await inspect("image-to-pdf", file.file);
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

  const [first] = files;
  // Empty field: one image keeps its own name, several are "images.pdf".
  const defaultName =
    files.length === 1 && first !== undefined
      ? first.file.name.replace(/\.[^.]*$/, "") + ".pdf"
      : "images.pdf";
  const pages = pageCountText(files.length);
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
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Make PDF"
            canRun={files.length > 0 && checking === 0}
            onRun={() => {
              void run(
                "image-to-pdf",
                { pageSize, margin },
                files.map((file) => file.file),
              );
            }}
            onCancel={reset}
            downloadLabel={`Download PDF (${pages})`}
            onDownload={() => {
              downloadPdf(state, pdfFileName(name, defaultName));
            }}
            againLabel="Make a PDF from other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <TextField
          label="Output file name"
          value={name}
          placeholder={defaultName}
          onChange={setName}
        />
        <RadioGroup
          legend="Page size"
          options={PAGE_SIZES}
          value={pageSize}
          onChange={(value) => {
            setPageSize(value);
            changed();
          }}
        />
        <RadioGroup
          legend="Margin"
          options={MARGINS}
          value={margin}
          onChange={(value) => {
            setMargin(value);
            changed();
          }}
        />
      </SidePanel>
    </div>
  );
}
