import type { RunState } from "@/islands/shell/useToolRunner";

/**
 * Saves bytes as a file on this device. The bytes go into a local blob: URL, so nothing is sent
 * anywhere. The URL is released after the browser has started the download.
 */
export function downloadBytes(bytes: Uint8Array<ArrayBuffer>, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** Saves the one PDF a finished run made. Before the run is done there is nothing to save. */
export function downloadPdf(state: RunState, name: string): void {
  const [output] = state.phase === "done" ? state.outputs : [];
  if (output !== undefined) downloadBytes(output, name, "application/pdf");
}
