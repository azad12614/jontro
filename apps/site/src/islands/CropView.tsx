import { type KeyboardEvent, type PointerEvent, useRef } from "react";

import type { RenderPage } from "@/islands/shell/PageList";
import { secondaryButton } from "@/islands/shell/RunPanel";
import { usePageCanvas } from "@/islands/shell/usePageCanvas";
import { cropSummary, moveSide, type Side, sideName, type Sides } from "@/lib/crop";

/** The page's drawn width in CSS pixels. */
const WIDTH = 520;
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
  at,
  onAt,
  onCrop,
}: {
  readonly file: File;
  /** The chosen pages, in order. */
  readonly pages: readonly number[];
  readonly render: RenderPage;
  readonly crop: Sides;
  readonly exceptions: ReadonlyMap<number, Sides>;
  /** Which of the chosen pages is shown. */
  readonly at: number;
  readonly onAt: (at: number) => void;
  /** A new crop for this page's own crop, or for the main crop when `page` has none. */
  readonly onCrop: (page: number, sides: Sides) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const page = pages[at];
  const { canvas, drawn } = usePageCanvas(file, page, render, WIDTH);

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
              onAt(at - 1);
            }}
          >
            Previous page
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={at === pages.length - 1}
            onClick={() => {
              onAt(at + 1);
            }}
          >
            Next page
          </button>
        </span>
      </div>
      <div className="w-full p-4">
        <div
          ref={frame}
          className="relative mx-auto border-2 border-line bg-sunk"
          style={{ width: `min(${String(WIDTH)}px, 100%)` }}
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
    </section>
  );
}

/** The side panel's part of the crop view: what the box on the shown page cuts, and whose crop it is. */
export function CropSettings({
  page,
  pages,
  crop,
  exceptions,
  onOwnCrop,
}: {
  readonly page: number;
  /** The chosen pages, in order. */
  readonly pages: readonly number[];
  readonly crop: Sides;
  readonly exceptions: ReadonlyMap<number, Sides>;
  readonly onOwnCrop: (page: number, own: boolean) => void;
}) {
  const own = exceptions.get(page);
  const ownPages = pages.filter((number) => exceptions.has(number));
  return (
    <div className="flex flex-col items-start gap-2">
      <p aria-live="polite" className="text-[0.9375rem] text-ink">
        {cropSummary(own ?? crop)}{" "}
        <span className="text-muted">
          {own === undefined ? "Shared by every chosen page." : "This page's own crop."}
        </span>
      </p>
      <label className="flex min-h-11 items-center gap-3 text-[0.9375rem] text-ink">
        <input
          type="checkbox"
          checked={own !== undefined}
          onChange={(event) => {
            onOwnCrop(page, event.target.checked);
          }}
          className="size-5 accent-pdf"
        />
        Different crop for this page
      </label>
      {ownPages.length > 0 && (
        <span className="text-sm text-muted">
          Own crop: {ownPages.length === 1 ? "page" : "pages"} {ownPages.join(", ")}.
        </span>
      )}
    </div>
  );
}
