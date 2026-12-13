// M4 step 8b: the shared layout parts. The Photo Stage on the one-image tools (D-128), the sticky
// side panel (D-129) and the page grid (D-133).
import { expect, type Locator, type Page, test } from "@playwright/test";

import { fixture } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await waitForToolPrepared(page);
}

const ONE_IMAGE_TOOLS = [
  "/images/crop-image/",
  "/images/blur-image/",
  "/images/add-text-to-image/",
  "/images/image-filters/",
  "/images/image-border/",
  "/images/favicon-maker/",
];

for (const path of ONE_IMAGE_TOOLS) {
  test(`${path}: the Photo Stage takes the tray's place, and Remove brings it back`, async ({
    page,
  }) => {
    await open(page, path);
    await page.getByLabel("Add an image").setInputFiles(fixture("transparent.png"));
    const stage = page.getByRole("region", { name: "Photo" });
    await expect(stage.getByText("transparent.png")).toBeVisible();
    await expect(stage.getByText(/^\d+ × \d+ px · /)).toBeVisible();
    await expect(page.getByRole("region", { name: "Input tray" })).toHaveCount(0);

    await stage.getByRole("button", { name: "Remove transparent.png" }).click();
    await expect(page.getByRole("region", { name: "Input tray" })).toBeVisible();
    await expect(stage).toHaveCount(0);
  });
}

test("on a short laptop screen the side panel stays in view, its key pinned", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page, "/pdf/watermark-pdf/");
  await page.getByLabel("Add a PDF").setInputFiles(fixture("long.pdf"));
  await expect(page.getByRole("region", { name: "Page preview" })).toBeVisible();
  await page.mouse.wheel(0, 600);
  const key = page.getByRole("button", { name: "Add watermark" });
  await expect(key).toBeInViewport();
  const box = await key.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(768);
});

test("pages show as a grid, 4 or more across on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, "/pdf/organize-pdf/");
  await page.getByLabel("Add a PDF").setInputFiles(fixture("long.pdf"));
  const pages = page.getByRole("button", { name: /^Page \d+$/ });
  await expect(pages.nth(3)).toBeVisible();
  const tops = await Promise.all(
    [0, 1, 2, 3].map(async (index) => (await pages.nth(index).boundingBox())?.y),
  );
  expect(new Set(tops).size).toBe(1);
});

test("on a phone the page list has no inner scroll, and its row stays at the bottom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, "/pdf/organize-pdf/");
  await page.getByLabel("Add a PDF").setInputFiles(fixture("long.pdf"));
  const list = page.getByRole("list", { name: "Pages, scroll to see more" });
  await expect(list).toBeVisible();
  const inner = await list.evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(inner).toBe(0);
  await page.mouse.wheel(0, 1500);
  const options = page.getByRole("link", { name: "Options and run" });
  await expect(options).toBeInViewport();
  await options.click();
  await expect(page.getByRole("region", { name: "Page actions" })).toBeInViewport();
});

test("on a very short screen the side panel does not stick, so its options are not squeezed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 430 });
  await open(page, "/pdf/watermark-pdf/");
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await page.getByRole("button", { name: "Add watermark" }).click();
  await expect(page.getByRole("region", { name: "Done" })).toBeVisible();
  const hidden = await page
    .locator("#tool-options > div")
    .first()
    .evaluate((options) => options.scrollHeight - options.clientHeight);
  expect(hidden).toBe(0);
});

test("after Remove from the keyboard, focus lands on the Add button", async ({ page }) => {
  await open(page, "/images/crop-image/");
  await page.getByLabel("Add an image").setInputFiles(fixture("transparent.png"));
  // The stage is rebuilt once, when the preview is drawn: focus Remove after that.
  await expect(page.getByRole("group", { name: /^Crop box/ })).toBeVisible();
  await page.getByRole("button", { name: "Remove transparent.png" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Add an image")).toBeFocused();
});

test("sliders, menu links and site links are at least 44px tall (DESIGN.md)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/pdf/watermark-pdf/");
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  const height = async (target: Locator): Promise<number> =>
    (await target.boundingBox())?.height ?? 0;
  const footer = page.getByRole("contentinfo");
  const targets = [
    page.getByRole("slider", { name: /Opacity/ }),
    page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link"),
    footer.getByRole("link", { name: "Credits" }),
    page.getByRole("banner").getByRole("link", { name: "How privacy works" }),
    page.getByRole("banner").getByRole("link", { name: "Jontro" }),
  ];
  for (const target of targets) expect(await height(target)).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "All tools" }).click();
  const menu = page.getByRole("region", { name: "All tools" });
  expect(await height(menu.getByRole("link", { name: "Merge PDF" }))).toBeGreaterThanOrEqual(44);
});

test("the run key is on screen before any scroll on a 1280x800 screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/images/crop-image/");
  await page.getByLabel("Add an image").setInputFiles(fixture("large-photo.jpg"));
  await expect(page.getByRole("group", { name: /^Crop box/ })).toBeVisible();
  const key = page.getByRole("button", { name: "Crop image", exact: true });
  await expect(key).toBeInViewport({ ratio: 1 });
});

test("the first Tab offers a skip link that moves to the content", async ({ page }) => {
  await open(page, "/pdf/merge-pdf/");
  // WebKit skips links on Tab unless the system says otherwise, so the link is focused directly.
  const skip = page.getByRole("link", { name: "Skip to content" });
  await skip.focus();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});
