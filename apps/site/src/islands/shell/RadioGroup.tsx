import { useId } from "react";

/** A fieldset of radio buttons (DESIGN.md, "Mode choice"): rows at least 44px tall, a Document Blue dot. */
export function RadioGroup<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  readonly legend: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase">
        {legend}
      </legend>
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
              className="size-5 accent-pdf"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
