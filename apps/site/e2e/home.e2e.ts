import { expect, test } from "@playwright/test";

import { toolsIn } from "./fixture";

test("the home page shows Most used, a band per category and the versions to come", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Tools that never upload your files.",
  );

  // The top 4 of each category, taken in turn (D-120).
  const mostUsed = page.getByRole("region", { name: "Most used" }).getByRole("link");
  await expect(mostUsed).toHaveCount(8);
  await expect(mostUsed.first()).toHaveAttribute("href", "/pdf/merge-pdf/");
  await expect(mostUsed.nth(1)).toHaveAttribute("href", "/images/compress-image/");

  const pdfBand = page.getByRole("region", { name: "PDF tools" });
  await expect(pdfBand.getByRole("listitem")).toHaveCount(8);
  await expect(
    pdfBand.getByRole("link", { name: `See all ${String(toolsIn("pdf").length)} tools` }),
  ).toHaveAttribute("href", "/pdf/");
  const imageBand = page.getByRole("region", { name: "Image tools" });
  await expect(
    imageBand.getByRole("link", { name: `See all ${String(toolsIn("image").length)} tools` }),
  ).toHaveAttribute("href", "/images/");

  // Coming in v2, v3 and v4, with no links (D-114).
  for (const version of ["v2", "v3", "v4"]) {
    await expect(page.getByText(`Coming in ${version}`, { exact: true }).last()).toBeVisible();
  }
  await expect(
    page.getByRole("region", { name: "Developer tools, coming later" }).getByRole("link"),
  ).toHaveCount(0);
});
