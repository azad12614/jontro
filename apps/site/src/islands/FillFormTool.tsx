import { outputName } from "@jontro/engine/output/file-names";
import FillFormWorker from "@jontro/engine/fill-form/worker?worker";
import { useCallback, useEffect, useState } from "react";

import { CopyLossNote } from "@/islands/shell/CopyLossNote";
import { InputTray } from "@/islands/shell/InputTray";
import { OverlayPreview, type OverlayMark } from "@/islands/shell/OverlayPreview";
import { filePages, PageList, type RenderPage } from "@/islands/shell/PageList";
import { RunPanel } from "@/islands/shell/RunPanel";
import { SidePanel } from "@/islands/shell/SidePanel";
import { TextField } from "@/islands/shell/TextField";
import { useSinglePdf } from "@/islands/shell/useSingleFile";
import { useToolRunner } from "@/islands/shell/useToolRunner";
import { downloadPdf } from "@/lib/download";
import { copyLossMessage } from "@/lib/pdf-text";
import { fieldLabel } from "@/islands/shell/styles";

/** Fill PDF forms (PLAN.md v1.2 step 3): one PDF, fill every form field by name, optional flatten. */
export function FillFormTool() {
  const [fieldsValues, setFieldsValues] = useState<
    { readonly name: string; readonly value: string }[]
  >([]);
  const [flatten, setFlatten] = useState(false);
  const { state, run, inspect, render, reset, dismiss } = useToolRunner(() => new FillFormWorker());
  const { file, info, choose, tray } = useSinglePdf({
    tool: "fill-pdf-forms",
    inspect,
    reset,
    onChoose: () => {
      setFieldsValues([]);
      setFlatten(false);
    },
  });
  const pageCount = info?.pageCount;
  const losses = info?.losses ?? [];
  const pageSize = info?.pageSizes?.[0];
  const formFields = info?.formFields ?? [];
  const renderPage = useCallback<RenderPage>(
    (pdf, page, width, rotation) => render("fill-pdf-forms", pdf, page, width, rotation),
    [render],
  );

  // Initialize one empty value per form field when the file is inspected.
  useEffect(() => {
    if (formFields.length > 0 && fieldsValues.length === 0) {
      setFieldsValues(formFields.map((field) => ({ name: field.name, value: "" })));
    }
  }, [formFields, fieldsValues.length]);

  // Field markers stacked on the left of page 1, a visual aid only (positions are approximate).
  const marks: readonly OverlayMark[] =
    pageSize === undefined
      ? []
      : formFields.map((field, index) => ({
          kind: "field",
          name: field.name,
          type: field.type,
          x: 40,
          y: pageSize.height - 60 - index * 32 - 24,
          width: 120,
          height: 24,
        }));

  const count = pageCount ?? 0;
  const ready = file !== undefined && pageCount !== undefined && formFields.length > 0;

  const options = { pages: "1-", fields: fieldsValues, flatten };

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
            runLabel="Fill form"
            canRun={ready}
            onRun={() => {
              if (file === undefined) return;
              void run("fill-pdf-forms", options, [file.file]);
            }}
            onCancel={reset}
            downloadLabel="Download PDF"
            onDownload={() => {
              if (file !== undefined) downloadPdf(state, outputName(file.file.name, "filled"));
            }}
            againLabel="Fill another PDF"
            onAgain={() => {
              choose(undefined);
            }}
          />
        }
      >
        {pageCount !== undefined && (
          <>
            <div>
              <span className={fieldLabel}>Form fields</span>
              {formFields.length === 0 && (
                <p className="mt-2 text-[0.8125rem] text-muted">
                  This PDF has no fillable form fields.
                </p>
              )}
              {formFields.map((field, index) => {
                const value = fieldsValues[index]?.value ?? "";
                return (
                  <div key={field.name} className="mt-4">
                    <span className={fieldLabel}>
                      {field.name}{" "}
                      <span className="text-[0.8125rem] text-muted">({field.type})</span>
                    </span>
                    {field.type === "checkbox" ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={value === "true"}
                          onChange={(event) => {
                            const next = [...fieldsValues];
                            next[index] = {
                              name: field.name,
                              value: event.target.checked ? "true" : "false",
                            };
                            setFieldsValues(next);
                            dismiss();
                          }}
                        />
                        <span className="text-sm text-muted">checked</span>
                      </div>
                    ) : field.type === "button" ? (
                      <p className="mt-2 text-[0.8125rem] text-muted">
                        Button field cannot be filled.
                      </p>
                    ) : (
                      <TextField
                        label={field.name}
                        value={value}
                        placeholder={
                          field.type === "dropdown" || field.type === "radio-group"
                            ? "type the option value"
                            : ""
                        }
                        onChange={(value) => {
                          const next = [...fieldsValues];
                          next[index] = { name: field.name, value };
                          setFieldsValues(next);
                          dismiss();
                        }}
                      />
                    )}
                  </div>
                );
              })}
              <div className="mt-4 flex items-center gap-2">
                <input
                  id="flatten"
                  type="checkbox"
                  checked={flatten}
                  onChange={(event) => {
                    setFlatten(event.target.checked);
                    dismiss();
                  }}
                />
                <label htmlFor="flatten" className="text-sm text-muted">
                  Flatten (bake fields into the page, no longer editable)
                </label>
              </div>
            </div>
          </>
        )}
      </SidePanel>
    </div>
  );
}
