import { useId } from "react";

/** A password input with a help line that turns into the error when there is one (Protect, Unlock). */
export function PasswordField({
  label,
  value,
  onChange,
  help,
  error,
  onEnter,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly help?: string;
  readonly error?: string | undefined;
  readonly onEnter?: () => void;
}) {
  const id = useId();
  const line = error ?? help;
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
        type="password"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter?.();
        }}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={line === undefined ? undefined : `${id}-help`}
        className={`mt-2 h-11 w-full border-2 bg-sunk px-3 font-data text-[0.9375rem] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${error === undefined ? "border-field" : "border-error"}`}
      />
      {line !== undefined && (
        <p
          id={`${id}-help`}
          className={`mt-1.5 text-[0.8125rem] ${error === undefined ? "text-muted" : "font-semibold text-error"}`}
        >
          {line}
        </p>
      )}
    </div>
  );
}
