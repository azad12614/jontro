import { useEffect, useState } from "react";

import { secondaryButton } from "@/islands/shell/RunPanel";

/**
 * A button that copies `text`, with "Copied" or a hint beside it, read out by screen readers. The
 * hint names `what` to select by hand when the browser refuses the copy. A new `text` clears it.
 */
export function CopyButton({
  label,
  text,
  what,
}: {
  readonly label: string;
  readonly text: string;
  readonly what: string;
}) {
  const [status, setStatus] = useState<string>();
  useEffect(() => {
    setStatus(undefined);
  }, [text]);
  return (
    <span className="flex items-center gap-3">
      <span aria-live="polite" className="text-sm text-muted">
        {status}
      </span>
      <button
        type="button"
        className={secondaryButton}
        onClick={() => {
          navigator.clipboard.writeText(text).then(
            () => {
              setStatus("Copied");
            },
            () => {
              setStatus(`Copy did not work. Select ${what} and copy it.`);
            },
          );
        }}
      >
        {label}
      </button>
    </span>
  );
}
