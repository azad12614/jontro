import { useId } from "react";

import { fieldLabel } from "@/islands/shell/styles";

export interface RadioOption<T> {
  readonly value: T;
  readonly label: string;
  /** A short line under the name. Any hint makes the group a two-line radio list. */
  readonly hint?: string;
}

/** From this many choices, a group is a dropdown (D-129). */
const DROPDOWN_FROM = 5;

/**
 * One choice from a set (D-129). The set picks its own control: a two-line radio list when an
 * option has a hint, a native dropdown for 5 or more choices, and chips for the rest. Chips and the
 * radio list keep native radio inputs, so the keyboard and screen readers work the same.
 */
export function RadioGroup<T extends string | number>({
  legend,
  options,
  value,
  onChange,
  ink = "pdf",
}: {
  readonly legend: string;
  readonly options: readonly RadioOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  /** The dot colour of the radio list: the category's ink. */
  readonly ink?: "pdf" | "image";
}) {
  const name = useId();
  if (options.some((option) => option.hint !== undefined)) {
    return (
      <fieldset>
        <legend className={fieldLabel}>{legend}</legend>
        <div className="mt-2 flex flex-col gap-1">
          {options.map((option, index) => {
            const nameId = `${name}-name-${String(index)}`;
            const hintId = `${name}-hint-${String(index)}`;
            return (
              <label key={option.value} className="flex min-h-11 items-start gap-3 py-1">
                <input
                  type="radio"
                  name={name}
                  checked={value === option.value}
                  onChange={() => {
                    onChange(option.value);
                  }}
                  // The name alone is the label; the hint is read as its description.
                  aria-labelledby={nameId}
                  {...(option.hint === undefined ? {} : { "aria-describedby": hintId })}
                  className={`mt-0.5 size-5 shrink-0 ${ink === "pdf" ? "accent-pdf" : "accent-image"}`}
                />
                <span>
                  <span id={nameId} className="block font-semibold">
                    {option.label}
                  </span>
                  {option.hint !== undefined && (
                    <span id={hintId} className="block text-[0.8125rem] text-muted">
                      {option.hint}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (options.length >= DROPDOWN_FROM) {
    const selectId = `${name}-select`;
    return (
      <div>
        <label htmlFor={selectId} className={fieldLabel}>
          {legend}
        </label>
        <select
          id={selectId}
          value={String(value)}
          onChange={(event) => {
            const chosen = options.find((option) => String(option.value) === event.target.value);
            if (chosen !== undefined) onChange(chosen.value);
          }}
          className="mt-2 h-11 w-full border-2 border-field bg-sunk px-3 text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {options.map((option) => (
            <option key={option.value} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <fieldset>
      <legend className={fieldLabel}>{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-line bg-sunk px-3 text-sm font-semibold text-ink has-checked:bg-ink has-checked:text-panel has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            {/* The native input covers the chip, so a click or a tap lands on it. */}
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value);
              }}
              className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
