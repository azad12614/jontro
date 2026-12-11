import { formatFileSize } from "@/lib/file-size";

/** The result line of Compress PDF (D-084): the cut, or why the file is unchanged. */
export function compressResult(before: number, after: number): string {
  if (after >= before) {
    return "This PDF is already small. Compress could not make it at least 5% smaller, so the file is unchanged.";
  }
  const cut = Math.floor(((before - after) / before) * 100);
  return `${formatFileSize(before)} to ${formatFileSize(after)}: ${String(cut)}% smaller.`;
}
