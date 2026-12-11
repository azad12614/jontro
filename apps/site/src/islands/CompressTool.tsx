import { type CopyLoss, outputName } from "@jontro/engine";
import CompressWorker from "@jontro/engine/compress/worker?worker";
import { useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { compressResult } from "@/lib/compress";
import { downloadBytes } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";

const LEVELS = [
  { value: "less", label: "Less compression (200 DPI, better pictures)" },
  { value: "recommended", label: "Recommended (150 DPI)" },
  { value: "extreme", label: "Extreme (100 DPI, smallest file)" },
] as const;

type Level = (typeof LEVELS)[number]["value"];

/**
 * Compress PDF (PRD tool 10, D-084): JPEG pictures get fewer pixels and a lower quality. The file
 * is kept unchanged when the cut is under 5%.
 */
export function CompressTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [losses, setLosses] = useState<readonly CopyLoss[] | undefined>(undefined);
  const [level, setLevel] = useState<Level>("recommended");
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new CompressWorker());

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setLosses(undefined);
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not mark the new file ready.
    if (next !== undefined) {
      void inspect("compress-pdf", next.file).then((found) => {
        if (found !== undefined) setLosses(found.losses);
      });
    }
  };

  const [output] = state.phase === "done" ? state.outputs : [];
  const smaller = output !== undefined && file !== undefined && output.byteLength < file.file.size;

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
        <CopyLossNote message={losses === undefined ? undefined : copyLossMessage(losses)} />
        {output !== undefined && file !== undefined && (
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            {compressResult(file.file.size, output.byteLength)}
          </p>
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {losses !== undefined && (
          <RadioGroup
            legend="Compression"
            options={LEVELS}
            value={level}
            onChange={(value) => {
              setLevel(value);
              dismiss();
            }}
          />
        )}
        <RunPanel
          state={state}
          runLabel="Compress PDF"
          canRun={file !== undefined && losses !== undefined}
          onRun={() => {
            if (file !== undefined) void run("compress-pdf", { level }, [file.file]);
          }}
          onCancel={reset}
          downloadLabel="Download PDF"
          canDownload={smaller}
          onDownload={() => {
            if (output !== undefined && file !== undefined) {
              downloadBytes(output, outputName(file.file.name, "compressed"), "application/pdf");
            }
          }}
          againLabel="Compress another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
