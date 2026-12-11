import type { CopyLoss } from "@jontro/engine";

import { copyLossMessage } from "@/lib/pdf-text";

/** The "will be lost" warning (D-037), shown before the run. Nothing renders when nothing is lost. */
export function CopyLossNote({ losses }: { readonly losses: readonly CopyLoss[] }) {
  const message = copyLossMessage(losses);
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
