import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import type { RenderPage } from "@/islands/shell/PageList";
import { secondaryButton } from "@/islands/shell/RunPanel";
import { cropSummary, moveSide, type Side, sideName, type Sides } from "@/lib/crop";

/** The page's drawn width in CSS pixels. */
const WIDTH = 520;
/** The engine refuses wider thumbnails (`MAX_THUMBNAIL_WIDTH`). */
const MAX_PIXEL_WIDTH = 1600;
const RETRY_MS = 500;
const STEP = 0.01;
const BIG_STEP = 0.1;

/** For each side: the key that moves it inward, and the key that moves it back. */
const KEYS: Record<Side, readonly [string, string]> = {
  0: ["ArrowDown", "ArrowUp"],
  1: ["ArrowLeft", "ArrowRight"],
  2: ["ArrowUp", "ArrowDown"],
  3: ["ArrowRight", "ArrowLeft"],
};

/** Where each side's handle sits on the crop box edge. */
const HANDLE_PLACE: Record<Side, string> = {
  0: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  1: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  2: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  3: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

const SIDES: readonly Side[] = [0, 1, 2, 3];

/**
 * The crop view (D-079): one chosen page at a time, with a crop box whose four edges are dragged,
 * or moved with the arrow keys (Shift for 10%). The box is the main crop, shared by every chosen
 * page, or this page's own crop when it has one.
 */
export function CropView({
  file,
  pages,
  render,
  crop,
  exceptions,
  onCrop,
  onOwnCrop,
}: {
  readonly file: File;
  /** The chosen pages, in order. */
  readonly pages: readonly number[];
  readonly render: RenderPage;
  readonly crop: Sides;
  readonly exceptions: ReadonlyMap<number, Sides>;
  /** A new crop for this page's own crop, or for the main crop when `page` has none. */
  readonly onCrop: (page: number, sides: Sides) => void;
  /** Gives the page its own crop (a copy of the main one), or takes it away. */
  readonly onOwnCrop: (page: number, own: boolean) => void;
}) {
  const [index, setIndex] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const at = Math.min(index, pages.length - 1);
  const page = pages[at];

  useEffect(() => {
    if (page === undefined) return;
    const job = { stopped: false };
    setDrawn(false);
    void (async () => {
      const width = Math.min(Math.round(WIDTH * devicePixelRatio), MAX_PIXEL_WIDTH);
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
  }, [file, page, render]);

  if (page === undefined) return null;
  const own = exceptions.get(page);
  const sides = own ?? crop;

  /** Follows the pointer on the window until it is let go: pointer capture on a button fails in Firefox. */
  const drag = (side: Side) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const start = sides;
    const move = (moved: globalThis.PointerEvent): void => {
      const box = frame.current?.getBoundingClientRect();
      if (box === undefined) return;
      const shares: Record<Side, number> = {
        0: (moved.clientY - box.top) / box.height,
        1: (box.right - moved.clientX) / box.width,
        2: (box.bottom - moved.clientY) / box.height,
        3: (moved.clientX - box.left) / box.width,
      };
      onCrop(page, moveSide(start, side, shares[side]));
    };
    const stop = (): void => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };

  const nudge = (side: Side) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const [inward, outward] = KEYS[side];
    const step = event.shiftKey ? BIG_STEP : STEP;
    const by = event.key === inward ? step : event.key === outward ? -step : 0;
    if (by === 0) return;
    event.preventDefault();
    onCrop(page, moveSide(sides, side, sides[side] + by));
  };

  const box = {
    top: `${String(sides[0] * 100)}%`,
    right: `${String(sides[1] * 100)}%`,
    bottom: `${String(sides[2] * 100)}%`,
    left: `${String(sides[3] * 100)}%`,
  };
  const ownPages = pages.filter((number) => exceptions.has(number));
  return (
    <section aria-label="Crop" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[0.9375rem] text-ink">
          {`Page ${String(page)} `}
          <span className="text-muted">{`(${String(at + 1)} of ${String(pages.length)} chosen)`}</span>
        </span>
        <span className="flex gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={at === 0}
            onClick={() => {
              setIndex(at - 1);
            }}
          >
            Previous page
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={at === pages.length - 1}
            onClick={() => {
              setIndex(at + 1);
            }}
          >
            Next page
          </button>
        </span>
      </div>
      <div className="self-center p-4">
        <div
          ref={frame}
          className="relative border-2 border-line bg-sunk"
          style={{ width: WIDTH }}
          data-drawn={drawn ? "" : undefined}
        >
          <canvas ref={canvas} className="block h-auto w-full" />
          {/* The shade is clipped to the page; the handles are not, so none is cut in half. */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute border-2 border-dashed border-pdf shadow-[0_0_0_9999px_rgb(0_0_0/0.45)]"
              style={box}
            />
          </div>
          <div className="pointer-events-none absolute" style={box}>
            {SIDES.map((side) => (
              <button
                key={side}
                type="button"
                role="slider"
                aria-label={`${sideName(side)} edge`}
                aria-valuemin={0}
                aria-valuemax={90}
                aria-valuenow={Math.round(sides[side] * 100)}
                aria-valuetext={`${String(Math.round(sides[side] * 100))}% cut`}
                className={`pointer-events-auto absolute grid size-11 touch-none place-items-center focus-visible:outline-3 focus-visible:outline-focus ${HANDLE_PLACE[side]}`}
                onPointerDown={drag(side)}
                onKeyDown={nudge(side)}
              >
                <span className="size-4 border-2 border-pdf bg-sunk" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <p aria-live="polite" className="text-[0.9375rem] text-ink">
        {cropSummary(sides)}{" "}
        <span className="text-muted">
          {own === undefined ? "Shared by every chosen page." : "This page's own crop."}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={secondaryButton}
          aria-pressed={own !== undefined}
          onClick={() => {
            onOwnCrop(page, own === undefined);
          }}
        >
          Different crop for this page
        </button>
        {ownPages.length > 0 && (
          <span className="text-sm text-muted">
            Own crop: {ownPages.length === 1 ? "page" : "pages"} {ownPages.join(", ")}.
          </span>
        )}
      </div>
    </section>
  );
}
