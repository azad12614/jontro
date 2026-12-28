import { outputName } from "@jontro/engine/output/file-names";
import type { EditColor, EditSpec } from "@jontro/engine/edit/edit";
import EditWorker from "@jontro/engine/edit/worker?worker";
import { useCallback, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview, type OverlayMark } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { PageRangeField } from "@/islands/shell/PageRangeField";
import { RadioGroup } from "@/islands/shell/RadioGroup";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldLabel } from "@/islands/shell/styles";

interface EditItem {
  readonly id: number;
  readonly spec: EditSpec;
  /** Only set for image edits. */
  readonly imageFile?: File;
}

type Kind = EditSpec["kind"];

const KINDS: readonly { readonly value: Kind; readonly label: string }[] = [
  { value: "text", label: "Text" },
  { value: "rectangle", label: "Rectangle" },
  { value: "ellipse", label: "Ellipse" },
  { value: "line", label: "Line" },
  { value: "arrow", label: "Arrow" },
  { value: "image", label: "Image" },
];

const COLORS: readonly {
  readonly value: "red" | "blue" | "green" | "black";
  readonly label: string;
  readonly color: EditColor;
}[] = [
  { value: "red", label: "Red", color: { r: 1, g: 0, b: 0 } },
  { value: "blue", label: "Blue", color: { r: 0, g: 0, b: 1 } },
  { value: "green", label: "Green", color: { r: 0, g: 0.5, b: 0 } },
  { value: "black", label: "Black", color: { r: 0, g: 0, b: 0 } },
];

/** Edit PDF (PLAN.md v1.2 step 4): add text, shapes and images to chosen pages. */
export function EditTool() {
  const [pages, setPages] = useState("1-");
  const [edits, setEdits] = useState<EditItem[]>([]);
  const [nextEditId, setNextEditId] = useState(1);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [kind, setKind] = useState<Kind>("text");
  const [colorKey, setColorKey] = useState<"red" | "blue" | "green" | "black">("red");
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [x2, setX2] = useState(0);
  const [y2, setY2] = useState(0);
  const [text, setText] = useState("");
  const [size, setSize] = useState(24);
  const [border, setBorder] = useState(2);
  const [imageFile, setImageFile] = useState<File | undefined>(undefined);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new EditWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "edit-pdf",
    inspect,
    reset,
    onChoose: () => {
      setPages("1-");
      setEdits([]);
      setNextEditId(1);
      setEditingId(null);
      setImageFile(undefined);
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("edit-pdf", pdf, page, width, rotation),
    [render],
  );

  const color: EditColor = COLORS.find((c) => c.value === colorKey)?.color ?? { r: 1, g: 0, b: 0 };

  /** Converts an edit spec to an overlay mark for the preview. */
  const specToMark = (spec: EditSpec, imgFile?: File): OverlayMark | undefined => {
    switch (spec.kind) {
      case "image":
        if (imgFile === undefined) return undefined;
        return {
          kind: "image",
          file: imgFile,
          x: spec.x,
          y: spec.y,
          width: spec.width,
          height: spec.height,
        };
      case "text":
        return {
          kind: "text",
          text: spec.text,
          x: spec.x,
          y: spec.y,
          size: spec.size,
          color: spec.color,
        };
      case "rectangle":
        return {
          kind: "rectangle",
          x: spec.x,
          y: spec.y,
          width: spec.width,
          height: spec.height,
          color: spec.color,
          border: spec.border,
        };
      case "ellipse":
        return {
          kind: "ellipse",
          x: spec.x,
          y: spec.y,
          width: spec.width,
          height: spec.height,
          color: spec.color,
        };
      case "line":
        return {
          kind: "line",
          x1: spec.x1,
          y1: spec.y1,
          x2: spec.x2,
          y2: spec.y2,
          color: spec.color,
          width: spec.width,
        };
      case "arrow":
        return {
          kind: "arrow",
          x1: spec.x1,
          y1: spec.y1,
          x2: spec.x2,
          y2: spec.y2,
          color: spec.color,
          width: spec.width,
        };
      default:
        return undefined;
    }
  };

  const marks: readonly OverlayMark[] = edits
    .map((edit) => specToMark(edit.spec, edit.imageFile))
    .filter((mark): mark is OverlayMark => mark !== undefined);

  const count = pageCount ?? 0;
  const ready = file !== undefined && pageCount !== undefined;

  /** Image edits in the order they were added; their imageIndex is their ordinal among image edits. */
  const imageEdits = edits.filter((e) => e.spec.kind === "image");

  const options = {
    pages,
    edits: edits.map((e) => {
      if (e.spec.kind !== "image") return e.spec;
      return { ...e.spec, imageIndex: imageEdits.findIndex((item) => item.id === e.id) };
    }),
  };

  /** Image inputs in imageIndex order. */
  const imageInputs = imageEdits.map((e) => e.imageFile).filter((f): f is File => f !== undefined);

  /** Any change to the form makes an old result stale. */
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T): void => {
      set(value);
      dismiss();
    };

  const pickImage = (picked: File | undefined): void => {
    dismiss();
    setImageFile(picked);
  };

  const specFromForm = (): EditSpec | undefined => {
    switch (kind) {
      case "text":
        if (text.trim() === "") return undefined;
        return { kind: "text", x, y, text, size, color };
      case "rectangle":
        if (width <= 0 || height <= 0) return undefined;
        return { kind: "rectangle", x, y, width, height, color, border };
      case "ellipse":
        if (width <= 0 || height <= 0) return undefined;
        return { kind: "ellipse", x, y, width, height, color };
      case "line":
        return {
          kind: "line",
          x1: x,
          y1: y,
          x2: x2,
          y2: y2,
          color,
          width: border,
        };
      case "arrow":
        return {
          kind: "arrow",
          x1: x,
          y1: y,
          x2: x2,
          y2: y2,
          color,
          width: border,
        };
      case "image":
        if (imageFile === undefined || width <= 0 || height <= 0) return undefined;
        return {
          kind: "image",
          x,
          y,
          width,
          height,
          imageIndex: edits.filter((e) => e.spec.kind === "image").length,
        };
      default:
        return undefined;
    }
  };

  const startEdit = (item: EditItem): void => {
    setEditingId(item.id);
    setKind(item.spec.kind);
    if (item.spec.kind !== "image") {
      const specColor = item.spec.color;
      const match = COLORS.find(
        (c) => c.color.r === specColor.r && c.color.g === specColor.g && c.color.b === specColor.b,
      );
      setColorKey(match?.value ?? "red");
    }
    if (item.spec.kind === "line" || item.spec.kind === "arrow") {
      setX(item.spec.x1);
      setY(item.spec.y1);
    } else {
      setX(item.spec.x);
      setY(item.spec.y);
    }
    setWidth("width" in item.spec ? item.spec.width : 0);
    setHeight("height" in item.spec ? item.spec.height : 0);
    setX2("x2" in item.spec ? item.spec.x2 : 0);
    setY2("y2" in item.spec ? item.spec.y2 : 0);
    setText("text" in item.spec ? item.spec.text : "");
    setSize("size" in item.spec ? item.spec.size : 24);
    setBorder("border" in item.spec ? item.spec.border : 2);
    setImageFile(item.imageFile);
  };

  const addEdit = (): void => {
    const spec = specFromForm();
    if (spec === undefined) return;
    setEdits((before) => [
      ...before,
      imageFile !== undefined ? { id: nextEditId, spec, imageFile } : { id: nextEditId, spec },
    ]);
    setNextEditId((n) => n + 1);
    setEditingId(null);
    setImageFile(undefined);
    dismiss();
  };

  const saveEdit = (): void => {
    if (editingId === null) return;
    const spec = specFromForm();
    if (spec === undefined) return;
    setEdits((before) =>
      before.map((item) =>
        item.id === editingId
          ? imageFile !== undefined
            ? { ...item, spec, imageFile }
            : { ...item, spec }
          : item,
      ),
    );
    setEditingId(null);
    setImageFile(undefined);
    dismiss();
  };

  const deleteEdit = (id: number): void => {
    setEdits((before) => before.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
    dismiss();
  };

  const runDisabled = edits.length === 0;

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
              page={1}
              pageSize={pageSize}
              render={renderPage}
              marks={marks}
            />
            <PageList
              key={file.id}
              file={file.file}
              pages={filePages(count)}
              render={renderPage}
              chosen={new Set([1])}
            />
          </>
        )}
      </div>
      <SidePanel
        footer={
          <RunPanel
            state={state}
            runLabel="Edit PDF"
            canRun={ready && !runDisabled}
            onRun={() => {
              if (file === undefined) return;
              const inputs = imageInputs.length > 0 ? [file.file, ...imageInputs] : [file.file];
              void run("edit-pdf", options, inputs);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "edited"));
            }}
            againLabel="Edit another PDF"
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
              label="Pages to edit"
            />
            <div>
              <span className={fieldLabel}>Add or edit an item</span>
              <RadioGroup
                legend="Item type"
                options={KINDS}
                value={kind}
                onChange={change(setKind)}
              />
              {editingId === null ? (
                <>
                  {kind === "image" ? (
                    <>
                      <div>
                        <span className={fieldLabel}>Image file</span>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <label
                            htmlFor="edit-image"
                            className={`${secondaryButton} cursor-pointer`}
                          >
                            Choose a PNG or JPG
                          </label>
                          <input
                            id="edit-image"
                            type="file"
                            accept="image/png,image/jpeg"
                            className="sr-only"
                            onChange={(event) => {
                              pickImage(event.target.files?.[0]);
                              event.target.value = "";
                            }}
                          />
                          <span className="text-sm text-muted">
                            {imageFile?.name ?? "No image chosen"}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : null}
                  <TextField
                    label="X (points)"
                    value={String(x)}
                    inputMode="numeric"
                    onChange={change((value) => {
                      setX(Number(value));
                    })}
                  />
                  <TextField
                    label="Y (points)"
                    value={String(y)}
                    inputMode="numeric"
                    onChange={change((value) => {
                      setY(Number(value));
                    })}
                  />
                  {(kind === "rectangle" || kind === "ellipse" || kind === "image") && (
                    <>
                      <TextField
                        label="Width (points)"
                        value={String(width)}
                        inputMode="numeric"
                        onChange={change((value) => {
                          setWidth(Number(value));
                        })}
                      />
                      <TextField
                        label="Height (points)"
                        value={String(height)}
                        inputMode="numeric"
                        onChange={change((value) => {
                          setHeight(Number(value));
                        })}
                      />
                    </>
                  )}
                  {(kind === "line" || kind === "arrow") && (
                    <>
                      <TextField
                        label="X2 (points)"
                        value={String(x2)}
                        inputMode="numeric"
                        onChange={change((value) => {
                          setX2(Number(value));
                        })}
                      />
                      <TextField
                        label="Y2 (points)"
                        value={String(y2)}
                        inputMode="numeric"
                        onChange={change((value) => {
                          setY2(Number(value));
                        })}
                      />
                    </>
                  )}
                  {kind === "text" && (
                    <>
                      <TextField label="Text" value={text} onChange={change(setText)} />
                      <TextField
                        label="Size (points)"
                        value={String(size)}
                        inputMode="numeric"
                        onChange={change((value) => {
                          setSize(Number(value));
                        })}
                      />
                    </>
                  )}
                  <RadioGroup
                    legend="Colour"
                    options={COLORS.map((c) => ({ value: c.value, label: c.label }))}
                    value={colorKey}
                    onChange={change(setColorKey)}
                  />
                  <button
                    type="button"
                    onClick={addEdit}
                    disabled={kind === "image" && imageFile === undefined}
                    className={`${secondaryButton} mt-4`}
                  >
                    Add edit
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={kind === "image" && imageFile === undefined}
                    className={`${secondaryButton} mt-4`}
                  >
                    Save edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setImageFile(undefined);
                      dismiss();
                    }}
                    className={`${secondaryButton} mt-2`}
                  >
                    Cancel
                  </button>
                </>
              )}
              <div className="mt-6">
                <span className={fieldLabel}>Edits ({edits.length})</span>
                {edits.length === 0 ? (
                  <p className="mt-2 text-[0.8125rem] text-muted">No edits yet. Add one above.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line-soft">
                    {edits.map((item) => (
                      <li key={item.id} className="py-3">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{item.spec.kind}</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                startEdit(item);
                              }}
                              className="border border-line px-2 py-1 text-xs text-[0.8125rem] hover:bg-sunk"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteEdit(item.id);
                              }}
                              className="border border-error px-2 py-1 text-xs text-[0.8125rem] text-error hover:bg-error-bg"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </SidePanel>
    </div>
  );
}
