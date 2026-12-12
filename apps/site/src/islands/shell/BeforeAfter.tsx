import { useEffect, useRef, useState } from "react";

import { secondaryButton } from "@/islands/shell/RunPanel";
import { formatFileSize } from "@/lib/file-size";

/** The longest side the preview draws: about twice its box, so it stays sharp on dense screens. */
const PREVIEW_SIDE = 600;

/**
 * One image of a preview, with its file size and pixel size: a side of Before and after, or a
 * single result. The image is decoded and drawn on a canvas, as page thumbnails are: the
 * CSP allows no blob: images, and the decode applies EXIF orientation like the engine does.
 */
export function ImageFigure({
  title,
  blob,
  note,
}: {
  title: string;
  blob: Blob | undefined;
  note?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<string>();
  useEffect(() => {
    if (blob === undefined) return undefined;
    let live = true;
    void createImageBitmap(blob).then(
      (bitmap) => {
        const target = canvas.current;
        if (live && target !== null) {
          const scale = Math.min(1, PREVIEW_SIDE / Math.max(bitmap.width, bitmap.height));
          target.width = Math.max(1, Math.round(bitmap.width * scale));
          target.height = Math.max(1, Math.round(bitmap.height * scale));
          target.getContext("2d")?.drawImage(bitmap, 0, 0, target.width, target.height);
          setSize(`${String(bitmap.width)} × ${String(bitmap.height)} px`);
        }
        bitmap.close();
      },
      () => {
        if (live) setSize("cannot show this image");
      },
    );
    return () => {
      live = false;
    };
  }, [blob]);
  return (
    <figure className="flex min-w-0 flex-[1_1_220px] flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-[0.9375rem]">
        <span className="font-semibold text-ink">{title}</span>
        {blob !== undefined && (
          <span className="text-muted">
            {[formatFileSize(blob.size), size, note].filter(Boolean).join(" · ")}
          </span>
        )}
      </figcaption>
      <div className="flex h-60 items-center justify-center border-2 border-line bg-sunk p-2">
        {blob === undefined ? (
          <span className="text-muted">Run the tool to see the result</span>
        ) : (
          <canvas
            ref={canvas}
            role="img"
            aria-label={title}
            className="max-h-full max-w-full object-contain"
          />
        )}
      </div>
    </figure>
  );
}

/** "40% smaller" or "12% bigger": the change from the original's size. */
function sizeChange(before: number, after: number): string {
  const percent = Math.round((1 - after / before) * 100);
  if (percent === 0) return "about the same size";
  return percent > 0 ? `${String(percent)}% smaller` : `${String(-percent)}% bigger`;
}

/**
 * Before and after (M3 step 4a): one image at a time, the original next to the result, each with its
 * file size and pixel size. Several images get Previous and Next.
 */
export function BeforeAfter({
  files,
  results,
  resultType,
}: {
  readonly files: readonly File[];
  /** One per file, in order, once the run is done. */
  readonly results: readonly Uint8Array<ArrayBuffer>[] | undefined;
  readonly resultType: string;
}) {
  const [at, setAt] = useState(0);
  const index = Math.min(at, files.length - 1);
  const file = files[index];
  const bytes = results?.[index];
  const [result, setResult] = useState<Blob>();
  useEffect(() => {
    setResult(bytes === undefined ? undefined : new Blob([bytes], { type: resultType }));
  }, [bytes, resultType]);
  if (file === undefined) return null;
  return (
    <section aria-label="Before and after" className="flex flex-col gap-3">
      {files.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[0.9375rem] text-ink">
            {file.name}{" "}
            <span className="text-muted">{`(${String(index + 1)} of ${String(files.length)})`}</span>
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              className={secondaryButton}
              disabled={index === 0}
              onClick={() => {
                setAt(index - 1);
              }}
            >
              Previous image
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={index === files.length - 1}
              onClick={() => {
                setAt(index + 1);
              }}
            >
              Next image
            </button>
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-4">
        {/* Keyed by image, so a pixel size never shows under the wrong image. */}
        <ImageFigure key={`before-${String(index)}`} title="Before" blob={file} />
        <ImageFigure
          key={`after-${String(index)}`}
          title="After"
          blob={result}
          {...(result === undefined ? {} : { note: sizeChange(file.size, result.size) })}
        />
      </div>
    </section>
  );
}
