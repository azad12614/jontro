import { useCallback, useEffect, useRef, useState } from "react";

import { IconButton } from "@/islands/shell/IconButton";

/** Page width at 100% zoom, in CSS pixels (D-070). */
const BASE_WIDTH = 440;
const ZOOM_STEPS = [0.5, 0.75, 1, 1.5] as const;
const DEFAULT_ZOOM = 2;
/** The engine refuses wider thumbnails (`MAX_THUMBNAIL_WIDTH`). */
const MAX_PIXEL_WIDTH = 1600;
/** How long to wait before drawing again when a run holds the Worker. */
const RETRY_MS = 500;

export type RenderPage = (
  file: File,
  page: number,
  width: number,
) => Promise<ImageBitmap | "retry" | undefined>;

/**
 * The PDF page preview (D-070): one column in a scroll box, drawn only near the view, with zoom
 * and a "Page N of M" tag that follows the scroll. Read-only; organize adds controls in step 6.
 * Give it a new `key` for a new file.
 */
export function PageList({
  file,
  pageCount,
  render,
  chosen,
  onToggle,
}: {
  readonly file: File;
  readonly pageCount: number;
  readonly render: RenderPage;
  /** With `onToggle`, pages can be chosen by click or Space (split, "Pages to keep"). */
  readonly chosen?: ReadonlySet<number>;
  readonly onToggle?: (page: number) => void;
}) {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [current, setCurrent] = useState(1);
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const box = useRef<HTMLOListElement>(null);
  const frames = useRef(new Map<number, HTMLDivElement>());
  /** Pages near the view, and the pixel width each page was last drawn at. */
  const near = useRef(new Set<number>());
  const drawnAt = useRef(new Map<number, number>());
  const busy = useRef(false);
  const alive = useRef(true);
  /** A function, not a plain read: the list can unmount during any await. */
  const stopped = (): boolean => !alive.current;

  const width = BASE_WIDTH * (ZOOM_STEPS[zoom] ?? 1);
  const pixelWidth = Math.min(MAX_PIXEL_WIDTH, Math.round(width * window.devicePixelRatio));
  const target = useRef(pixelWidth);
  target.current = pixelWidth;

  /** Draws pages near the view, one at a time, lowest first. */
  const pump = useCallback(async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    try {
      for (;;) {
        const wanted = target.current;
        const page = [...near.current]
          .sort((a, b) => a - b)
          .find((candidate) => drawnAt.current.get(candidate) !== wanted);
        if (page === undefined || stopped()) return;
        const image = await render(file, page, wanted);
        if (stopped()) {
          if (image instanceof ImageBitmap) image.close();
          return;
        }
        if (image === "retry") {
          await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
          continue;
        }
        drawnAt.current.set(page, wanted);
        if (image === undefined) {
          setFailed((before) => new Set(before).add(page));
          continue;
        }
        const frame = frames.current.get(page);
        const canvas = frame?.querySelector("canvas");
        const context = canvas?.getContext("bitmaprenderer");
        if (frame === undefined || !context) {
          image.close();
          continue;
        }
        context.transferFromImageBitmap(image);
        frame.dataset.drawn = "";
      }
    } finally {
      busy.current = false;
    }
  }, [file, render]);

  useEffect(() => {
    alive.current = true;
    const root = box.current;
    if (root === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const page = Number(entry.target.getAttribute("data-page"));
          if (entry.isIntersecting) near.current.add(page);
          else near.current.delete(page);
        }
        void pump();
      },
      // One box height ahead and behind, so a page is ready before it scrolls in.
      { root, rootMargin: "100% 0px" },
    );
    for (const frame of frames.current.values()) observer.observe(frame);
    return () => {
      alive.current = false;
      observer.disconnect();
    };
  }, [pump]);

  // A zoom change redraws the pages near the view at the new width.
  useEffect(() => {
    void pump();
  }, [pixelWidth, pump]);

  /** The tag shows the last page whose top is above a third of the box. */
  const onScroll = (): void => {
    const root = box.current;
    if (root === null) return;
    const line = root.getBoundingClientRect().top + root.clientHeight / 3;
    let page = 1;
    for (const [number, frame] of frames.current) {
      if (frame.getBoundingClientRect().top < line) page = Math.max(page, number);
    }
    setCurrent(page);
  };

  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
  return (
    <section className="border-3 border-line bg-panel" aria-label="Page preview">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-3 border-line px-4 py-3">
        <span className="text-[0.8125rem] font-semibold tracking-widest text-muted uppercase">
          Pages · {pageCount}
        </span>
        <span className="flex items-center gap-1" role="group" aria-label="Zoom">
          <IconButton
            label="Zoom out"
            path="M3 8h10"
            disabled={zoom === 0}
            onClick={() => {
              setZoom(zoom - 1);
            }}
          />
          <output className="min-w-[5ch] text-center font-data text-sm font-semibold">
            {Math.round((ZOOM_STEPS[zoom] ?? 1) * 100)}%
          </output>
          <IconButton
            label="Zoom in"
            path="M3 8h10M8 3v10"
            disabled={zoom === ZOOM_STEPS.length - 1}
            onClick={() => {
              setZoom(zoom + 1);
            }}
          />
        </span>
      </div>
      <div className="relative">
        {/* Screen readers get each page's own name; this tag only follows the scroll. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-7 z-10 bg-header-bg px-2.5 py-1 font-data text-sm font-semibold text-header-fg"
        >
          Page {current} of {pageCount}
        </span>
        <ol
          ref={box}
          onScroll={onScroll}
          tabIndex={0}
          aria-label="Pages, scroll to see more"
          className="grid max-h-[720px] list-none justify-center gap-6 overflow-y-auto overscroll-contain p-4 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-focus"
        >
          {pages.map((page) => (
            <li key={page}>
              <div
                ref={(frame) => {
                  if (frame === null) frames.current.delete(page);
                  else frames.current.set(page, frame);
                }}
                data-page={page}
                {...(onToggle === undefined
                  ? { role: "img", "aria-label": `Page ${String(page)}` }
                  : {})}
                style={{ width }}
                className="group relative max-w-full"
              >
                <canvas className="block aspect-[1/1.414] w-full border-2 border-dashed border-line-soft bg-sunk group-data-drawn:aspect-auto group-data-drawn:border-solid group-data-drawn:border-line" />
                <span className="absolute inset-0 grid place-items-center font-data text-[0.8125rem] text-muted group-data-drawn:hidden">
                  {failed.has(page) ? "Could not draw this page" : "Drawing"}
                </span>
                {onToggle !== undefined && (
                  <button
                    type="button"
                    aria-label={`Page ${String(page)}`}
                    aria-pressed={chosen?.has(page) ?? false}
                    onClick={() => {
                      onToggle(page);
                    }}
                    className="peer absolute inset-0 cursor-pointer border-3 border-transparent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus aria-pressed:border-pdf"
                  />
                )}
                {chosen?.has(page) === true && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 left-2 grid size-7 place-items-center bg-pdf text-sunk"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 8.5l3.5 3.5L13 4.5" />
                    </svg>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
