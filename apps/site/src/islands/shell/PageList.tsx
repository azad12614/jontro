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
  rotation: number,
) => Promise<ImageBitmap | "retry" | undefined>;

/** One page in the preview: `key` stays with it through moves, `page` is the source page. */
export interface PreviewPage {
  readonly key: number;
  readonly page: number;
  /** Degrees clockwise on top of the page's own rotation (organize). */
  readonly rotation: number;
}

/** The file as it is: every page once, in order. Keys are the page numbers. */
export function filePages(pageCount: number): PreviewPage[] {
  return Array.from({ length: pageCount }, (_, index) => ({
    key: index + 1,
    page: index + 1,
    rotation: 0,
  }));
}

/**
 * The PDF page preview (D-070): one column in a scroll box, drawn only near the view, with zoom
 * and a "Page N of M" tag that follows the scroll. `pages` is what to show, in order: the file as
 * it is (`filePages`), or organize's plan. Give it a new `key` for a new file.
 */
export function PageList({
  file,
  pages,
  render,
  chosen,
  onToggle,
}: {
  readonly file: File;
  readonly pages: readonly PreviewPage[];
  readonly render: RenderPage;
  /** With `onToggle`, pages can be chosen by click or Space, by `key` (split, organize). */
  readonly chosen?: ReadonlySet<number>;
  readonly onToggle?: (page: number) => void;
}) {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [current, setCurrent] = useState(1);
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const box = useRef<HTMLOListElement>(null);
  /** All by page key: the frames, the pages near the view, and how each was last drawn. */
  const frames = useRef(new Map<number, HTMLDivElement>());
  const near = useRef(new Set<number>());
  const drawnAs = useRef(new Map<number, string>());
  const observer = useRef<IntersectionObserver | undefined>(undefined);
  const shown = useRef(pages);
  shown.current = pages;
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
        // The first page near the view, in list order, not drawn at this width and turn yet.
        const next = shown.current.find(
          ({ key, rotation }) =>
            near.current.has(key) &&
            drawnAs.current.get(key) !== `${String(wanted)}/${String(rotation)}`,
        );
        if (next === undefined || stopped()) return;
        const { key, page, rotation } = next;
        const image = await render(file, page, wanted, rotation);
        if (stopped()) {
          if (image instanceof ImageBitmap) image.close();
          return;
        }
        if (image === "retry") {
          await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
          continue;
        }
        drawnAs.current.set(key, `${String(wanted)}/${String(rotation)}`);
        if (image === undefined) {
          setFailed((before) => new Set(before).add(key));
          continue;
        }
        const frame = frames.current.get(key);
        const canvas = frame?.querySelector("canvas");
        const context = canvas?.getContext("bitmaprenderer");
        if (frame === undefined || !canvas || !context) {
          image.close();
          continue;
        }
        // The transfer does not size the canvas; without this every page shows at 300x150.
        canvas.width = image.width;
        canvas.height = image.height;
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
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = Number(entry.target.getAttribute("data-key"));
          if (entry.isIntersecting) near.current.add(key);
          else near.current.delete(key);
        }
        void pump();
      },
      // One box height ahead and behind, so a page is ready before it scrolls in.
      { root, rootMargin: "100% 0px" },
    );
    observer.current = watcher;
    for (const frame of frames.current.values()) watcher.observe(frame);
    return () => {
      alive.current = false;
      observer.current = undefined;
      watcher.disconnect();
    };
  }, [pump]);

  // A zoom change or a turned page redraws the pages near the view.
  useEffect(() => {
    void pump();
  }, [pixelWidth, pages, pump]);

  /** The tag shows the last page whose top is above a third of the box. */
  const onScroll = (): void => {
    const root = box.current;
    if (root === null) return;
    const line = root.getBoundingClientRect().top + root.clientHeight / 3;
    let position = 1;
    for (const [index, { key }] of shown.current.entries()) {
      const frame = frames.current.get(key);
      if (frame !== undefined && frame.getBoundingClientRect().top < line) position = index + 1;
    }
    setCurrent(position);
  };

  const pageCount = pages.length;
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
          {pages.map(({ key, page, rotation }, index) => {
            const name = pageName(index + 1, page, rotation);
            return (
              <li key={key}>
                <div
                  ref={(frame) => {
                    const before = frames.current.get(key);
                    if (before !== undefined) observer.current?.unobserve(before);
                    if (frame === null) {
                      frames.current.delete(key);
                      near.current.delete(key);
                    } else {
                      frames.current.set(key, frame);
                      observer.current?.observe(frame);
                    }
                  }}
                  data-key={key}
                  {...(onToggle === undefined ? { role: "img", "aria-label": name } : {})}
                  style={{ width }}
                  className="group relative max-w-full"
                >
                  <canvas className="block aspect-[1/1.414] w-full border-2 border-dashed border-line-soft bg-sunk group-data-drawn:aspect-auto group-data-drawn:border-solid group-data-drawn:border-line" />
                  <span className="absolute inset-0 grid place-items-center font-data text-[0.8125rem] text-muted group-data-drawn:hidden">
                    {failed.has(key) ? "Could not draw this page" : "Drawing"}
                  </span>
                  {onToggle !== undefined && (
                    <button
                      type="button"
                      aria-label={name}
                      aria-pressed={chosen?.has(key) ?? false}
                      onClick={() => {
                        onToggle(key);
                      }}
                      className="absolute inset-0 cursor-pointer border-3 border-transparent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus aria-pressed:border-pdf"
                    />
                  )}
                  {chosen?.has(key) === true && (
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
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** "Page 2", and for organize's plan where the page came from and how it is turned. */
function pageName(position: number, page: number, rotation: number): string {
  const parts = [`Page ${String(position)}`];
  if (page !== position) parts.push(`from page ${String(page)}`);
  if (rotation !== 0) parts.push(`turned ${String(rotation)} degrees`);
  return parts.join(", ");
}
