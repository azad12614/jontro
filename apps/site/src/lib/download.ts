import type { RunState } from "@/islands/shell/useToolRunner";
import { loadZip } from "@/lib/zip";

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

/** Saves one file as it is, or several as one ZIP named `zipName`. */
export function downloadFiles(
  files: readonly { readonly name: string; readonly bytes: Uint8Array<ArrayBuffer> }[],
  type: string,
  zipName: string,
): void {
  const [only] = files;
  if (files.length === 1 && only !== undefined) {
    downloadBytes(only.bytes, only.name, type);
    return;
  }
  void loadZip().then(({ zipFiles }) => {
    downloadBytes(zipFiles(files), zipName, "application/zip");
  });
}
