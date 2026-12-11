/** The "will be lost" warning (D-037), shown before the run. Give it `copyLossMessage` or `filesLossMessage`; nothing renders when nothing is lost. */
export function CopyLossNote({ message }: { readonly message: string | undefined }) {
  if (message === undefined) return null;
  return (
    <p
      role="note"
      className="border-2 border-line bg-sunk px-4 py-3 text-sm font-semibold text-ink"
    >
      {message}
    </p>
  );
}
