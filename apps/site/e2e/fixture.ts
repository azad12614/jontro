import { fileURLToPath } from "node:url";

/** The path of a file in `packages/engine/fixtures/`, for `setInputFiles`. */
export const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));
