import { parsePageRanges } from "@jontro/engine";
import { useId } from "react";

import { pageRangeMessage } from "@/lib/pdf-text";

interface PageRangeFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** From `inspect` (D-067), so the field can say which pages do not exist. */
  readonly pageCount: number;
  readonly label?: string;
}

/**
 * The page range field (DESIGN.md, "Inputs"): label above, mono value, helper text below, and a
 * Fault Red frame with an error line while the text is not a valid range. The engine checks again.
 */
export function PageRangeField({
  value,
  onChange,
  pageCount,
  label = "Pages",
}: PageRangeFieldProps) {
  const id = useId();
  const parsed = parsePageRanges(value, pageCount);
  const error = parsed.ok ? undefined : pageRangeMessage(parsed.error);
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase"
      >
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-help`}
        className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${error === undefined ? "border-field" : "border-error"}`}
      />
      <p
        id={`${id}-help`}
        className={`mt-1.5 text-[0.8125rem] ${error === undefined ? "text-muted" : "font-semibold text-error"}`}
      >
        {error ??
          `For example 1-3, 5, 8- (to the end). This PDF has ${String(pageCount)} ${pageCount === 1 ? "page" : "pages"}.`}
      </p>
    </div>
  );
}

/** True when the field holds a range the run can use. */
export function isValidPageRange(value: string, pageCount: number): boolean {
  return parsePageRanges(value, pageCount).ok;
}
