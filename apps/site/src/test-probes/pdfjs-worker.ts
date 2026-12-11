// M2 step 1 probe (test build only): does PDF.js render and read text inside our own Worker, and
// may that Worker compile WASM under the page's meta CSP? The probe page shows the answer.
import { openPdfjs, readPageText, renderPage } from "@jontro/engine/pdf";

// The smallest valid WASM module: the magic bytes and version 1.
const emptyWasmModule = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

addEventListener("message", (event: MessageEvent<unknown>) => {
  if (!(event.data instanceof ArrayBuffer)) return;
  const bytes = new Uint8Array(event.data);
  void probe(bytes).then(
    (result) => {
      postMessage(result);
    },
    (error: unknown) => {
      postMessage({ error: String(error) });
    },
  );
});

async function probe(bytes: Uint8Array<ArrayBuffer>) {
  const opened = await openPdfjs(bytes);
  if (!opened.ok) return opened.error;
  const { pdf, close } = opened.document;
  try {
    const canvas = await renderPage(pdf, 1, 1);
    const pixels = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
    let darkPixels = 0;
    for (let i = 0; i < (pixels?.length ?? 0); i += 4) if ((pixels?.[i] ?? 255) < 128) darkPixels++;
    const text = await readPageText(pdf, 1);
    const wasm = await WebAssembly.instantiate(emptyWasmModule).then(
      () => true,
      () => false,
    );
    const centre = [
      ...(canvas.getContext("2d")?.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data ??
        []),
    ];
    return { width: canvas.width, height: canvas.height, darkPixels, centre, text, wasm };
  } finally {
    await close();
  }
}
