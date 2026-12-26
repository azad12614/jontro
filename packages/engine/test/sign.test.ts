import { expect, test } from "bun:test";

import { openPdfjs, pageHasImage } from "../src/pdf/pdfjs";

import { signTool } from "../src/sign/sign";
import { fixture } from "./fixture";

/** Runs the tool, then checks the chosen page has the signature image. */
async function signedPage(
  input: Uint8Array<ArrayBuffer>,
  sig: Uint8Array<ArrayBuffer>,
  options: unknown,
  page: number,
): Promise<{ ok: boolean; error?: string; hasImage?: boolean }> {
  const result = await signTool.run([input, sig], options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output] = result.outputs;
  if (output === undefined) return { ok: false, error: "no-output" };
  const opened = await openPdfjs(new Uint8Array(output));
  if (!opened.ok) return { ok: false, error: "open-failed" };
  const hasImage = await pageHasImage(opened.document.pdf, page);
  await opened.document.close();
  return { ok: true, hasImage };
}

/** A tiny 1x1 black PNG (89 bytes). */
const SIG_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0x0f, 0x00, 0x01,
  0x01, 0x00, 0x05, 0x00, 0x00, 0x1a, 0x0b, 0x37, 0x2d, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

const OPTIONS = {
  pages: "1",
  x: 100,
  y: 100,
  width: 72,
  height: 36,
} as const;

test("embeds the signature image on the chosen page", async () => {
  const found = await signedPage(await fixture("hello.pdf"), SIG_PNG, OPTIONS, 1);
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.hasImage).toBe(true);
});

test("leaves unchosen pages without the image", async () => {
  const found = await signedPage(
    await fixture("bookmarks.pdf"),
    SIG_PNG,
    { ...OPTIONS, pages: "1" },
    2,
  );
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.hasImage).toBe(false);
});

test("refuses a non-PNG signature", async () => {
  const notPng = new Uint8Array([0x47, 0x49, 0x46, 0x38]); // GIF header
  const result = await signTool.run(
    [await fixture("hello.pdf"), notPng],
    OPTIONS,
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses bad options", async () => {
  const result = await signTool.run(
    [await fixture("hello.pdf"), SIG_PNG],
    { ...OPTIONS, width: -10 },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("inspect reports page count", async () => {
  const opened = await openPdfjs(await fixture("hello.pdf"));
  if (!opened.ok) throw new Error("open failed");
  const inspect = signTool.inspect;
  if (inspect === undefined) throw new Error("no inspect");
  const result = await inspect(await fixture("hello.pdf"));
  if (!result.ok) throw new Error(result.error.kind);
  await opened.document.close();
  expect(result.info.pageCount).toBeGreaterThan(0);
});
