import {
  fitMark,
  HELVETICA_ASCENDER,
  HIND_SILIGURI_ASCENDER,
} from "@jontro/engine/pdf/mark-layout";
import { needsStampFont } from "@jontro/engine/pdf/stamp-text";
import type { PageSize } from "@jontro/engine/worker/protocol";
import { useEffect, useState } from "react";

import type { RenderPage } from "@/islands/shell/PageList";
import { fieldLabel } from "@/islands/shell/styles";
import { usePageCanvas } from "@/islands/shell/usePageCanvas";

/** The widest the preview page is shown, in CSS pixels. */
const WIDTH = 420;

export type PreviewMark = {
  readonly angle: number;
  readonly place: number;
  readonly opacity: number;
} & (
  | {
      readonly kind: "text";
      readonly text: string;
      /** In points. */
      readonly size: number;
      readonly bold: boolean;
      readonly color: string;
    }
  | { readonly kind: "image"; readonly file: File; readonly scale: number }
);

/** The text's width in points, measured with Helvetica unless `hind` names the loaded PDF font. */
function textWidth(text: string, size: number, bold: boolean, hind: boolean): number {
  const context = document.createElement("canvas").getContext("2d");
  if (context === null) return text.length * size * 0.55;
  context.font = `${hind ? "600" : bold ? "bold" : "normal"} 100px ${
    hind ? "'Jontro Hind PDF'" : "Helvetica, Arial, sans-serif"
  }`;
  return (context.measureText(text).width * size) / 100;
}

/** An object URL for the image mark, and its height as a share of its width. */
function useImageMark(file: File | undefined) {
  const [image, setImage] = useState<{ url: string; ratio: number } | undefined>(undefined);
  useEffect(() => {
    setImage(undefined);
    if (file === undefined) return;
    const url = URL.createObjectURL(file);
    const job = { stopped: false };
    void createImageBitmap(file).then(
      (bitmap) => {
        if (!job.stopped) setImage({ url, ratio: bitmap.height / bitmap.width });
        bitmap.close();
      },
      // A broken image shows no mark; the run reports it.
      () => undefined,
    );
    return () => {
      job.stopped = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return image;
}

/**
 * One page with the mark drawn over it (D-135): where it lands, how big, how strong and which way.
 * The engine's own layout places it. The browser's font stands in for Helvetica, so it is close, not
 * exact. When the text needs Hind Siliguri, the preview waits for `fontReady` before drawing (the
 * page loads the font first, so the run makes no request).
 */
export function MarkPreview({
  file,
  page,
  pageSize,
  render,
  mark,
  fontReady = true,
}: {
  readonly file: File;
  readonly page: number;
  readonly pageSize: PageSize;
  readonly render: RenderPage;
  /** Undefined while there is nothing to draw (no text, or no image yet). */
  readonly mark: PreviewMark | undefined;
  /** True when the font for non-WinAnsi text has loaded. Only relevant when the text needs it. */
  readonly fontReady?: boolean;
}) {
  const { canvas, drawn } = usePageCanvas(file, page, render, WIDTH);
  const image = useImageMark(mark?.kind === "image" ? mark.file : undefined);

  let overlay = null;
  if (mark?.kind === "text") {
    const needsFont = needsStampFont(mark.text);
    if (needsFont && !fontReady) {
      // Wait for the font: drawing with a fallback would cache the wrong glyphs (D-090).
      overlay = null;
    } else {
      const width = textWidth(mark.text, mark.size, mark.bold, needsFont);
      const height = mark.size * (needsFont ? HIND_SILIGURI_ASCENDER : HELVETICA_ASCENDER);
      const { centreX, centreY, fit } = fitMark(pageSize, width, height, mark);
      const [w, h] = [width * fit, height * fit];
      // PDF turns anticlockwise from the lower left; SVG turns clockwise from the upper left.
      const turn = `translate(${String(centreX)} ${String(pageSize.height - centreY)}) rotate(${String(-mark.angle)})`;
      overlay = (
        <text
          transform={turn}
          y={h / 2}
          textAnchor="middle"
          fontFamily={needsFont ? "'Jontro Hind PDF'" : "Helvetica, Arial, sans-serif"}
          fontWeight={needsFont ? 600 : mark.bold ? 700 : 400}
          fontSize={mark.size * fit}
          textLength={w}
          lengthAdjust="spacingAndGlyphs"
          fill={mark.color}
          opacity={mark.opacity}
          data-mark=""
        >
          {mark.text}
        </text>
      );
    }
  } else if (mark !== undefined) {
    const width = pageSize.width * mark.scale;
    const height = width * (image?.ratio ?? 0);
    const { centreX, centreY, fit } = fitMark(pageSize, width, height, mark);
    const [w, h] = [width * fit, height * fit];
    const turn = `translate(${String(centreX)} ${String(pageSize.height - centreY)}) rotate(${String(-mark.angle)})`;
    overlay = image && (
      <image
        href={image.url}
        transform={turn}
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        opacity={mark.opacity}
        data-mark=""
      />
    );
  }

  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <span className={fieldLabel}>{`Preview · page ${String(page)}`}</span>
      <div
        className="bg-white relative w-full self-center border-2 border-line"
        style={{
          maxWidth: `min(${String(WIDTH)}px, ${String((60 * pageSize.width) / pageSize.height)}vh)`,
          aspectRatio: `${String(pageSize.width)} / ${String(pageSize.height)}`,
        }}
        data-drawn={drawn ? "" : undefined}
      >
        <canvas ref={canvas} className="block size-full" />
        <svg
          viewBox={`0 0 ${String(pageSize.width)} ${String(pageSize.height)}`}
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden="true"
        >
          {overlay}
        </svg>
      </div>
    </section>
  );
}
