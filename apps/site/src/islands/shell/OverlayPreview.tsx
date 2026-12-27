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
  | {
      readonly kind: "field";
      readonly name: string;
      readonly type: string;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    };

/**
 * One page preview with a transparent overlay: the PDF page drawn to canvas, the marks drawn on
 * SVG above it. PDF points use a lower-left origin; the SVG flips Y so marks land at the same
 * spot. An image mark can be dragged; `onPositionChange` reports the new X/Y in PDF points.
 */
export function OverlayPreview({
  file,
  page,
  pageSize,
  render,
  marks,
  onPositionChange,
}: {
  readonly file: File;
  readonly page: number;
  readonly pageSize: PageSize;
  readonly render: RenderPage;
  /** The marks to draw on the overlay. Only an image mark is draggable. */
  readonly marks: readonly OverlayMark[];
  /** Called when the image mark is dragged to a new position (PDF points, lower-left origin). */
  readonly onPositionChange?: (x: number, y: number) => void;
}) {
  const { canvas, drawn } = usePageCanvas(file, page, render, WIDTH);
  const containerRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<{ readonly url: string } | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, clientX: 0, clientY: 0 });

  const imageMark = marks.find((mark) => mark.kind === "image");

  useEffect(() => {
    setImage(undefined);
    if (imageMark === undefined) return;
    const url = URL.createObjectURL(imageMark.file);
    setImage({ url });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [imageMark?.file]);

  const pointsPerCssPx = useCallback((): number => {
    const container = containerRef.current;
    if (!container) return 1;
    return pageSize.width / container.getBoundingClientRect().width;
  }, [pageSize.width]);

  const onMarkPointerDown = useCallback(
    (e: React.PointerEvent<SVGGElement>) => {
      if (imageMark === undefined) return;
      setIsDragging(true);
      dragStart.current = {
        x: imageMark.x,
        y: imageMark.y,
        clientX: e.clientX,
        clientY: e.clientY,
      };
    },
    [imageMark]
  );

  useEffect(() => {
    if (!isDragging || !onPositionChange || imageMark === undefined) return;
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
  }, [isDragging, imageMark, onPositionChange, pointsPerCssPx]);

  if (imageMark !== undefined && image === undefined) return null;

  // PDF (lower-left, Y up) -> SVG (upper-left, Y down): top edge of the mark.
  const imageSvgY =
    imageMark === undefined ? 0 : pageSize.height - imageMark.height - imageMark.y;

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
                y={String(imageSvgY)}
                width={String(imageMark.width)}
                height={String(imageMark.height)}
                data-mark=""
                style={{ pointerEvents: "none" }}
              />
              {/* Transparent drag handle sized to the mark. */}
              <rect
                x={String(imageMark.x)}
                y={String(imageSvgY)}
                width={String(imageMark.width)}
                height={String(imageMark.height)}
                fill="transparent"
                pointerEvents="all"
              />
            </g>
          )}
          {marks
            .filter((mark) => mark.kind === "field")
            .map((mark, index) => (
              <g key={index}>
                <rect
                  x={String(mark.x)}
                  y={String(pageSize.height - mark.height - mark.y)}
                  width={String(mark.width)}
                  height={String(mark.height)}
                  fill="none"
                  stroke="pdf"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  pointerEvents="none"
                  data-mark=""
                />
                <text
                  x={String(mark.x + 4)}
                  y={String(pageSize.height - mark.y - 6)}
                  fontSize="10"
                  fontFamily="sans-serif"
                  fill="pdf"
                  pointerEvents="none"
                >
                  {mark.name}
                </text>
              </g>
            ))}
        </svg>
      </div>
    </section>
  );
}
