import { useEffect, useRef, useState } from "react";

import type { RenderPage } from "@/islands/shell/PageList";

/** The engine refuses wider thumbnails (`MAX_THUMBNAIL_WIDTH`). */
const MAX_PIXEL_WIDTH = 1600;
const RETRY_MS = 500;

/** Draws one PDF page into a canvas, `cssWidth` wide on screen. `drawn` turns true when it shows. */
export function usePageCanvas(
  file: File,
  page: number | undefined,
  render: RenderPage,
  cssWidth: number,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (page === undefined) return;
    const job = { stopped: false };
    setDrawn(false);
    void (async () => {
      const width = Math.min(Math.round(cssWidth * devicePixelRatio), MAX_PIXEL_WIDTH);
      for (;;) {
        const image = await render(file, page, width, 0);
        if (job.stopped) {
          if (image instanceof ImageBitmap) image.close();
          return;
        }
        if (image !== "retry") {
          const context = canvas.current?.getContext("bitmaprenderer");
          if (image === undefined || !canvas.current || !context) {
            image?.close();
            return;
          }
          // The transfer does not size the canvas.
          canvas.current.width = image.width;
          canvas.current.height = image.height;
          context.transferFromImageBitmap(image);
          setDrawn(true);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      }
    })();
    return () => {
      job.stopped = true;
    };
  }, [file, page, render, cssWidth]);

  return { canvas, drawn };
}
