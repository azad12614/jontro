/** Where a mark goes (DESIGN.md, "Position grid"): 44px buttons in 3 columns, one pressed. */
export function PositionGrid({
  places,
  value,
  onChange,
}: {
  /** The grid places offered, 0 to 8 left to right and top to bottom, each with its name. */
  readonly places: readonly { readonly spot: number; readonly name: string }[];
  readonly value: number;
  readonly onChange: (spot: number) => void;
}) {
  return (
    <fieldset>
      <legend className="block text-[0.8125rem] font-semibold tracking-widest text-ink uppercase">
        Position
      </legend>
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
            className="grid size-11 place-items-center border-2 border-line bg-sunk focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus aria-pressed:border-pdf"
          >
            <span className={`size-3 ${value === spot ? "bg-pdf" : "border-2 border-line-soft"}`} />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
