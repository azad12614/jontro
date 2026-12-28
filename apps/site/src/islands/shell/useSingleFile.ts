import type { FileInfo } from "@jontro/engine/worker/protocol";
import { useState } from "react";

import { toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { type InputLimits, INPUT_LIMITS } from "@/lib/limits";
import { pageCountText } from "@/lib/pdf-text";

interface SingleFileOptions {
  readonly tool: string;
  readonly inspect: (tool: string, file: File) => Promise<FileInfo | undefined>;
  readonly reset: () => void;
  readonly onChoose?: () => void;
  readonly onInspected?: (info: FileInfo) => void;
}

/**
 * One file in the input tray, inspected as soon as it is added (D-067). A new file replaces it.
 * `onChoose` clears a tool's own settings for the new file; `onInspected` sets them from what the
 * inspect found. `addLabel`, `accept` and `limits` are the tray's button text, file types and limits.
 * `describe` turns what the inspect found into the file row's facts, for example "12 pages".
 */
export function useSingleFile({
  tool,
  inspect,
  reset,
  onChoose,
  onInspected,
  addLabel,
  accept,
  limits,
  describe,
}: SingleFileOptions & {
  readonly addLabel: string;
  readonly accept: string;
  readonly limits: InputLimits;
  readonly describe?: (info: FileInfo) => string;
}) {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    onChoose?.();
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not mark the new file ready.
    if (next !== undefined) {
      void inspect(tool, next.file).then((found) => {
        if (found === undefined) return;
        setInfo(found);
        onInspected?.(found);
      });
    }
  };

  /** The props of a one-file InputTray. */
  const tray = {
    files: file === undefined ? [] : [file],
    addLabel,
    accept,
    limits,
    multiple: false,
    describe: () => (info === undefined ? undefined : describe?.(info)),
    onAdd: (added: File[]) => {
      choose(toTrayFiles(added.slice(0, 1))[0]);
    },
    onRemove: () => {
      choose(undefined);
    },
  };

  return { file, info, choose, tray };
}

/** One PDF in the input tray (the PDF tools). Its row shows "N pages · size" (D-131). */
export function useSinglePdf(options: SingleFileOptions) {
  return useSingleFile({
    ...options,
    addLabel: "Add a PDF",
    accept: "application/pdf",
    limits: INPUT_LIMITS.pdf,
    describe: (info) => pageCountText(info.pageCount),
  });
}
