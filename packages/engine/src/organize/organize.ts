import { copyPages } from "../pdf/copy-pages";
import { inspectPdf, openPdf } from "../pdf/open";
import { createThumbnailRenderer, ROTATIONS } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/**
 * Organize pages (PRD tool 3, D-073). One input. The one option is the plan: `pages`, a list of
 * `{ page, rotation }` in the new order. A page may repeat (duplicate) or be left out (delete);
 * `rotation` turns it 0, 90, 180 or 270 degrees clockwise on top of its own rotation.
 */
export const organizeTool: WorkerTool = {
  name: "organize-pdf",
  inspect: inspectPdf,
  render: createThumbnailRenderer(),
  async run(inputs, options) {
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const plan = parsePlan(options, opened.pdf.getPageCount());
    if (plan === undefined) return invalidOptions;
    const output = await copyPages([
      {
        source: opened.pdf,
        pages: plan.map(({ page }) => page - 1),
        turns: plan.map(({ rotation }) => rotation),
      },
    ]);
    return { ok: true, outputs: [output] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/** At least one page; every page exists; every rotation is a quarter turn. */
function parsePlan(
  options: unknown,
  pageCount: number,
): { readonly page: number; readonly rotation: number }[] | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  if (!("pages" in options) || !Array.isArray(options.pages) || options.pages.length === 0) {
    return undefined;
  }
  const plan = [];
  for (const item of options.pages) {
    const parsed = parsePlanPage(item, pageCount);
    if (parsed === undefined) return undefined;
    plan.push(parsed);
  }
  return plan;
}

function parsePlanPage(
  item: unknown,
  pageCount: number,
): { readonly page: number; readonly rotation: number } | undefined {
  if (typeof item !== "object" || item === null || Object.keys(item).length !== 2) return undefined;
  if (!("page" in item) || !("rotation" in item)) return undefined;
  const { page } = item;
  const rotation = ROTATIONS.find((known) => known === item.rotation);
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > pageCount) {
    return undefined;
  }
  return rotation === undefined ? undefined : { page, rotation };
}
