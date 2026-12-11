import { expect, test } from "bun:test";

import { mergeTool } from "../src/merge/merge";
import { organizeTool } from "../src/organize/organize";
import { openPdf } from "../src/pdf/open";
import { fixture } from "./fixture";

/** Each page as A (A4) or S (square), with its rotation when not 0, for example "A90". */
async function shapes(bytes: Uint8Array): Promise<string[]> {
  const opened = await openPdf(bytes);
  if (!opened.ok) return [opened.error.kind];
  return opened.pdf.getPages().map((page) => {
    const shape = page.getSize().width > 300 ? "A" : "S";
    const angle = page.getRotation().angle;
    return angle === 0 ? shape : `${shape}${String(angle)}`;
  });
}

/** A 3-page PDF: A S A. */
async function source(): Promise<Uint8Array<ArrayBuffer>> {
  const a = await fixture("hello.pdf");
  const merged = await mergeTool.run(
    [a, await fixture("jpx-image.pdf"), a],
    undefined,
    () => undefined,
  );
  const [output] = merged.ok ? merged.outputs : [];
  if (output === undefined) throw new Error("merge failed");
  return output;
}

async function organize(pages: unknown): Promise<string[] | string> {
  const result = await organizeTool.run([await source()], { pages }, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  return output === undefined ? "none" : shapes(output);
}

test("reorders, duplicates, deletes and turns pages in one plan", async () => {
  expect(
    await organize([
      { page: 2, rotation: 90 },
      { page: 1, rotation: 0 },
      { page: 2, rotation: 0 },
      { page: 1, rotation: 270 },
    ]),
  ).toEqual(["S90", "A", "S", "A270"]);
});

test("a turn adds to the page's own rotation", async () => {
  const turned = await organizeTool.run(
    [await source()],
    { pages: [{ page: 1, rotation: 90 }] },
    () => undefined,
  );
  const [once] = turned.ok ? turned.outputs : [];
  if (once === undefined) throw new Error("organize failed");
  const again = await organizeTool.run(
    [once],
    { pages: [{ page: 1, rotation: 270 }] },
    () => undefined,
  );
  const [twice] = again.ok ? again.outputs : [];
  expect(twice === undefined ? [] : await shapes(twice)).toEqual(["A"]);
});

test("a plan that does not fit the file is refused", async () => {
  for (const pages of [
    [],
    [{ page: 4, rotation: 0 }],
    [{ page: 1, rotation: 45 }],
    [{ page: 1 }],
    [{ page: 1, rotation: 0, extra: 1 }],
    "1-3",
  ]) {
    expect(await organize(pages)).toBe("invalid-options");
  }
});

test("a protected PDF is refused, even one that opens with no password (D-066)", async () => {
  for (const name of ["restricted.pdf", "user-password.pdf"]) {
    const result = await organizeTool.run(
      [await fixture(name)],
      { pages: [{ page: 1, rotation: 0 }] },
      () => undefined,
    );
    expect(result.ok ? "ok" : result.error.kind).toBe("protected-pdf");
  }
});
