import { formatFileSize } from "@/lib/file-size";

/** The result line of Compress PDF (D-084, step 6): the cut, or why the file is unchanged. */
export function compressResult(before: number, after: number, targetBytes?: number): string {
  if (after >= before) {
    const target =
      targetBytes === undefined ? "" : ` It could not reach ${formatFileSize(targetBytes)}.`;
    return `This PDF is already small. Compress could not make it at least 5% smaller, so the file is unchanged.${target}`;
  }
  const cut = Math.floor(((before - after) / before) * 100);
  const lines = [`${formatFileSize(before)} to ${formatFileSize(after)}: ${String(cut)}% smaller.`];
  if (targetBytes !== undefined && after > targetBytes) {
    lines.push(`It could not reach ${formatFileSize(targetBytes)}.`);
  }
  return lines.join(" ");
}
