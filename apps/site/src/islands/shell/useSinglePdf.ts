import type { FileInfo } from "@jontro/engine";
import { useState } from "react";

import { toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";

/**
 * One PDF in the input tray, inspected as soon as it is added (D-067). `onChoose` clears a tool's
 * own settings for the new file; `onInspected` sets them from what the inspect found.
 */
export function useSinglePdf({
  tool,
  inspect,
  reset,
  onChoose,
  onInspected,
}: {
  readonly tool: string;
  readonly inspect: (tool: string, file: File) => Promise<FileInfo | undefined>;
  readonly reset: () => void;
  readonly onChoose?: () => void;
  readonly onInspected?: (info: FileInfo) => void;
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

  /** The props of a one-PDF InputTray. */
  const tray = {
    files: file === undefined ? [] : [file],
    addLabel: "Add a PDF",
    accept: "application/pdf",
    multiple: false,
    onAdd: (added: File[]) => {
      choose(toTrayFiles(added.slice(0, 1))[0]);
    },
    onRemove: () => {
      choose(undefined);
    },
  };

  return { file, info, choose, tray };
}
