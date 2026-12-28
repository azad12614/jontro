import { detectFileType } from "@jontro/engine/file-type";
import { readBytes } from "@jontro/engine/read-bytes";
import { outputName } from "@jontro/engine/output/file-names";
import SignWorker from "@jontro/engine/sign/worker?worker";
import { useCallback, useEffect, useRef, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { PageRangeField, isValidPageRange } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { pagesInField, fieldText } from "@/lib/split";
import { fieldLabel } from "@/islands/shell/styles";

type SignatureSource = "upload" | "draw" | "type";

const SOURCES: readonly {
  readonly value: SignatureSource;
  readonly label: string;
  /** Shown under the option. Any hint makes the radio list a stacked two-line list. */
  readonly hint: string;
}[] = [
  { value: "upload", label: "Use a PNG", hint: "Upload a PNG signature image" },
  { value: "draw", label: "Draw it", hint: "Draw your signature in the box" },
  { value: "type", label: "Type it", hint: "Render typed text as a PNG" },
];

/** Sign PDF (PLAN.md v1.2 step 2): one PDF plus one PNG signature, placed at X, Y, width, height
 * in points from the lower-left corner of each chosen page. The signature can be uploaded as a
 * PNG, drawn on a canvas, or typed as text (rendered to a PNG client-side). It is placed by
 * dragging on the preview or by typing X/Y/width/height; the two stay in sync. */
export function SignTool() {
  const [pages, setPages] = useState("1-");
  const [source, setSource] = useState<SignatureSource>("upload");
  const [uploadFile, setUploadFile] = useState<File | undefined>(undefined);
  const [drawDataUrl, setDrawDataUrl] = useState<string | undefined>(undefined);
  const [typeText, setTypeText] = useState("Signature");
  const [typeFontSize, setTypeFontSize] = useState(40);
  const [signatureFile, setSignatureFile] = useState<File | undefined>(undefined);
  const [signatureError, setSignatureError] = useState<string | undefined>(undefined);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const drawRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const drawStart = useRef({ x: 0, y: 0 });
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new SignWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "sign-pdf",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
      setUploadFile(undefined);
      setDrawDataUrl(undefined);
      setTypeText("Signature");
      setSignatureFile(undefined);
      setSignatureError(undefined);
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("sign-pdf", pdf, page, width, rotation),
    [render],
  );

  /** Any change to the settings makes an old result stale. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  /** Turns a data URL into a File. */
  const dataUrlToFile = useCallback((dataUrl: string, name: string): File => {
    const comma = dataUrl.indexOf(",");
    const meta = dataUrl.slice(5, comma);
    const mime = meta.split(";")[0];
    const bstr = atob(dataUrl.slice(comma + 1));
    const n = bstr.length;
    const u8arr = new Uint8Array(n);
    for (let i = 0; i < n; i++) u8arr[i] = bstr.charCodeAt(i);
    return new File([u8arr], name, { type: mime ?? "image/png" });
  }, []);

  /** Renders typed text to a PNG File on a transparent canvas. */
  const typeToPngFile = useCallback(
    (text: string, fontSize: number): File => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("canvas not supported");
      context.font = `${String(fontSize)}px serif`;
      const metrics = context.measureText(text);
      canvas.width = Math.ceil(metrics.width) + 20;
      canvas.height = fontSize + 20;
      context.font = `${String(fontSize)}px serif`;
      context.fillStyle = "black";
      context.fillText(text, 10, fontSize + 6);
      return dataUrlToFile(canvas.toDataURL("image/png"), "signature.png");
    },
    [dataUrlToFile],
  );

  /** Picks the active signature File from the current source and inputs. */
  useEffect(() => {
    let next: File | undefined;
    if (source === "upload") {
      next = uploadFile;
    } else if (source === "draw") {
      next = drawDataUrl ? dataUrlToFile(drawDataUrl, "signature.png") : undefined;
    } else {
      next = typeText.trim() !== "" ? typeToPngFile(typeText, typeFontSize) : undefined;
    }
    setSignatureFile(next);
  }, [source, uploadFile, drawDataUrl, typeText, typeFontSize, dataUrlToFile, typeToPngFile]);

  const pickSignature = async (picked: File | undefined): Promise<void> => {
    dismiss();
    setUploadFile(undefined);
    setSignatureError(undefined);
    if (picked === undefined) return;
    const head = await readBytes(picked.slice(0, 32));
    if (head === undefined) {
      setSignatureError(`${picked.name} cannot be read. It may have been moved or deleted.`);
      return;
    }
    const type = detectFileType(head);
    if (type.ok && type.type === "png") setUploadFile(picked);
    else setSignatureError(`${picked.name} is not a PNG image.`);
  };

  const count = pageCount ?? 0;
  const chosen = pagesInField(pages, count);
  const firstChosen = [...chosen].sort((a, b) => a - b)[0] ?? 1;
  const positionError =
    width <= 0
      ? "Width must be more than 0."
      : height <= 0
        ? "Height must be more than 0."
        : x < 0
          ? "X must be 0 or more."
          : y < 0
            ? "Y must be 0 or more."
            : undefined;
  const ready =
    file !== undefined &&
    pageCount !== undefined &&
    signatureFile !== undefined &&
    signatureError === undefined &&
    positionError === undefined &&
    isValidPageRange(pages, count);
  const mark =
    signatureFile === undefined
      ? undefined
      : ({ kind: "image", file: signatureFile, x, y, width, height } as const);
  const options = { pages, x, y, width, height };

  /** Drag on the overlay moves the mark and updates the numeric inputs. */
  const onPositionChange = (newX: number, newY: number): void => {
    setX(newX);
    setY(newY);
    dismiss();
  };

  // -------- draw canvas --------

  const onDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setDrawing(true);
    const rect = e.currentTarget.getBoundingClientRect();
    drawStart.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || drawRef.current === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const context = drawRef.current.getContext("2d");
    if (context === null) return;
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "black";
    context.beginPath();
    context.moveTo(drawStart.current.x, drawStart.current.y);
    context.lineTo(nx, ny);
    context.stroke();
    drawStart.current = { x: nx, y: ny };
    captureDraw();
  };

  const onDrawPointerUp = (): void => {
    setDrawing(false);
    captureDraw();
  };

  const captureDraw = (): void => {
    const canvas = drawRef.current;
    if (canvas === null) return;
    setDrawDataUrl(canvas.toDataURL("image/png"));
  };

  const clearDraw = (): void => {
    const canvas = drawRef.current;
    if (canvas === null) return;
    const context = canvas.getContext("2d");
    if (context === null) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    setDrawDataUrl(undefined);
  };
  // -------- render --------

  const firstChosenSize = pageSize ?? { width: 0, height: 0 };

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray {...tray} />
        <CopyLossNote message={copyLossMessage(losses)} />
        {file !== undefined && pageCount !== undefined && pageSize !== undefined && (
          <>
            <OverlayPreview
              key={`preview-${String(file.id)}`}
              file={file.file}
              page={firstChosen}
              pageSize={firstChosenSize}
              render={renderPage}
              marks={mark === undefined ? [] : [mark]}
              onPositionChange={onPositionChange}
            />
            <PageList
              key={file.id}
              file={file.file}
              pages={filePages(count)}
              render={renderPage}
              chosen={chosen}
              onToggle={(page) => {
                const next = new Set(chosen);
                if (!next.delete(page)) next.add(page);
                change(setPages)(fieldText(next));
              }}
            />
          </>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Sign PDF"
            canRun={ready}
            onRun={() => {
              if (file === undefined || signatureFile === undefined) return;
              void run("sign-pdf", options, [file.file, signatureFile]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "signed"));
            }}
            againLabel="Sign another PDF"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {pageCount !== undefined && (
          <>
            <PageRangeField
              value={pages}
              onChange={change(setPages)}
              pageCount={pageCount}
              label="Pages to sign"
            />
            <div>
              <RadioGroup
                legend="Signature source"
                options={SOURCES}
                value={source}
                onChange={change(setSource)}
              />
              {source === "upload" ? (
                <>
                  <div>
                    <span className={fieldLabel}>PNG file</span>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <label htmlFor="signature" className={`${secondaryButton} cursor-pointer`}>
                        Choose a PNG
                      </label>
                      <input
                        id="signature"
                        type="file"
                        accept="image/png"
                        className="sr-only"
                        onChange={(event) => {
                          void pickSignature(event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                      <span className="text-sm text-muted">
                        {uploadFile?.name ?? "No signature chosen"}
                      </span>
                    </div>
                    {signatureError !== undefined && (
                      <p role="alert" className="mt-1.5 text-[0.8125rem] font-semibold text-error">
                        {signatureError}
                      </p>
                    )}
                  </div>
                </>
              ) : source === "draw" ? (
                <>
                  <div>
                    <span className={fieldLabel}>Draw your signature</span>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={clearDraw}
                        className={`${secondaryButton} px-3 text-[0.875rem]`}
                      >
                        Clear
                      </button>
                    </div>
                    <div className="relative mt-2 border-2 border-line bg-sunk">
                      <canvas
                        ref={drawRef}
                        width={300}
                        height={150}
                        className="block cursor-crosshair touch-none"
                        onPointerDown={onDrawPointerDown}
                        onPointerMove={onDrawPointerMove}
                        onPointerUp={onDrawPointerUp}
                        onPointerLeave={onDrawPointerUp}
                      />
                    </div>
                    {drawDataUrl === undefined && (
                      <p className="mt-2 text-[0.8125rem] text-muted">
                        Draw your signature in the box above.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <TextField
                    label="Signature text"
                    value={typeText}
                    onChange={change(setTypeText)}
                  />
                  <TextField
                    label="Size (points)"
                    value={String(typeFontSize)}
                    inputMode="numeric"
                    onChange={change((value) => {
                      setTypeFontSize(Number(value));
                    })}
                  />
                </>
              )}
            </div>
            <TextField
              label="X (points)"
              value={String(x)}
              inputMode="numeric"
              onChange={change((value) => {
                setX(Number(value));
              })}
              error={x < 0 ? "X must be 0 or more." : undefined}
            />
            <TextField
              label="Y (points)"
              value={String(y)}
              inputMode="numeric"
              onChange={change((value) => {
                setY(Number(value));
              })}
              error={y < 0 ? "Y must be 0 or more." : undefined}
            />
            <TextField
              label="Width (points)"
              value={String(width)}
              inputMode="numeric"
              onChange={change((value) => {
                setWidth(Number(value));
              })}
              error={positionError}
            />
            <TextField
              label="Height (points)"
              value={String(height)}
              inputMode="numeric"
              onChange={change((value) => {
                setHeight(Number(value));
              })}
              error={positionError}
            />
            <p className="-mt-2 text-[0.8125rem] text-muted">
              Drag the signature on the preview, or type X/Y/width/height in points from the
              lower-left corner of the page. The two stay in sync.
            </p>
          </>
        )}
      </SidePanel>
    </div>
  );
}
