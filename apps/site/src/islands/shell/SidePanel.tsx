import { Children, type ReactNode } from "react";

/** The side panel's id, for the page list's "Options and run" link on narrow screens. */
export const TOOL_OPTIONS_ID = "tool-options";

/**
 * The side panel of every tool (D-129): a framed column beside the work area. On wide screens at
 * least 700px tall it stays in view while the page scrolls. A panel taller than the screen scrolls inside itself, and
 * the key in `footer` stays pinned at its bottom, or at the screen's bottom before that. Below about 960px it sits under the work area.
 */
export function SidePanel({
  children,
  footer,
}: {
  /** The options. With none, as before a file is added, the panel holds only the key. */
  readonly children?: ReactNode;
  /** The state panels and the key (`RunPanel`). */
  readonly footer: ReactNode;
}) {
  return (
    <div
      id={TOOL_OPTIONS_ID}
      className="flex flex-[1_1_300px] scroll-mt-4 flex-col border-3 border-line bg-panel text-ink min-[960px]:[@media(min-height:700px)]:sticky min-[960px]:[@media(min-height:700px)]:top-4 min-[960px]:[@media(min-height:700px)]:max-h-[calc(100dvh-2rem)]"
    >
      {Children.toArray(children).length === 0 ? (
        <div className="p-5">{footer}</div>
      ) : (
        <>
          <div className="flex min-h-0 flex-col gap-[18px] overflow-y-auto p-5">{children}</div>
          {/* The key holds to the bottom of the screen, so it shows before the panel has scrolled up. */}
          <div className="border-t border-line-soft bg-panel p-5 min-[960px]:[@media(min-height:700px)]:sticky min-[960px]:[@media(min-height:700px)]:bottom-0">
            {footer}
          </div>
        </>
      )}
    </div>
  );
}
