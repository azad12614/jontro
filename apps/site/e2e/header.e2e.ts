import { expect, test } from "@playwright/test";

import { sidewaysOverflow } from "./fixture";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/");
});

test("the All tools menu lists 7 tools per live category and closes on Esc", async ({ page }) => {
  const button = page.getByRole("button", { name: "All tools" });
  const menu = page.getByRole("region", { name: "All tools" });
  await expect(menu).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(menu).toBeVisible();
  // 7 tools and an "All N" link per live category (D-120).
  await expect(menu.getByRole("link")).toHaveCount(16);
  await expect(menu.getByRole("link", { name: "Merge PDF" })).toHaveAttribute(
    "href",
    "/pdf/merge-pdf/",
  );
  await expect(menu.getByRole("link", { name: "All 14 PDF tools" })).toHaveAttribute(
    "href",
    "/pdf/",
  );
  await expect(menu.getByRole("link", { name: "All 13 Image tools" })).toHaveAttribute(
    "href",
    "/images/",
  );
  await expect(menu.getByText("Coming in v2")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
});

test("search groups results by category and opens the selected tool with Enter", async ({
  page,
}) => {
  const search = page.getByRole("combobox", { name: "Search tools" });
  await expect(search).toHaveAttribute("placeholder", "Search 27 tools");

  await page.keyboard.press("/");
  await expect(search).toBeFocused();

  await search.fill("compress");
  const results = page.getByRole("listbox", { name: "Search results" });
  await expect(results).toBeVisible();
  await expect(results.getByRole("group", { name: "PDF tools · 1" })).toBeVisible();
  await expect(results.getByRole("group", { name: "Image tools · 1" })).toBeVisible();
  const options = results.getByRole("option");
  await expect(options).toHaveText([/Compress PDF/, /Compress image/]);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");

  await search.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(search).toHaveAttribute("aria-activedescendant", "search-option-compress-image");

  await search.press("Enter");
  await expect(page).toHaveURL(/\/images\/compress-image\/$/);
});

test("search says when nothing matches and closes on Esc", async ({ page }) => {
  const search = page.getByRole("combobox", { name: "Search tools" });
  await search.fill("spreadsheet");
  await expect(page.getByText("No tool matches your search.")).toBeVisible();

  await search.press("Escape");
  await expect(page.getByText("No tool matches your search.")).toBeHidden();
  await expect(search).toHaveAttribute("aria-expanded", "false");
});

test("opening the menu closes the search, and the scrim closes both", async ({ page }) => {
  const search = page.getByRole("combobox", { name: "Search tools" });
  await search.fill("merge");
  await expect(page.getByRole("listbox", { name: "Search results" })).toBeVisible();

  await page.getByRole("button", { name: "All tools" }).click();
  await expect(page.getByRole("listbox", { name: "Search results" })).toBeHidden();
  await expect(page.getByRole("region", { name: "All tools" })).toBeVisible();

  await page.mouse.click(600, 700);
  await expect(page.getByRole("region", { name: "All tools" })).toBeHidden();
});

test("on a phone the header fits: icon keys for All tools and search, and search opens as a bar below", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/pdf/merge-pdf/");
  expect(await sidewaysOverflow(page)).toBe(0);

  // The keys keep their names for screen readers, and are 44px squares (D-087).
  const tools = page.getByRole("button", { name: "All tools" });
  const search = page.getByRole("combobox", { name: "Search tools" });
  for (const key of [tools, search]) {
    expect(await key.boundingBox()).toMatchObject({ width: 44, height: 44 });
  }

  await search.click();
  const bar = await search.boundingBox();
  const header = await page.locator("header").boundingBox();
  expect(bar?.width).toBe(288);
  expect(bar?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
  await page.keyboard.type("merge");
  await expect(page.getByRole("option", { name: /Merge PDF/ })).toBeVisible();
});
