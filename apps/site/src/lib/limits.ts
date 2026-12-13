import { formatFileSize } from "@/lib/file-size";

/**
 * File and batch limits per input kind (D-118, D-123, D-126). Above `warnBytes` the input tray warns
 * that a file may be slow. A file above `maxBytes`, or one that takes the tray past `maxFiles` or
 * `maxBatchBytes`, is refused with a typed reason and never reaches a tool.
 *
 * [Estimate] The values are not measured yet: the 8 GB laptop test (PLAN-v0.md M4 step 7) still has to
 * confirm or replace them before launch (D-126).
 */

export interface InputLimits {
  readonly warnBytes: number;
  readonly maxBytes: number;
  readonly maxFiles: number;
  readonly maxBatchBytes: number;
}

const MB = 1_000_000;

/** By what a tool takes in: Image to PDF is a PDF tool, but it takes images. */
export const INPUT_LIMITS = {
  pdf: { warnBytes: 100 * MB, maxBytes: 500 * MB, maxFiles: 100, maxBatchBytes: 500 * MB },
  image: { warnBytes: 25 * MB, maxBytes: 200 * MB, maxFiles: 200, maxBatchBytes: 500 * MB },
} as const satisfies Record<string, InputLimits>;

type RefusalReason = "file-too-large" | "too-many-files" | "batch-too-large";

export interface Refusal {
  readonly name: string;
  readonly reason: RefusalReason;
}

/**
 * Splits added files into the ones the tray takes and the ones it refuses. `kept` are the files
 * already in the tray (none when the tray holds one file, since a new file replaces it). Files are
 * taken in order, so the first ones that fit get in.
 */
export function admitFiles(
  kept: readonly File[],
  added: readonly File[],
  limits: InputLimits,
): { accepted: File[]; refused: Refusal[] } {
  const accepted: File[] = [];
  const refused: Refusal[] = [];
  let count = kept.length;
  let bytes = kept.reduce((sum, file) => sum + file.size, 0);
  for (const file of added) {
    const reason: RefusalReason | undefined =
      file.size > limits.maxBytes
        ? "file-too-large"
        : count + 1 > limits.maxFiles
          ? "too-many-files"
          : bytes + file.size > limits.maxBatchBytes
            ? "batch-too-large"
            : undefined;
    if (reason === undefined) {
      accepted.push(file);
      count += 1;
      bytes += file.size;
    } else {
      refused.push({ name: file.name, reason });
    }
  }
  return { accepted, refused };
}

/** One plain sentence per refused file. The `Record` makes the build fail on a new reason. */
export function refusalMessage({ name, reason }: Refusal, limits: InputLimits): string {
  const messages: Record<RefusalReason, string> = {
    "file-too-large": `${name} was not added. It is bigger than ${formatFileSize(limits.maxBytes)}, the most this tool takes in one file.`,
    "too-many-files": `${name} was not added. This tool takes at most ${String(limits.maxFiles)} files at a time.`,
    "batch-too-large": `${name} was not added. All files together may be at most ${formatFileSize(limits.maxBatchBytes)}.`,
  };
  return messages[reason];
}
