// Compress image (M3 step 5): the goal form, the output names and the result line (D-091, D-103).
import { outputName, uniqueNames } from "@jontro/engine/output/file-names";

import { formatFileSize } from "@/lib/file-size";
import type { ImageFormat } from "@/lib/image-output";
import { readWhole } from "@/lib/whole-number";

export type CompressGoal = "quality" | "size";

export const COMPRESS_GOALS: readonly { readonly value: CompressGoal; readonly label: string }[] = [
  { value: "quality", label: "Quality" },
  { value: "size", label: "Target size" },
];

/** 1 KB to 1 GB, as the engine accepts. KB is 1000 bytes, as `formatFileSize` shows sizes. */
export const MAX_TARGET_KB = 1_000_000;

/** The engine's `goal` option, or undefined while the target field cannot run. */
export function goalOption(goal: CompressGoal, targetKb: string) {
  if (goal === "quality") return { by: "quality" } as const;
  const kb = readWhole(targetKb, MAX_TARGET_KB);
  return typeof kb === "number" ? ({ by: "size", bytes: kb * 1000 } as const) : undefined;
}

/** One image's sizes. The engine returns the input itself when it cannot make it smaller (D-037). */
export interface CompressedSize {
  readonly before: number;
  readonly after: number;
}

const kept = ({ before, after }: CompressedSize): boolean => after >= before;

/** `photo-compressed.webp`; an image kept as it was keeps its own name. Repeats get "-2". */
export function compressNames(
  files: readonly { readonly name: string; readonly size: CompressedSize }[],
  format: ImageFormat,
): string[] {
  return uniqueNames(
    files.map(({ name, size }) => (kept(size) ? name : outputName(name, "compressed", format))),
  );
}

/**
 * The result line: the total cut, the images kept as they were, and the images that did not reach
 * the target (`target` in bytes, undefined for the quality goal).
 */
export function compressSummary(sizes: readonly CompressedSize[], target?: number): string {
  const before = sizes.reduce((sum, size) => sum + size.before, 0);
  const after = sizes.reduce((sum, size) => sum + size.after, 0);
  const keptCount = sizes.filter(kept).length;
  const missed = target === undefined ? 0 : sizes.filter((size) => size.after > target).length;
  const lines: string[] = [];
  if (keptCount === sizes.length) {
    lines.push(
      sizes.length === 1
        ? "This image is already small. Compress could not make it smaller, so it is unchanged."
        : "These images are already small. Compress could not make them smaller, so they are unchanged.",
    );
  } else {
    const cut = Math.floor(((before - after) * 100) / before);
    lines.push(`${formatFileSize(before)} to ${formatFileSize(after)}: ${String(cut)}% smaller.`);
    if (keptCount > 0) {
      lines.push(
        `${images(keptCount)} ${keptCount === 1 ? "is" : "are"} already small, so unchanged.`,
      );
    }
  }
  if (target !== undefined && missed > 0) {
    lines.push(
      sizes.length === 1
        ? `It could not reach ${formatFileSize(target)}.`
        : `${images(missed)} could not reach ${formatFileSize(target)}.`,
    );
  }
  return lines.join(" ");
}

function images(count: number): string {
  return count === 1 ? "1 image" : `${String(count)} images`;
}
