import FaviconWorker from "@jontro/engine/favicon/worker?worker";
import { useEffect, useId, useRef, useState } from "react";

import { CopyButton } from "@/islands/shell/CopyButton";
import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { INPUT_LIMITS } from "@/lib/limits";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel } from "@/islands/shell/RunPanel";
import { fieldLabel } from "@/islands/shell/styles";
import { useSingleFile } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadFiles } from "@/lib/download";
import { FAVICON_HTML, FAVICON_NAMES, MANIFEST_NAME, webManifest } from "@/lib/favicon";
import { copyLossMessage } from "@/lib/pdf-text";

type Background = "transparent" | "colour";

const BACKGROUNDS: readonly { readonly value: Background; readonly label: string }[] = [
  { value: "transparent", label: "See-through" },
  { value: "colour", label: "Colour" },
];
/** The icons shown after the run, at their own size: output index and caption. */
const SHOWN = [
  { index: 1, caption: "16 × 16" },
  { index: 2, caption: "32 × 32" },
  { index: 3, caption: "180 × 180 (Apple)" },
] as const;

/** One PNG drawn on a canvas at its own size (the CSP allows no blob: images, D-099). */
function Icon({
  bytes,
  caption,
}: {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly caption: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    void createImageBitmap(new Blob([bytes], { type: "image/png" })).then((bitmap) => {
      const target = canvas.current;
      if (live && target !== null) {
        target.width = bitmap.width;
        target.height = bitmap.height;
        target.getContext("2d")?.drawImage(bitmap, 0, 0);
      }
      bitmap.close();
    });
    return () => {
      live = false;
    };
  }, [bytes]);
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="grid min-h-[196px] place-items-center border-2 border-line bg-sunk p-2">
        <canvas ref={canvas} role="img" aria-label={`Icon ${caption}`} />
      </div>
      <figcaption className="text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}

/**
 * Favicon and ICO (PRD tool 25, M3 step 9, D-111). One image, fitted whole inside the square on a
 * see-through or chosen background. Out: favicon.ico (16, 32, 48, 256), five PNG sizes and a web
 * manifest in one ZIP, plus the HTML to paste.
 */
export function FaviconTool() {
  const [background, setBackground] = useState<Background>("transparent");
  const [colour, setColour] = useState("#ffffff");
  const colourId = useId();
  const snippetId = useId();
  const { state, run, inspect, reset, dismiss } = useToolRunner(() => new FaviconWorker());
  const { file, info, choose, tray } = useSingleFile({
    limits: INPUT_LIMITS.image,
    tool: "favicon",
    inspect,
    reset,
    addLabel: "Add an image",
    accept: "image/jpeg,image/png,image/webp,image/bmp,image/gif",
  });

  const results = state.phase === "done" ? state.outputs : undefined;
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={info === undefined ? undefined : copyLossMessage(info.losses)} />
        {results !== undefined && (
          <>
            <div className="flex flex-wrap items-end gap-4">
              {SHOWN.map(({ index, caption }) => {
                const bytes = results[index];
                return bytes === undefined ? null : (
                  <Icon key={index} bytes={bytes} caption={caption} />
                );
              })}
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label htmlFor={snippetId} className={fieldLabel}>
                  HTML for your page&apos;s head
                </label>
                <CopyButton label="Copy HTML" text={FAVICON_HTML} what="the HTML" />
              </div>
              <textarea
                id={snippetId}
                readOnly
                rows={5}
                value={FAVICON_HTML}
                className="mt-2 w-full border-2 border-field bg-sunk p-3 font-data text-sm text-ink"
              />
              <p className="mt-1.5 text-[0.8125rem] text-muted">
                Put the files from the ZIP at your site&apos;s root.
              </p>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        <RadioGroup
          legend="Background"
          options={BACKGROUNDS}
          value={background}
          ink="image"
          onChange={(value) => {
            setBackground(value);
            dismiss();
          }}
        />
        {background === "colour" && (
          <div>
            <label htmlFor={colourId} className={fieldLabel}>
              Background colour
            </label>
            <input
              id={colourId}
              type="color"
              value={colour}
              onChange={(event) => {
                const value = event.target.value;
                if (/^#[0-9a-f]{6}$/i.test(value)) {
                  setColour(value);
                  dismiss();
                }
              }}
              className="mt-2 block h-11 w-20 cursor-pointer border-2 border-line bg-field"
            />
          </div>
        )}
        <p className="text-[0.8125rem] text-muted">
          The whole image fits inside the square. A square image fills it. The Apple icon gets white
          where it would be see-through, as iPhones show that part black.
        </p>
        <RunPanel
          state={state}
          runLabel="Make favicon"
          canRun={file !== undefined && info !== undefined}
          onRun={() => {
            if (file === undefined) return;
            void run("favicon", { background: background === "colour" ? colour : "transparent" }, [
              file.file,
            ]);
          }}
          onCancel={reset}
          downloadLabel="Download ZIP"
          onDownload={() => {
            if (results === undefined) return;
            const files = FAVICON_NAMES.flatMap((name, index) => {
              const bytes = results[index];
              return bytes === undefined ? [] : [{ name, bytes }];
            });
            const manifest = new TextEncoder().encode(webManifest());
            downloadFiles(
              [...files, { name: MANIFEST_NAME, bytes: new Uint8Array(manifest) }],
              "application/zip",
              "favicon.zip",
            );
          }}
          againLabel="Make another favicon"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
