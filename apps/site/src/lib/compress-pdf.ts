// Compress PDF (step 6): the goal form and the target-size parser. The engine does the search.
import { readWhole } from "@/lib/whole-number";

export type CompressGoal = "quality" | "size";

export const COMPRESS_PDF_GOALS: readonly {
  readonly value: CompressGoal;
  readonly label: string;
}[] = [
  { value: "quality", label: "Quality" },
  { value: "size", label: "Target size" },
];

/** 1 KB to 1 GB, as the engine accepts. KB is 1000 bytes, as `formatFileSize` shows sizes. */
export const MAX_TARGET_KB = 1_000_000;

/** The engine's target bytes, or undefined while the target field cannot run. */
export function targetBytes(targetKb: string): number | undefined {
  const kb = readWhole(targetKb, MAX_TARGET_KB);
  return typeof kb === "number" ? kb * 1000 : undefined;
}
