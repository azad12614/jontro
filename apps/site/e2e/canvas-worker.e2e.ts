// Canvas facts for the image tools, inside our own Worker, in all three browsers (M3 step 1b):
// Bangla text in Hind Siliguri (D-090), the canvas limit found at runtime (D-095), and downscaling
// by halving step by step, which keeps @jsquash/resize out.

import { expect, test } from "@playwright/test";

/** The number at `path` in the probe's answer, or NaN. */
function numberAt(value: unknown, path: string[]): number {
  let current = value;
  for (const key of path) {
    if (typeof current !== "object" || current === null || !(key in current)) return Number.NaN;
    current = Object.entries(current).find(([name]) => name === key)?.[1];
  }
  return typeof current === "number" ? current : Number.NaN;
}

test("the Worker draws Bangla in our font, finds the canvas limit and downscales cleanly", async ({
  page,
}) => {
  await page.goto("/test/probe/canvas/");
  await page.getByRole("button", { name: "Run" }).click();
  const output = page.locator("#result");
  await expect(output).not.toBeEmpty({ timeout: 30_000 });
  const result: unknown = JSON.parse((await output.textContent()) ?? "");

  // The Worker draws the same glyphs as the main thread, and not the fallback font's.
  expect(result).toMatchObject({ font: { loaded: expect.any(String) } });
  const main = typeof result === "object" && result && "main" in result ? result.main : null;
  expect(result).toMatchObject({ font: { loaded: main } });
  expect(result).not.toMatchObject({ font: { fallback: main } });

  expect(result).toMatchObject({ limit: { fits8192Square: true } });
  expect(numberAt(result, ["limit", "maxSide"])).toBeGreaterThanOrEqual(16_384);

  // A box filter scores about 15 on this pattern; one direct drawImage scored 82 to 95 in Firefox
  // and WebKit (moiré), halving 11 to 27.
  expect(numberAt(result, ["resize", "halved"])).toBeLessThanOrEqual(30);
});
