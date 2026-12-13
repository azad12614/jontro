import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";

import { fieldLabel } from "@/islands/shell/styles";
import {
  type Corner,
  dragCorner,
  moveRegion,
  type Region,
  setField,
  type Size,
} from "@/lib/region";

/** The image's tallest drawn height: the Photo Stage sets it, smaller on narrow screens. */
const MAX_HEIGHT = "var(--stage-h, 70vh)";
const BIG_STEP = 10;

const CORNERS: readonly {
  readonly corner: Corner;
  readonly name: string;
  readonly place: string;
}[] = [
  {
    corner: "top-left",
    name: "top left",
    place: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  },
  {
    corner: "top-right",
    name: "top right",
    place: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  },
  {
    corner: "bottom-right",
    name: "bottom right",
    place: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  },
  {
    corner: "bottom-left",
    name: "bottom left",
    place: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  },
];

const FIELDS: readonly { readonly field: keyof Region; readonly label: string }[] = [
  { field: "x", label: "X (px)" },
  { field: "y", label: "Y (px)" },
  { field: "width", label: "Width (px)" },
  { field: "height", label: "Height (px)" },
];

/** Arrow keys as (dx, dy), Shift for 10 pixels; undefined for any other key. */
function arrowStep(event: KeyboardEvent): readonly [number, number] | undefined {
  const step = event.shiftKey ? BIG_STEP : 1;
  const steps: Record<string, readonly [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  return steps[event.key];
}

/**
 * The region selector (D-094): a box on the image. Drag the box to move it and a corner to resize
 * it; with the box focused, the arrow keys move it (Shift for 10 pixels), and on a corner they move
 * that corner. The X, Y, width and height fields give exact values. All in pixels of `image`.
 * The image sits on the Photo Stage (D-128) that `stage` draws around it, and the fields under the
 * stage, at its width. The box is the Photo Stage crop box: a white line with a carbon outer line,
 * thirds guides and a 60% dim outside. Blur and pixelate has several boxes: `others` are drawn as
 * outlines a click selects, and `shade` is off (no dim, no thirds), as the image outside stays.
 */
export function RegionSelector({
  label,
  image,
  preview,
  region,
  ratio,
  shape,
  onChange,
  shade = true,
  others = [],
  onSelect,
  stage,
}: {
  readonly label: string;
  /** The image's size as shown (turned and flipped), in pixels. */
  readonly image: Size;
  /** The image as shown, drawn at any size: it is scaled to the frame. */
  readonly preview: ImageBitmap | undefined;
  readonly region: Region;
  readonly ratio: number | undefined;
  readonly shape: "rectangle" | "circle";
  readonly onChange: (region: Region) => void;
  /** Darken the image outside the box (crop: that part goes). */
  readonly shade?: boolean;
  /** The boxes that are not selected, with their names, such as "Box 2, pixelate". */
  readonly others?: readonly { readonly region: Region; readonly name: string }[];
  readonly onSelect?: (index: number) => void;
  /** Wraps the image in the tool's Photo Stage. */
  readonly stage: (picture: ReactNode) => ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const id = useId();

  useEffect(() => {
    const target = canvas.current;
    if (preview === undefined || target === null) return;
    target.width = preview.width;
    target.height = preview.height;
    target.getContext("2d")?.drawImage(preview, 0, 0);
  }, [preview]);

  /** A pointer position in image pixels. */
  const toImage = (event: globalThis.PointerEvent): readonly [number, number] | undefined => {
    const box = frame.current?.getBoundingClientRect();
    if (box === undefined || box.width === 0) return undefined;
    const scale = image.width / box.width;
    return [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
  };

  /** Follows the pointer on the window until it is let go: pointer capture on a button fails in Firefox. */
  const follow = (onMove: (event: globalThis.PointerEvent) => void): void => {
    const stop = (): void => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };

  const startMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    event.currentTarget.focus();
    const start = toImage(event.nativeEvent);
    const from = region;
    if (start === undefined) return;
    follow((moved) => {
      const at = toImage(moved);
      if (at !== undefined) onChange(moveRegion(from, at[0] - start[0], at[1] - start[1], image));
    });
  };

  const startResize = (corner: Corner) => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const from = region;
    follow((moved) => {
      const at = toImage(moved);
      if (at !== undefined) onChange(dragCorner(from, corner, at[0], at[1], image, ratio));
    });
  };

  const moveByKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.target !== event.currentTarget) return;
    const step = arrowStep(event);
    if (step === undefined) return;
    event.preventDefault();
    onChange(moveRegion(region, step[0], step[1], image));
  };

  const resizeByKey = (corner: Corner) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = arrowStep(event);
    if (step === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    const left = corner === "top-left" || corner === "bottom-left";
    const top = corner === "top-left" || corner === "top-right";
    const px = (left ? region.x : region.x + region.width) + step[0];
    const py = (top ? region.y : region.y + region.height) + step[1];
    onChange(dragCorner(region, corner, px, py, image, ratio));
  };

  const percent = (value: number, of: number) => `${String((value / of) * 100)}%`;
  return (
    // Below 960px the section lets its parts join the tool's column, so the stage can stick.
    <section aria-label={label} className="flex flex-col gap-3 max-[959px]:contents">
      {stage(
        <div
          ref={frame}
          className="relative"
          style={{
            width: `min(100%, calc(${MAX_HEIGHT} * ${String(image.width)} / ${String(image.height)}))`,
          }}
        >
          <canvas
            ref={canvas}
            role="img"
            aria-label="The image"
            className="block h-auto w-full"
            style={{ aspectRatio: `${String(image.width)} / ${String(image.height)}` }}
          />
          {shade && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className={`absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.6)] ${shape === "circle" ? "rounded-full" : ""}`}
                style={{
                  left: percent(region.x, image.width),
                  top: percent(region.y, image.height),
                  width: percent(region.width, image.width),
                  height: percent(region.height, image.height),
                }}
              />
            </div>
          )}
          {others.map((other, index) => (
            <button
              key={other.name}
              type="button"
              aria-label={`Select ${other.name}`}
              onClick={() => {
                onSelect?.(index);
              }}
              className="absolute border-2 border-dashed border-header-fg/80 bg-header-fg/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
              style={{
                left: percent(other.region.x, image.width),
                top: percent(other.region.y, image.height),
                width: percent(other.region.width, image.width),
                height: percent(other.region.height, image.height),
              }}
            />
          ))}
          <div
            role="group"
            tabIndex={0}
            aria-label={`${label}: ${String(region.width)} × ${String(region.height)} px at ${String(region.x)}, ${String(region.y)}. Arrow keys move it.`}
            onPointerDown={startMove}
            onKeyDown={moveByKey}
            className={`absolute cursor-move touch-none border-2 border-header-fg outline-1 outline-mat focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${shape === "circle" ? "rounded-full" : ""}`}
            style={{
              left: percent(region.x, image.width),
              top: percent(region.y, image.height),
              width: percent(region.width, image.width),
              height: percent(region.height, image.height),
            }}
          >
            {shade && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0">
                {[1, 2].map((third) => (
                  <span key={third}>
                    <span
                      className="absolute inset-y-0 w-px bg-header-fg/50"
                      style={{ left: `${String((third * 100) / 3)}%` }}
                    />
                    <span
                      className="absolute inset-x-0 h-px bg-header-fg/50"
                      style={{ top: `${String((third * 100) / 3)}%` }}
                    />
                  </span>
                ))}
              </span>
            )}
            {CORNERS.map(({ corner, name, place }) => (
              <button
                key={corner}
                type="button"
                aria-label={`Resize from the ${name} corner`}
                onPointerDown={startResize(corner)}
                onKeyDown={resizeByKey(corner)}
                className={`absolute grid size-11 touch-none place-items-center ${place}`}
              >
                <span className="size-4 border-2 border-mat bg-header-fg" />
              </button>
            ))}
          </div>
        </div>,
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FIELDS.map(({ field, label: fieldName }) => (
          <div key={field}>
            <label htmlFor={`${id}-${field}`} className={fieldLabel}>
              {fieldName}
            </label>
            <input
              id={`${id}-${field}`}
              type="number"
              inputMode="numeric"
              min={field === "x" || field === "y" ? 0 : 1}
              max={field === "x" || field === "width" ? image.width : image.height}
              value={region[field]}
              onChange={(event) => {
                onChange(setField(region, field, event.target.valueAsNumber, image, ratio));
              }}
              className="mt-2 h-11 w-full border-2 border-field bg-sunk px-3 text-ink"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
