import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

import { TOOLS, type Tool, type ToolCategory } from "../src/lib/tools";

/** The tools of one live category, in registry order. */
export const toolsIn = (category: ToolCategory): readonly Tool[] =>
  TOOLS.filter((tool) => tool.category === category);

/** The path of a file in `packages/engine/fixtures/`, for `setInputFiles`. */
export const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

/**
 * Makes the browser fail to read any picked file with this name, as when the file was moved or
 * deleted after it was picked (D-085). Call it before the file is added.
 */
export async function makeUnreadable(page: Page, name: string): Promise<void> {
  await page.evaluate((gone) => {
    File.prototype.arrayBuffer = function (this: File) {
      return this.name === gone
        ? Promise.reject(new DOMException("The file was moved.", "NotReadableError"))
        : Blob.prototype.arrayBuffer.call(this);
    };
  }, name);
}

/** How many pixels the page is wider than the window. Anything over 0 scrolls sideways. */
export const sidewaysOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Opens the collapsed Output group of an image tool (D-129), so its settings can be changed. */
export async function openOutput(page: Page): Promise<void> {
  const group = page.locator("details").filter({ has: page.getByText("Output", { exact: true }) });
  if ((await group.getAttribute("open")) === null) await group.locator("summary").click();
}
