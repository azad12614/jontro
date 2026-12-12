import { useId } from "react";

import { fieldLabel } from "@/islands/shell/styles";

/**
 * A fieldset of radio buttons (DESIGN.md, "Mode choice"): rows at least 44px tall, the dot in the
 * category's ink (Document Blue for PDF tools).
 */
export function RadioGroup<T extends string | number>({
  legend,
  options,
  value,
  onChange,
  ink = "pdf",
}: {
  readonly legend: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ink?: "pdf" | "image";
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={fieldLabel}>{legend}</legend>
      <div className="mt-2 flex flex-col gap-1">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value);
              }}
              className={ink === "pdf" ? "size-5 accent-pdf" : "size-5 accent-image"}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
