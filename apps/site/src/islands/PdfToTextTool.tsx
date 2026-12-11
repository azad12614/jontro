import PdfToTextWorker from "@jontro/engine/pdf-to-text/worker?worker";
import { useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import { joinPageTexts, parsePageTexts, scannedMessage } from "@/lib/pdf-text";

const BROKEN_RESULT = "Something went wrong inside the tool. Reload the page and try again.";

/**
 * PDF to text (PRD tool 11, D-074): run, then the text in a scroll box with Copy and a TXT
 * download. Pages that look scanned are named in a Note; when every page does, nothing downloads.
 */
export function PdfToTextTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState<string | undefined>(undefined);
  const textId = useId();
  const { state, run, inspect, reset } = useToolRunner(() => new PdfToTextWorker());

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setReady(false);
    setCopied(undefined);
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not mark the new file ready.
    if (next !== undefined) {
      void inspect("pdf-to-text", next.file).then((found) => {
        if (found !== undefined) setReady(true);
      });
    }
  };

  const [output] = state.phase === "done" ? state.outputs : [];
  const pages = output === undefined ? undefined : parsePageTexts(output);
  const text = pages === undefined ? "" : joinPageTexts(pages);
  const allScanned = pages?.every((page) => page.scanned) === true;
  const note =
    output !== undefined && pages === undefined
      ? BROKEN_RESULT
      : pages === undefined
        ? undefined
        : scannedMessage(pages);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={file === undefined ? [] : [file]}
          addLabel="Add a PDF"
          accept="application/pdf"
          multiple={false}
          onAdd={(added) => {
            choose(toTrayFiles(added.slice(0, 1))[0]);
          }}
          onRemove={() => {
            choose(undefined);
          }}
        />
        <CopyLossNote message={note} />
        {pages !== undefined && !allScanned && (
          <div>
            <div className="flex items-end justify-between gap-3">
              <label
                htmlFor={textId}
                className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase"
              >
                Text
              </label>
              <span className="flex items-center gap-3">
                <span aria-live="polite" className="text-sm text-muted">
                  {copied}
                </span>
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => {
                    navigator.clipboard.writeText(text).then(
                      () => {
                        setCopied("Copied");
                      },
                      () => {
                        setCopied("Copy did not work. Select the text and copy it.");
                      },
                    );
                  }}
                >
                  Copy text
                </button>
              </span>
            </div>
            <textarea
              id={textId}
              readOnly
              value={text}
              className="mt-2 block h-[480px] w-full resize-y overflow-y-auto border-2 border-field bg-sunk p-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
          </div>
        )}
      </div>
      <div className="flex-[1_1_300px]">
        <RunPanel
          state={state}
          runLabel="Get text"
          canRun={file !== undefined && ready}
          onRun={() => {
            setCopied(undefined);
            if (file !== undefined) void run("pdf-to-text", undefined, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download TXT"
          canDownload={pages !== undefined && !allScanned}
          onDownload={() => {
            if (file === undefined) return;
            const name = file.file.name.replace(/\.pdf$/i, "") + ".txt";
            downloadBytes(new TextEncoder().encode(text), name, "text/plain;charset=utf-8");
          }}
          againLabel="Get text from another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
