import { fieldLabel } from "@/islands/shell/styles";
/**
 * Where a mark goes (DESIGN.md, "Position grid"): 44px buttons in 3 columns, one pressed, in the
 * tool category's ink.
 */
export function PositionGrid({
  places,
  value,
  onChange,
  ink = "pdf",
}: {
  /** The grid places offered, 0 to 8 left to right and top to bottom, each with its name. */
  readonly places: readonly { readonly spot: number; readonly name: string }[];
  readonly value: number;
  readonly onChange: (spot: number) => void;
  readonly ink?: "pdf" | "image";
}) {
  // Whole class names, so Tailwind finds them.
  const [pressed, dot] =
    ink === "pdf"
      ? ["aria-pressed:border-pdf", "bg-pdf"]
      : ["aria-pressed:border-image", "bg-image"];
  return (
    <fieldset>
      <legend className={fieldLabel}>Position</legend>
      <div className="mt-2 grid w-fit grid-cols-3 gap-1">
        {places.map(({ spot, name }) => (
          <button
            key={spot}
            type="button"
            aria-label={name}
            aria-pressed={value === spot}
            onClick={() => {
              onChange(spot);
            }}
            className={`grid size-11 place-items-center border-2 border-line bg-sunk focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${pressed}`}
          >
            <span className={`size-3 ${value === spot ? dot : "border-2 border-line-soft"}`} />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
