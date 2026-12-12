import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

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
