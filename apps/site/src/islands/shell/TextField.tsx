import { useId } from "react";

/** A labelled one-line text field, with its error under it (DESIGN.md, "Inputs / Fields"). */
export function TextField({
  label,
  value,
  onChange,
  maxLength,
  inputMode,
  placeholder,
  error,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly maxLength?: number;
  readonly inputMode?: "numeric";
  readonly placeholder?: string;
  readonly error?: string | undefined;
}) {
  const id = useId();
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
        maxLength={maxLength}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={error === undefined ? undefined : `${id}-error`}
        className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink placeholder:text-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${error === undefined ? "border-field" : "border-error"}`}
      />
      {error !== undefined && (
        <p id={`${id}-error`} className="mt-1.5 text-[0.8125rem] font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}
