import type { FileInfo } from "@jontro/engine";
import OrganizeWorker from "@jontro/engine/organize/worker?worker";
import { useCallback, useId, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray, toTrayFiles, type TrayFile } from "@/islands/shell/InputTray";
import { PageList, type RenderPage } from "@/islands/shell/PageList";
import { RunPanel, secondaryButton } from "@/islands/shell/RunPanel";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadBytes } from "@/lib/download";
import {
  duplicate,
  moveTo,
  type PlanPage,
  planOptions,
  remove,
  startPlan,
  turn,
} from "@/lib/organize";
import { copyLossMessage } from "@/lib/pdf-text";

const label = "block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase";

/**
 * Organize pages (PRD tool 3, D-073). Choose pages in the preview, then act on all chosen pages
 * at once: turn, duplicate, delete, move to a position. Reverse and start over act on the file.
 */
export function OrganizeTool() {
  const [file, setFile] = useState<TrayFile | undefined>(undefined);
  const [info, setInfo] = useState<FileInfo | undefined>(undefined);
  const [plan, setPlan] = useState<readonly PlanPage[]>([]);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [position, setPosition] = useState("1");
  const positionId = useId();
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new OrganizeWorker());
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("organize-pdf", pdf, page, width, rotation),
    [render],
  );

  const choose = (next: TrayFile | undefined): void => {
    setFile(next);
    setInfo(undefined);
    setPlan([]);
    setChosen(new Set());
    reset();
    // A stopped inspect of an earlier file resolves undefined; it must not clear the new file's info.
    if (next !== undefined) {
      void inspect("organize-pdf", next.file).then((found) => {
        if (found === undefined) return;
        setInfo(found);
        setPlan(startPlan(found.pageCount));
      });
    }
  };

  /** Every edit makes an old result stale. */
  const edit = (next: readonly PlanPage[], nextChosen: ReadonlySet<number> = chosen): void => {
    setPlan(next);
    setChosen(nextChosen);
    dismiss();
  };

  const count = chosen.size;
  const positionNumber = Number(position);
  const positionValid =
    Number.isInteger(positionNumber) && positionNumber >= 1 && positionNumber <= plan.length;

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <InputTray
          files={file === undefined ? [] : [file]}
          addLabel="Add a PDF"
          accept="application/pdf"
          multiple={false}
          onAdd={(added) => {
            choose(toTrayFiles(added.slice(0, 1))[0]);
          }}
          onRemove={() => {
            choose(undefined);
          }}
        />
        {file !== undefined && plan.length > 0 && (
          <PageList
            key={file.id}
            file={file.file}
            pages={plan}
            render={renderPage}
            chosen={chosen}
            onToggle={(key) => {
              const next = new Set(chosen);
              if (!next.delete(key)) next.add(key);
              setChosen(next);
            }}
          />
        )}
      </div>
      <div className="flex flex-[1_1_300px] flex-col gap-4">
        {info !== undefined && plan.length > 0 && (
          <>
            <section aria-label="Page actions" className="flex flex-col gap-3">
              <p className={label} aria-live="polite">
                {count === 0
                  ? "Click pages to choose them"
                  : `${String(count)} of ${String(plan.length)} pages chosen`}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={count === 0}
                  onClick={() => {
                    edit(turn(plan, chosen, -90));
                  }}
                >
                  Rotate left
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={count === 0}
                  onClick={() => {
                    edit(turn(plan, chosen, 90));
                  }}
                >
                  Rotate right
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={count === 0}
                  onClick={() => {
                    edit(duplicate(plan, chosen));
                  }}
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  // A PDF keeps at least one page.
                  disabled={count === 0 || count === plan.length}
                  onClick={() => {
                    edit(remove(plan, chosen), new Set());
                  }}
                >
                  Delete
                </button>
              </div>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor={positionId} className={label}>
                    Move to position
                  </label>
                  <input
                    id={positionId}
                    value={position}
                    onChange={(event) => {
                      setPosition(event.target.value);
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    aria-invalid={!positionValid}
                    className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${positionValid ? "border-field" : "border-error"}`}
                  />
                </div>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={count === 0 || !positionValid}
                  onClick={() => {
                    edit(moveTo(plan, chosen, positionNumber));
                  }}
                >
                  Move
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => {
                    edit([...plan].reverse());
                  }}
                >
                  Reverse order
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => {
                    setChosen(
                      count === plan.length ? new Set() : new Set(plan.map(({ key }) => key)),
                    );
                  }}
                >
                  {count === plan.length ? "Choose none" : "Choose all"}
                </button>
                <button
                  type="button"
                  className={`${secondaryButton} col-span-2`}
                  onClick={() => {
                    edit(startPlan(info.pageCount), new Set());
                  }}
                >
                  Start over
                </button>
              </div>
            </section>
            <CopyLossNote message={copyLossMessage(info.losses)} />
          </>
        )}
        <RunPanel
          state={state}
          runLabel="Save PDF"
          canRun={file !== undefined && plan.length > 0}
          onRun={() => {
            if (file !== undefined) void run("organize-pdf", planOptions(plan), [file.file]);
          }}
          onCancel={reset}
          downloadLabel={`Download PDF (${String(plan.length)} pages)`}
          onDownload={() => {
            const [output] = state.phase === "done" ? state.outputs : [];
            if (output !== undefined && file !== undefined) {
              const name = file.file.name.replace(/\.pdf$/i, "") + "-organized.pdf";
              downloadBytes(output, name, "application/pdf");
            }
          }}
          againLabel="Organize another PDF"
          onAgain={() => {
            choose(undefined);
          }}
        />
      </div>
    </div>
  );
}
