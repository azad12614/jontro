import { type PageSize } from "@jontro/engine";
import { useCallback, useEffect, useRef, useState } from "react";

import type { RenderPage } from "@/islands/shell/PageList";
import { usePageCanvas } from "@/islands/shell/usePageCanvas";
import { fieldLabel } from "@/islands/shell/styles";

/** The widest the preview page is shown, in CSS pixels. */
const WIDTH = 420;

/** A mark drawn on the overlay, in PDF points from the lower-left corner. */
export type OverlayMark =
  | {
      readonly kind: "image";
      readonly file: File;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | undefined;

/**
 * One page preview with a transparent overlay: the PDF page drawn to canvas, the mark drawn on
 * SVG above it. PDF points use a lower-left origin; the SVG flips Y so the mark lands at the same
 * spot. The mark can be dragged; `onPositionChange` reports the new X/Y in PDF points.
 */
export function OverlayPreview({
  file,
  page,
  pageSize,
  render,
  mark,
  onPositionChange,
}: {
  readonly file: File;
  readonly page: number;
  readonly pageSize: PageSize;
  readonly render: RenderPage;
  readonly mark: OverlayMark;
  /** Called when the mark is dragged to a new position (PDF points, lower-left origin). */
  readonly onPositionChange?: (x: number, y: number) => void;
}) {
  const { canvas, drawn } = usePageCanvas(file, page, render, WIDTH);
  const containerRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<{ readonly url: string } | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, clientX: 0, clientY: 0 });

  useEffect(() => {
    setImage(undefined);
    if (mark?.kind !== "image") return;
    const url = URL.createObjectURL(mark.file);
    setImage({ url });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [mark?.file]);

  const pointsPerCssPx = useCallback((): number => {
    const container = containerRef.current;
    if (!container) return 1;
    return pageSize.width / container.getBoundingClientRect().width;
  }, [pageSize.width]);

  const onMarkPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (!mark) return;
      setIsDragging(true);
      dragStart.current = {
        x: mark.x,
        y: mark.y,
        clientX: e.clientX,
        clientY: e.clientY,
      };
    },
    [mark]
  );

  useEffect(() => {
    if (!isDragging || !onPositionChange || !mark) return;
    const onMove = (e: PointerEvent) => {
      const scale = pointsPerCssPx();
      const dx = ((e.clientX - dragStart.current.clientX) * scale);
      const dy = ((e.clientY - dragStart.current.clientY) * scale);
      // SVG Y is flipped relative to PDF Y: moving down in CSS decreases PDF Y.
      const newX = Math.max(0, dragStart.current.x + dx);
      const newY = Math.max(0, dragStart.current.y - dy);
      onPositionChange(newX, newY);
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setIsDragging(false);
    };
  }, [isDragging, mark, onPositionChange, pointsPerCssPx]);

  if (mark?.kind === "image" && image === undefined) return null;
  const imageMark = mark?.kind === "image" ? mark : undefined;
  if (imageMark !== undefined && image === undefined) return null;

  // PDF (lower-left, Y up) -> SVG (upper-left, Y down): top edge of the mark.
  const svgY = imageMark === undefined ? 0 : pageSize.height - imageMark.height - imageMark.y;

  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <span className={fieldLabel}>{`Preview · page ${String(page)}`}</span>
      <div
        ref={containerRef}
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
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          {imageMark !== undefined && image !== undefined && (
            <g
              style={{
                cursor: isDragging ? "grabbing" : "grab",
                touchAction: "none",
              }}
              onPointerDown={onMarkPointerDown}
            >
              <image
                href={image.url}
                x={String(imageMark.x)}
                y={String(svgY)}
                width={String(imageMark.width)}
                height={String(imageMark.height)}
                data-mark=""
                style={{ pointerEvents: "none" }}
              />
              {/* Transparent drag handle sized to the mark. */}
              <rect
                x={String(imageMark.x)}
                y={String(svgY)}
                width={String(imageMark.width)}
                height={String(imageMark.height)}
                fill="transparent"
                pointerEvents="all"
              />
            </g>
          )}
        </svg>
      </div>
    </section>
  );
}
