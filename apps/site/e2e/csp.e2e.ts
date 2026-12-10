import { expect, test, type Page } from "@playwright/test";

const OTHER_HOST = "http://127.0.0.1:4399";
const VIOLATION_PREFIX = "csp-violation:";
const PROBED_DIRECTIVES = ["connect-src", "img-src", "media-src", "frame-src", "font-src"];

async function otherHostHits(page: Page): Promise<number> {
  const response = await page.request.get(`${OTHER_HOST}/hits`);
  return Number(await response.text());
}

// Tries to reach the other host by fetch, image, audio, iframe and font.
async function probeOtherHost(page: Page): Promise<void> {
  await page.evaluate(async (host) => {
    const attempts: Promise<unknown>[] = [
      fetch(`${host}/fetch`, { method: "POST", body: "secret" }).catch(() => undefined),
      new FontFace("probe", `url(${host}/font.woff2)`).load().catch(() => undefined),
    ];
    new Image().src = `${host}/image.png`;
    const audio = document.createElement("audio");
    audio.src = `${host}/audio.mp3`;
    document.body.append(audio);
    const frame = document.createElement("iframe");
    frame.src = `${host}/frame.html`;
    document.body.append(frame);
    await Promise.all(attempts);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }, OTHER_HOST);
}

test.beforeEach(async ({ page }) => {
  await page.request.post(`${OTHER_HOST}/reset`);
});

test("the island hydrates under the meta CSP", async ({ page }) => {
  await page.goto("/tools/hello/");
  await expect(page.locator('meta[http-equiv="content-security-policy"]')).toHaveAttribute(
    "content",
    /default-src 'self'/,
  );
  await page.getByRole("button", { name: "Say hello" }).click();
  await expect(page.getByTestId("hello-output")).toHaveText("Hello x1");
});

test("the CSP blocks fetch, image, audio, iframe and font loads to another host", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    const directive = message.text().split(VIOLATION_PREFIX)[1];
    if (directive !== undefined) violations.push(directive);
  });
  await page.addInitScript((prefix) => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.info(prefix + event.effectiveDirective);
    });
  }, VIOLATION_PREFIX);
  await page.goto("/tools/hello/");
  await probeOtherHost(page);

  expect(await otherHostHits(page)).toBe(0);
  for (const directive of PROBED_DIRECTIVES) {
    expect(violations).toContain(directive);
  }
});

test.describe("control: without the CSP", () => {
  test.use({ bypassCSP: true });

  test("the same probes reach the other host", async ({ page }) => {
    await page.goto("/tools/hello/");
    await probeOtherHost(page);
    expect(await otherHostHits(page)).toBeGreaterThanOrEqual(PROBED_DIRECTIVES.length);
  });
});
