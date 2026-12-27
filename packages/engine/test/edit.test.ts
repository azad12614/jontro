import { expect, test } from "bun:test";

import { openPdfjs, pageHasImage, readPageText } from "../src/pdf/pdfjs";

import { editTool } from "../src/edit/edit";
import { fixture } from "./fixture";

/** Runs the tool, then opens the output PDF. */
async function runEdit(
  inputs: readonly Uint8Array<ArrayBuffer>[],
  options: unknown,
): Promise<{ ok: boolean; error?: string; output?: Uint8Array<ArrayBuffer> }> {
  const result = await editTool.run(inputs, options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output] = result.outputs;
  if (output === undefined) return { ok: false, error: "no-output" };
  return { ok: true, output };
}

const RED = { r: 1, g: 0, b: 0 };
const BLUE = { r: 0, g: 0, b: 1 };

const BASE_OPTIONS = {
  pages: "1",
  edits: [],
} as const;

test("draws text on the chosen page", async () => {
  const found = await runEdit([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "text",
        x: 100,
        y: 100,
        text: "Hello Edit",
        size: 24,
        color: RED,
      },
    ],
  });
  if (!found.ok || found.output === undefined) throw new Error(found.error ?? "failed");
  const opened = await openPdfjs(new Uint8Array(found.output));
  if (!opened.ok) throw new Error("open failed");
  const text = await readPageText(opened.document.pdf, 1);
  await opened.document.close();
  expect(text).toContain("Hello Edit");
});

test("leaves unchosen pages without the edit", async () => {
  const found = await runEdit([await fixture("bookmarks.pdf")], {
    ...BASE_OPTIONS,
    pages: "1",
    edits: [
      {
        kind: "text",
        x: 100,
        y: 100,
        text: "ONLY PAGE 1",
        size: 24,
        color: RED,
      },
    ],
  });
  if (!found.ok || found.output === undefined) throw new Error(found.error ?? "failed");
  const opened = await openPdfjs(new Uint8Array(found.output));
  if (!opened.ok) throw new Error("open failed");
  const page1 = await readPageText(opened.document.pdf, 1);
  const page2 = await readPageText(opened.document.pdf, 2);
  await opened.document.close();
  expect(page1).toContain("ONLY PAGE 1");
  expect(page2).not.toContain("ONLY PAGE 1");
});

test("draws a rectangle on the page", async () => {
  const found = await runEdit([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "rectangle",
        x: 100,
        y: 100,
        width: 72,
        height: 36,
        color: BLUE,
        border: 2,
      },
    ],
  });
  if (!found.ok) throw new Error(found.error ?? "failed");
});

test("draws an ellipse on the page", async () => {
  const found = await runEdit([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "ellipse",
        x: 100,
        y: 100,
        width: 72,
        height: 36,
        color: RED,
      },
    ],
  });
  if (!found.ok) throw new Error(found.error ?? "failed");
});

test("draws a line on the page", async () => {
  const found = await runEdit([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "line",
        x1: 50,
        y1: 50,
        x2: 200,
        y2: 200,
        color: RED,
        width: 2,
      },
    ],
  });
  if (!found.ok) throw new Error(found.error ?? "failed");
});

test("draws an arrow on the page", async () => {
  const found = await runEdit([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "arrow",
        x1: 50,
        y1: 50,
        x2: 200,
        y2: 200,
        color: BLUE,
        width: 2,
      },
    ],
  });
  if (!found.ok) throw new Error(found.error ?? "failed");
});

test("embeds an image on the page", async () => {
  const found = await runEdit([await fixture("hello.pdf"), await fixture("transparent.png")], {
    ...BASE_OPTIONS,
    edits: [
      {
        kind: "image",
        x: 100,
        y: 100,
        width: 72,
        height: 36,
        imageIndex: 0,
      },
    ],
  });
  if (!found.ok || found.output === undefined) throw new Error(found.error ?? "failed");
  const opened = await openPdfjs(new Uint8Array(found.output));
  if (!opened.ok) throw new Error("open failed");
  const hasImage = await pageHasImage(opened.document.pdf, 1);
  await opened.document.close();
  expect(hasImage).toBe(true);
});

test("refuses bad options", async () => {
  const result = await editTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, edits: [{ kind: "text", x: -1, y: 100, text: "x", size: 24, color: RED }] },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses unknown edit kind", async () => {
  const result = await editTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, edits: [{ kind: "scribble", x: 100, y: 100 }] },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("inspect reports page count", async () => {
  const inspect = editTool.inspect;
  if (inspect === undefined) throw new Error("no inspect");
  const result = await inspect(await fixture("hello.pdf"));
  if (!result.ok) throw new Error(result.error.kind);
  expect(result.info.pageCount).toBeGreaterThan(0);
});
