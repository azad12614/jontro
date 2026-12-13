import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";

import { IconButton } from "@/islands/shell/IconButton";
import { formatFileSize } from "@/lib/file-size";
import { admitFiles, type InputLimits, type Refusal, refusalMessage } from "@/lib/limits";
import { FILE_ADDED_EVENT } from "@/lib/network-log";

/** One file in the tray. `id` stays the same while the file is in the list. */
export interface TrayFile {
  readonly id: number;
  readonly file: File;
}

let nextFileId = 1;

export function toTrayFiles(files: readonly File[]): TrayFile[] {
  return files.map((file) => ({ id: nextFileId++, file }));
}

/**
 * Takes files from a drop anywhere on the page and from a paste (PRD, "Common to every tool").
 * Every intake tells the network log, so it counts requests made after a file was added.
 */
function useFileIntake(onAdd: (files: File[]) => void): {
  dragging: boolean;
  take: (files: File[]) => void;
} {
  const [dragging, setDragging] = useState(false);
  const onAddRef = useRef(onAdd);
  onAddRef.current = onAdd;

  const take = useCallback((files: File[]): void => {
    if (files.length === 0) return;
    dispatchEvent(new Event(FILE_ADDED_EVENT));
    onAddRef.current(files);
  }, []);

  useEffect(() => {
    const carriesFiles = (event: DragEvent): boolean =>
      event.dataTransfer?.types.includes("Files") ?? false;

    const onDragOver = (event: DragEvent): void => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const onDragLeave = (event: DragEvent): void => {
      // relatedTarget is null when the drag leaves the window.
      if (event.relatedTarget === null) setDragging(false);
    };
    const onDrop = (event: DragEvent): void => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      take([...(event.dataTransfer?.files ?? [])]);
    };
    const onPaste = (event: ClipboardEvent): void => {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length === 0) return; // Pasted text stays with the field it was pasted into.
      event.preventDefault();
      take(files);
    };
    addEventListener("dragover", onDragOver);
    addEventListener("dragleave", onDragLeave);
    addEventListener("drop", onDrop);
    addEventListener("paste", onPaste);
    return () => {
      removeEventListener("dragover", onDragOver);
      removeEventListener("dragleave", onDragLeave);
      removeEventListener("drop", onDrop);
      removeEventListener("paste", onPaste);
    };
  }, [take]);

  return { dragging, take };
}

interface InputTrayProps {
  readonly files: readonly TrayFile[];
  readonly onAdd: (files: File[]) => void;
  readonly onRemove: (id: number) => void;
  /** The button label, for example "Add PDFs". */
  readonly addLabel: string;
  /** The picker's `accept` hint. The real type check reads the file's bytes (step 6). */
  readonly accept?: string;
  readonly multiple?: boolean;
  /** The size warning and the refusals, from `INPUT_LIMITS` by what the tool takes in. */
  readonly limits: InputLimits;
  /** Order matters (merge): rows get order numbers and move up and down buttons. */
  readonly onMove?: (id: number, by: -1 | 1) => void;
  /** Extra facts shown before the size, for example "12 pages". */
  readonly describe?: (id: number) => string | undefined;
  /**
   * Shown in the tray's place once a file is in it: the Photo Stage of a one-image tool (D-128).
   * Drop and paste still replace the file, and refusals still show.
   */
  readonly stage?: ReactNode;
}

/** The input tray from the merge mockup: a 3px frame, a label row, the file rows, and Add. */
export function InputTray({
  files,
  onAdd,
  onRemove,
  addLabel,
  accept,
  multiple = true,
  limits,
  onMove,
  describe,
  stage,
}: InputTrayProps) {
  const pickerId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const shownFiles = useRef(files.length);
  // A Remove button leaves with its file, and focus would fall to the page: give it to Add.
  useEffect(() => {
    const fewer = files.length < shownFiles.current;
    shownFiles.current = files.length;
    if (fewer && document.activeElement === document.body) picker.current?.focus();
  }, [files.length]);
  const [refused, setRefused] = useState<readonly Refusal[]>([]);
  // A one-file tray replaces its file, so only the new file counts against the limits.
  const { dragging, take } = useFileIntake((added) => {
    const kept = multiple ? files.map(({ file }) => file) : [];
    const checked = admitFiles(kept, multiple ? added : added.slice(0, 1), limits);
    setRefused(checked.refused);
    if (checked.accepted.length > 0) onAdd(checked.accepted);
  });

  const refusals = refused.length > 0 && (
    <ul
      role="alert"
      className="border-b border-line-soft px-4 py-3 text-sm font-semibold text-error"
    >
      {refused.map((refusal, index) => (
        <li key={index}>{refusalMessage(refusal, limits)}</li>
      ))}
    </ul>
  );

  if (stage !== undefined && files.length > 0) {
    return (
      <>
        {stage}
        {refusals}
      </>
    );
  }

  return (
    <section
      aria-label="Input tray"
      className={`border-3 text-ink ${dragging ? "border-link bg-sunk" : "border-line bg-panel"}`}
    >
      <div className="border-b-3 border-line px-4 py-3 text-[0.8125rem] font-semibold tracking-widest text-muted uppercase">
        Input tray · {files.length} {files.length === 1 ? "file" : "files"}
      </div>
      {files.length > 0 && (
        <ul>
          {files.map(({ id, file }, index) => (
            <li
              key={id}
              className={`grid items-center gap-3.5 border-b border-line-soft px-4 py-3 ${onMove === undefined ? "grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[56px_minmax(0,1fr)_auto] max-sm:grid-cols-[56px_minmax(0,1fr)]"}`}
            >
              {onMove !== undefined && (
                <span className="font-display text-[2.75rem] leading-none font-bold text-pdf">
                  {String(index + 1).padStart(2, "0")}
                </span>
              )}
              <span className="min-w-0">
                <strong className="block truncate text-[1.0625rem] font-semibold">
                  {file.name}
                </strong>
                <span className="font-data text-[0.8125rem] whitespace-nowrap text-muted">
                  {[describe?.(id), formatFileSize(file.size)]
                    .filter((part) => part !== undefined)
                    .join(" · ")}
                </span>
                {file.size > limits.warnBytes && (
                  <span className="mt-1 block text-sm font-semibold">
                    Large file. It may be slow, or fail if this device runs out of memory.
                  </span>
                )}
              </span>
              {/* With three buttons, a narrow row puts them on a second line (D-132, F13). */}
              <span className="flex gap-1 max-sm:col-start-2">
                {onMove !== undefined && (
                  <>
                    <IconButton
                      label={`Move ${file.name} up`}
                      path="M3 10l5-5 5 5"
                      disabled={index === 0}
                      onClick={() => {
                        onMove(id, -1);
                      }}
                    />
                    <IconButton
                      label={`Move ${file.name} down`}
                      path="M3 6l5 5 5-5"
                      disabled={index === files.length - 1}
                      onClick={() => {
                        onMove(id, 1);
                      }}
                    />
                  </>
                )}
                <IconButton
                  label={`Remove ${file.name}`}
                  path="M4 4l8 8M12 4l-8 8"
                  disabled={false}
                  onClick={() => {
                    onRemove(id);
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {refusals}
      {/* Empty, the tray is one tall drop area with the Add button inside (D-132, F3). */}
      <div
        className={
          files.length === 0
            ? `m-4 flex min-h-48 flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center ${dragging ? "border-link" : "border-line-soft"}`
            : "flex flex-wrap items-center gap-3.5 p-4"
        }
      >
        <label
          htmlFor={pickerId}
          className="inline-flex h-11 cursor-pointer items-center gap-2 border-2 border-dashed border-line bg-sunk px-4 text-[0.9375rem] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M8 2v12M2 8h12" />
          </svg>
          {addLabel}
          <input
            id={pickerId}
            ref={picker}
            type="file"
            className="sr-only"
            multiple={multiple}
            {...(accept === undefined ? {} : { accept })}
            onChange={(event) => {
              const picked = [...(event.currentTarget.files ?? [])];
              event.currentTarget.value = ""; // The same file can be picked again.
              take(picked);
            }}
          />
        </label>
        <span className="text-muted">or drop or paste them anywhere on this page</span>
      </div>
    </section>
  );
}
