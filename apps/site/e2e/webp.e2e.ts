// The @jsquash/webp fallback (D-028) inside our own Worker, in all three browsers (M3 step 1). The
// probe always takes the fallback path, so it runs even where the canvas encodes WebP (D-089).

import { expect, test } from "@playwright/test";

test("the WebP fallback encodes in our Worker and loads its WASM from our own origin", async ({
  page,
  baseURL,
}) => {
  const wasm: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.endsWith(".wasm")) wasm.push(response.url());
  });
  await page.goto("/test/probe/webp/");
  await page.getByRole("button", { name: "Run" }).click();
  const output = page.locator("#result");
  await expect(output).not.toBeEmpty({ timeout: 15_000 });
  const result: unknown = JSON.parse((await output.textContent()) ?? "");

  expect(result).toMatchObject({ header: "RIFFWEBP", size: [64, 32], clear: [0, 0, 0, 0] });
  expect(result).toMatchObject({ redKept: true });
  expect(wasm).toHaveLength(1);
  expect(wasm.every((url) => url.startsWith(baseURL ?? "none"))).toBe(true);
});
