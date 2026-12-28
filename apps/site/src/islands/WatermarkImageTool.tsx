import { detectFileType } from "@jontro/engine/file-type";
import { readBytes } from "@jontro/engine/read-bytes";
import { drawMark, type Mark } from "@jontro/engine/watermark-image/mark";
import type { FileInfo } from "@jontro/engine/worker/protocol";
import WatermarkImageWorker from "@jontro/engine/watermark-image/worker?worker";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { OutputFormatPicker } from "@/islands/shell/OutputFormatPicker";
import { PositionGrid } from "@/islands/shell/PositionGrid";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { STAGE_COLUMNS } from "@/islands/shell/PhotoStage";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { fieldLabel } from "@/islands/shell/styles";
import { TextField } from "@/islands/shell/TextField";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles, namedOutputs } from "@/lib/download";
import {
  DEFAULT_OUTPUT,
  formatOf,
  IMAGE_MIME,
  imageOutputNames,
  type ImageOutput,
  outputOptions,
} from "@/lib/image-output";
import { previewBitmap } from "@/lib/preview-bitmap";
import { loadFonts, textError } from "@/lib/text-fonts";
import { filesLossMessage } from "@/lib/pdf-text";
import {
  type Color,
  COLORS,
  type Kind,
  KINDS,
  MAX_TEXT,
  PLACES,
  type Size,
  SIZES,
} from "@/lib/watermark";
import { INPUT_LIMITS } from "@/lib/limits";

interface ImageFile extends TrayFile {
  readonly info: FileInfo;
}

type Layout = "one" | "tile";

const LAYOUTS: readonly { readonly value: Layout; readonly label: string }[] = [
  { value: "one", label: "One mark" },
  { value: "tile", label: "Tile across the image" },
];
const SCALES = [
  { value: 0.25, label: "25%" },
  { value: 0.5, label: "50%" },
  { value: 0.75, label: "75%" },
] as const;
const ANGLES = [
  { value: 0, label: "0°" },
  { value: 45, label: "45°" },
  { value: 90, label: "90°" },
] as const;
const ACCEPT = "image/jpeg,image/png,image/webp,image/bmp,image/gif";
/** The preview's longest side. */
const PREVIEW_SIDE = 800;

/**
 * Watermark for images (PRD tool 20, M3 step 8, D-109): the PDF Watermark's controls and words, with
 * sizes as a share of each image's width, a tile layout, Latin and Bangla text (D-090) and a batch.
 * The preview shows the first image, drawn by the same `drawMark` as the run. It is the only
 * picture: a Before and After pair would repeat it (D-132, F6).
 */
export function WatermarkImageTool() {
  const [files, setFiles] = useState<readonly ImageFile[]>([]);
  const [checking, setChecking] = useState(0);
  const [kind, setKind] = useState<Kind>("text");
  const [text, setText] = useState("DRAFT");
  const [size, setSize] = useState<Size>("large");
  const [color, setColor] = useState<Color>("gray");
  const [markFile, setMarkFile] = useState<File>();
  const [markImage, setMarkImage] = useState<ImageBitmap>();
  const [markError, setMarkError] = useState<string>();
  const [fontError, setFontError] = useState<string>();
  const [scale, setScale] = useState<(typeof SCALES)[number]["value"]>(0.5);
  const [opacity, setOpacity] = useState(30);
  const [angle, setAngle] = useState<(typeof ANGLES)[number]["value"]>(45);
  const [layout, setLayout] = useState<Layout>("one");
  const [place, setPlace] = useState(4);
  const [output, setOutput] = useState<ImageOutput>(DEFAULT_OUTPUT);
  const [photo, setPhoto] = useState<ImageBitmap>();
  const opacityId = useId();
  const markId = useId();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new WatermarkImageWorker());
  // Batches of added files are checked one after another, in the Worker's one-job slot.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const add = (added: File[]): void => {
    const batch = toTrayFiles(added);
    const [first] = batch;
    if (files.length === 0 && first !== undefined) {
      setOutput((current) => ({ ...current, format: formatOf(first.file) }));
    }
    setChecking((count) => count + batch.length);
    queue.current = queue.current.then(async () => {
      reset();
      for (const file of batch) {
        const info = await inspect("watermark-image", file.file);
        if (info !== undefined) setFiles((list) => [...list, { ...file, info }]);
        setChecking((count) => count - 1);
      }
    });
  };

  /** A changed list or setting makes an old result stale. A run that is going stops. */
  const changed = (): void => {
    if (state.phase === "working") reset();
    else dismiss();
  };
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      changed();
    };

  const pickMark = async (picked: File | undefined): Promise<void> => {
    changed();
    setMarkFile(undefined);
    setMarkError(undefined);
    if (picked === undefined) return;
    const head = await readBytes(picked.slice(0, 32));
    if (head === undefined) {
      setMarkError(`${picked.name} cannot be read. It may have been moved or deleted.`);
      return;
    }
    const type = detectFileType(head);
    if (type.ok && type.type !== "pdf") setMarkFile(picked);
    else setMarkError(`${picked.name} is not a JPG, PNG, WebP, BMP or GIF image.`);
  };

  // The mark image, decoded for the preview.
  useEffect(() => {
    if (markFile === undefined) return undefined;
    let live = true;
    let decoded: ImageBitmap | undefined;
    void createImageBitmap(markFile).then(
      (bitmap) => {
        decoded = bitmap;
        if (live) setMarkImage(bitmap);
        else bitmap.close();
      },
      () => {
        if (live) setMarkError(`${markFile.name} cannot be drawn. It may be damaged.`);
      },
    );
    return () => {
      live = false;
      setMarkImage(undefined);
      decoded?.close();
    };
  }, [markFile]);

  // The first image, drawn small for the preview.
  const firstFile = files[0]?.file;
  useEffect(() => {
    if (firstFile === undefined) return undefined;
    let live = true;
    let decoded: ImageBitmap | undefined;
    void previewBitmap(firstFile, PREVIEW_SIDE).then(
      ({ bitmap }) => {
        decoded = bitmap;
        if (live) setPhoto(bitmap);
        else bitmap.close();
      },
      () => undefined,
    );
    return () => {
      live = false;
      setPhoto(undefined);
      decoded?.close();
    };
  }, [firstFile]);

  const textProblem = textError(text);
  const spot: Mark["place"] = layout === "tile" ? "tile" : place;
  const mark = useMemo((): Mark | undefined => {
    const common = { opacity: opacity / 100, angle, place: spot };
    if (kind === "text") {
      return textProblem === undefined ? { ...common, kind, text, size, color } : undefined;
    }
    return markImage === undefined ? undefined : { ...common, kind, scale };
  }, [kind, text, size, color, scale, opacity, angle, spot, textProblem, markImage]);

  // The preview: the first image with the mark, drawn on a fresh canvas each time (WebKit keeps a
  // canvas's first font, D-090), after the fonts are in.
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = canvas.current;
    if (photo === undefined || target === null) return undefined;
    const stop = new AbortController();
    void (async () => {
      if (mark?.kind === "text") {
        try {
          await loadFonts("hind-siliguri");
        } catch {
          if (!stop.signal.aborted)
            setFontError("The fonts could not load. Reload the page and try again.");
          return;
        }
      }
      if (stop.signal.aborted) return;
      const drawing = new OffscreenCanvas(photo.width, photo.height);
      const context = drawing.getContext("2d");
      if (context === null) return;
      context.drawImage(photo, 0, 0);
      if (mark !== undefined) drawMark(context, photo.width, photo.height, mark, markImage);
      target.width = photo.width;
      target.height = photo.height;
      target.getContext("2d")?.drawImage(drawing, 0, 0);
    })();
    return () => {
      stop.abort();
    };
  }, [photo, markImage, mark]);

  const results = state.phase === "done" ? state.outputs : undefined;
  const count = files.length;
  return (
    <div className={STAGE_COLUMNS.wrapper}>
      <div className={STAGE_COLUMNS.work}>
        <InputTray
          files={files}
          addLabel="Add images"
          accept={ACCEPT}
          limits={INPUT_LIMITS.image}
          onAdd={add}
          onRemove={(id) => {
            setFiles((list) => list.filter((file) => file.id !== id));
            changed();
          }}
        />
        <CopyLossNote
          message={filesLossMessage(
            files.map((file) => ({ name: file.file.name, losses: file.info.losses })),
          )}
        />
        {firstFile !== undefined && (
          // On narrow screens the preview stays in view while the options scroll (D-132, F5).
          <figure className="flex flex-col gap-2 bg-ground max-[959px]:sticky max-[959px]:top-0 max-[959px]:z-20">
            <figcaption className="text-[0.9375rem] text-muted">
              Preview{count > 1 ? `: ${firstFile.name} (the first image)` : ""}
            </figcaption>
            <div className="flex h-[520px] items-center justify-center border-2 border-line bg-sunk p-2 max-[959px]:h-[35vh]">
              {photo === undefined ? (
                <span className="text-muted">Drawing the preview…</span>
              ) : (
                <canvas
                  ref={canvas}
                  role="img"
                  aria-label="Preview with the watermark"
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
          </figure>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel={count > 1 ? `Watermark ${String(count)} images` : "Add watermark"}
            canRun={count > 0 && checking === 0 && mark !== undefined}
            onRun={() => {
              if (mark === undefined) return;
              const images = files.map((file) => file.file);
              void (async () => {
                let lead: readonly File[];
                if (mark.kind === "image") {
                  if (markFile === undefined) return;
                  lead = [markFile];
                } else {
                  try {
                    lead = await loadFonts("hind-siliguri");
                  } catch {
                    setFontError("The fonts could not load. Reload the page and try again.");
                    return;
                  }
                }
                await run(
                  "watermark-image",
                  { mark, output: outputOptions(output, location.search) },
                  [...lead, ...images],
                );
              })();
            }}
            onCancel={reset}
            downloadLabel={
              count > 1
                ? `Download ZIP (${String(count)} images)`
                : `Download ${output.format.toUpperCase()}`
            }
            onDownload={() => {
              if (results === undefined) return;
              const names = imageOutputNames(
                files.map((file) => file.file.name),
                "watermarked",
                output.format,
              );
              const outputs = namedOutputs(results, names, `.${output.format}`);
              downloadFiles(outputs, IMAGE_MIME[output.format], "watermarked-images.zip");
            }}
            againLabel="Watermark other images"
            onAgain={() => {
              setFiles([]);
              reset();
            }}
          />
        }
      >
        <RadioGroup
          legend="Mark"
          options={KINDS}
          value={kind}
          ink="image"
          onChange={change(setKind)}
        />
        {kind === "text" ? (
          <>
            <TextField
              label="Text"
              value={text}
              maxLength={MAX_TEXT}
              onChange={change(setText)}
              error={textProblem}
            />
            <RadioGroup
              legend="Size"
              options={SIZES}
              value={size}
              ink="image"
              onChange={change(setSize)}
            />
            <RadioGroup
              legend="Colour"
              options={COLORS}
              value={color}
              ink="image"
              onChange={change(setColor)}
            />
          </>
        ) : (
          <>
            <div>
              <span className={fieldLabel}>Image</span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <label htmlFor={markId} className={`${secondaryButton} cursor-pointer`}>
                  Choose the mark image
                </label>
                <input
                  id={markId}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  onChange={(event) => {
                    void pickMark(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <span className="text-sm text-muted">{markFile?.name ?? "No image chosen"}</span>
              </div>
              {markError !== undefined && (
                <p role="alert" className="mt-1.5 text-[0.8125rem] font-semibold text-error">
                  {markError}
                </p>
              )}
            </div>
            <RadioGroup
              legend="Image size, of the image width"
              options={SCALES}
              value={scale}
              ink="image"
              onChange={change(setScale)}
            />
          </>
        )}
        <div>
          <label htmlFor={opacityId} className={fieldLabel}>
            Opacity {opacity}%
          </label>
          <input
            id={opacityId}
            type="range"
            min={10}
            max={100}
            step={10}
            value={opacity}
            onChange={(event) => {
              change(setOpacity)(Number(event.target.value));
            }}
            className="mt-2 h-11 w-full accent-image"
          />
        </div>
        <RadioGroup
          legend="Angle"
          options={ANGLES}
          value={angle}
          ink="image"
          onChange={change(setAngle)}
        />
        <RadioGroup
          legend="Layout"
          options={LAYOUTS}
          value={layout}
          ink="image"
          onChange={change(setLayout)}
        />
        {layout === "one" && (
          <PositionGrid
            places={PLACES.map((name, index) => ({ spot: index, name }))}
            value={place}
            ink="image"
            onChange={change(setPlace)}
          />
        )}
        <OutputFormatPicker
          value={output}
          onChange={(value) => {
            setOutput(value);
            changed();
          }}
        />
        {fontError !== undefined && (
          <p role="alert" className="text-[0.8125rem] font-semibold text-error">
            {fontError}
          </p>
        )}
      </SidePanel>
    </div>
  );
}
