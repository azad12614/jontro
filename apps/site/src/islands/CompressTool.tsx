import { outputName } from "@jontro/engine/output/file-names";
import CompressWorker from "@jontro/engine/compress/worker?worker";
import { useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { compressResult } from "@/lib/compress";
import {
  COMPRESS_PDF_GOALS,
  MAX_TARGET_KB,
  targetBytes,
  type CompressGoal,
} from "@/lib/compress-pdf";
import { downloadBytes } from "@/lib/download";
import { wholeError } from "@/lib/whole-number";
import { copyLossMessage } from "@/lib/pdf-text";

const LEVELS = [
  { value: "low", label: "Low · 72 DPI", hint: "Smallest file" },
  { value: "medium", label: "Medium · 150 DPI" },
  { value: "high", label: "High · 220 DPI", hint: "Best pictures" },
] as const;

type Level = (typeof LEVELS)[number]["value"];

/**
 * Compress PDF (PRD tool 10, D-084): scans shrink by re-encoding their JPEG pictures; text and
 * screenshot PDFs shrink with a lossless pass. The file is kept unchanged when the cut is under 5%.
 * "Convert pictures to grayscale" re-encodes every picture in gray. "Strong mode" renders every
 * page to a picture and rebuilds the PDF, so text and links are no longer selectable (TECH.md step 5).
 * Quality uses Low, Medium or High. Target size searches the preset's quality, or its DPI in strong
 * mode, for a file that fits (step 6).
 */
export function CompressTool() {
  const [level, setLevel] = useState<Level>("medium");
  const [goal, setGoal] = useState<CompressGoal>("quality");
  const [targetKb, setTargetKb] = useState("200");
  const [grayscale, setGrayscale] = useState(false);
  const [strong, setStrong] = useState(false);
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new CompressWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "compress-pdf",
    inspect,
    reset,
  });
  const losses = info?.losses;
  const target = goal === "size" ? targetBytes(targetKb) : undefined;
  const options =
    target === undefined
      ? { level, grayscale, strong }
      : { level, grayscale, strong, targetBytes: target };
  const canRun =
    file !== undefined && losses !== undefined && (goal === "quality" || target !== undefined);

  const [output] = state.phase === "done" ? state.outputs : [];
  const smaller = output !== undefined && file !== undefined && output.byteLength < file.file.size;

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={losses === undefined ? undefined : copyLossMessage(losses)} />
        {output !== undefined && file !== undefined && (
          <p role="status" className="border-2 border-line bg-sunk p-4 text-ink">
            {compressResult(
              file.file.size,
              output.byteLength,
              goal === "size" ? target : undefined,
            )}
          </p>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Compress PDF"
            canRun={canRun}
            onRun={() => {
              if (file !== undefined) void run("compress-pdf", options, [file.file]);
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
        }
      >
        <RadioGroup
          legend="Goal"
          options={COMPRESS_PDF_GOALS}
          value={goal}
          onChange={(value) => {
            setGoal(value);
            dismiss();
          }}
        />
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
        {goal === "size" && (
          <>
            <TextField
              label="Target size (KB)"
              value={targetKb}
              inputMode="numeric"
              error={wholeError(targetKb, MAX_TARGET_KB)}
              onChange={(value) => {
                setTargetKb(value);
                dismiss();
              }}
            />
            <p className="text-[0.8125rem] text-muted">
              The preset's quality goes down first, but not past half; strong mode lowers the render
              DPI instead. If it still will not fit, the smallest file is returned and the result
              says so.
            </p>
          </>
        )}
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={grayscale}
            onChange={(event) => {
              setGrayscale(event.target.checked);
              dismiss();
            }}
            className="size-5 accent-pdf"
          />
          Convert pictures to grayscale
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={strong}
            onChange={(event) => {
              setStrong(event.target.checked);
              dismiss();
            }}
            className="size-5 accent-pdf"
          />
          Strong mode: flatten to pictures
        </label>
        {strong && (
          <CopyLossNote message="Strong mode turns every page into a picture. Text, links, form fields and bookmarks will no longer be selectable or clickable." />
        )}
      </SidePanel>
    </div>
  );
}
