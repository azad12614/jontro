import { formatFileSize } from "@/lib/file-size";
import { runProof } from "@/lib/network-log";
import { runErrorMessage } from "@/lib/run-errors";

import type { RunState } from "./useToolRunner";

const panelTitle = "font-display text-[1.375rem] leading-none font-bold uppercase";
/** The secondary button (DESIGN.md, "Buttons"), also used by organize's toolbar. */
export const secondaryButton =
  "inline-flex h-11 items-center justify-center border-2 border-line bg-sunk px-4 text-[0.9375rem] font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:border-line-soft disabled:text-disabled";

interface RunPanelProps {
  readonly state: RunState;
  /** The key's label, for example "Merge PDFs". */
  readonly runLabel: string;
  readonly canRun: boolean;
  readonly onRun: () => void;
  readonly onCancel: () => void;
  /** The Done key, for example "Download PDF". */
  readonly downloadLabel: string;
  readonly onDownload: () => void;
  /** False keeps the Done key off, for example when PDF to text found no text. */
  readonly canDownload?: boolean;
  /** The secondary Done button, for example "Compress another file". It goes back to ready. */
  readonly againLabel: string;
  readonly onAgain: () => void;
}

const keyButton =
  "h-14 border-2 border-b-6 border-line border-b-key-edge bg-key px-6 font-display font-bold text-on-key uppercase hover:bg-key-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus active:border-b-2 disabled:border-line-soft disabled:bg-panel disabled:text-disabled";

/**
 * The state panels and the amber key (DESIGN.md, "State panels" and "Key"), at the bottom of the
 * side panel. Working, Done and Error share one slot. The side panel is the 3px frame, so the
 * panels inside take none of their own; Error bleeds to the frame as a Fault Wash band. One amber key
 * per screen state: Run, or Download when done.
 */
export function RunPanel({
  state,
  runLabel,
  canRun,
  onRun,
  onCancel,
  downloadLabel,
  onDownload,
  canDownload = true,
  againLabel,
  onAgain,
}: RunPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      {state.phase === "working" && (
        <section aria-label="Working" className="text-ink">
          <h2 className={panelTitle}>Working</h2>
          <progress
            aria-label="Progress"
            max={1}
            value={state.fraction}
            className="mt-4 block h-3 w-full appearance-none border border-line bg-sunk [&::-moz-progress-bar]:bg-ink [&::-webkit-progress-bar]:bg-sunk [&::-webkit-progress-value]:bg-ink"
          />
          <button type="button" onClick={onCancel} className={`${secondaryButton} mt-4`}>
            Cancel
          </button>
        </section>
      )}

      {state.phase === "done" && (
        <section aria-label="Done" className="text-ink">
          <h2 className={panelTitle}>Done</h2>
          <p className="mt-3 font-display text-[4rem] leading-none font-bold text-ok">
            {formatFileSize(state.outputs.reduce((total, output) => total + output.byteLength, 0))}
          </p>
          <p className="mt-2 text-muted">
            {state.outputs.length} {state.outputs.length === 1 ? "file" : "files"} ready.
          </p>
          <p
            className={`mt-2 text-sm font-semibold ${state.requests === 0 ? "text-ok" : "text-ink"}`}
          >
            {runProof(state.requests)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onDownload}
              disabled={!canDownload}
              className={`${keyButton} text-[1.1875rem]`}
            >
              {downloadLabel}
            </button>
            <button type="button" onClick={onAgain} className={`${secondaryButton} h-14`}>
              {againLabel}
            </button>
          </div>
        </section>
      )}

      {state.phase === "error" && (
        <section
          aria-label="Error"
          role="alert"
          className="-mx-5 border-y-3 border-error bg-error-bg px-5 py-4 text-ink"
        >
          <h2 className={`${panelTitle} flex items-center gap-2.5 text-error`}>
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M10 2l8 15H2L10 2zM10 8v4M10 14.5v.5" />
            </svg>
            Error
          </h2>
          <p className="mt-3">
            {state.fileName !== undefined && (
              <strong className="font-semibold break-all">{state.fileName}: </strong>
            )}
            {runErrorMessage(state.error)}
          </p>
        </section>
      )}

      {state.phase !== "done" && (
        <button
          type="button"
          disabled={!canRun || state.phase === "working"}
          onClick={onRun}
          className={`${keyButton} text-[1.375rem]`}
        >
          {runLabel}
        </button>
      )}
    </div>
  );
}
