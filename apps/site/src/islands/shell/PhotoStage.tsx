import type { ReactNode } from "react";

import { IconButton } from "@/islands/shell/IconButton";
import { formatFileSize } from "@/lib/file-size";

/**
 * The work area and its wrapper on a tool with a sticky preview. Below 960px the work area's parts
 * join the wrapper's column, so the preview can stay in view over the side panel.
 */
export const STAGE_COLUMNS = {
  wrapper: "flex flex-wrap items-start gap-6 max-[959px]:flex-col max-[959px]:items-stretch",
  work: "flex min-w-0 flex-[999_1_560px] flex-col gap-4 max-[959px]:contents",
} as const;

/**
 * The Photo Stage (DESIGN.md, D-128): the one image of a one-image tool on the dark mat, in a 3px
 * frame. The header names the file, its size in pixels and bytes, and holds the remove button. It
 * takes the input tray's place once an image is chosen. Focus rings turn amber, as on every dark
 * surface. On narrow screens it stays at the top while the options scroll under it (D-132, F5),
 * with the photo at most 35% of the screen tall; the tool's work area must not wrap it then
 * (`STAGE_COLUMNS`), as a sticky part sticks only inside its parent.
 */
export function PhotoStage({
  file,
  pixels,
  onRemove,
  children,
}: {
  readonly file: File;
  /** The image's own size, once it is decoded. */
  readonly pixels: { readonly width: number; readonly height: number } | undefined;
  readonly onRemove: () => void;
  /** The photo, or a line while it is drawn. */
  readonly children: ReactNode;
}) {
  const facts = [
    pixels === undefined ? undefined : `${String(pixels.width)} × ${String(pixels.height)} px`,
    formatFileSize(file.size),
  ].filter((fact) => fact !== undefined);
  return (
    <section
      aria-label="Photo"
      className="border-3 border-line bg-mat text-header-fg [--focus:var(--focus-on-dark)] [--stage-h:70vh] max-[959px]:sticky max-[959px]:top-0 max-[959px]:z-20 max-[959px]:[--stage-h:35vh]"
    >
      <div className="flex items-center gap-4 border-b border-log-line py-2 pr-2 pl-5">
        <span className="min-w-0 flex-1">
          <strong className="block truncate font-semibold">{file.name}</strong>
          <span className="font-data text-[0.8125rem] whitespace-nowrap text-header-muted">
            {facts.join(" · ")}
          </span>
        </span>
        <IconButton
          label={`Remove ${file.name}`}
          path="M4 4l8 8M12 4l-8 8"
          disabled={false}
          onClick={onRemove}
        />
      </div>
      <div className="flex justify-center p-6 max-sm:p-3">{children}</div>
    </section>
  );
}
