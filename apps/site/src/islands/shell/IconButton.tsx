/** A 44px square icon button from the merge mockup: move, remove, zoom. */
export function IconButton({
  label,
  path,
  disabled,
  onClick,
}: {
  readonly label: string;
  readonly path: string;
  readonly disabled: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center border border-line bg-sunk text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:text-disabled"
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
