import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { openPdf } from "../src/pdf/open";
import { unlockTool } from "../src/unlock/unlock";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

/** Unlocks, then opens the output as every other tool does: the page count, or the error kind. */
async function unlock(input: Uint8Array<ArrayBuffer>, options: unknown): Promise<unknown> {
  const result = await unlockTool.run([input], options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) return undefined;
  const reopened = await openPdf(output);
  return reopened.ok ? reopened.pdf.getPageCount() : reopened.error.kind;
}

test("the qpdf fixtures open with the known password and come out unprotected", async () => {
  expect(await unlock(await fixture("user-password.pdf"), { password: "jontro" })).toBe(1);
  expect(await unlock(await fixture("user-password.pdf"), { password: "jontro-owner" })).toBe(1);
  expect(await unlock(await fixture("restricted.pdf"), { password: "jontro-owner" })).toBe(1);
  expect(await unlock(await fixture("restricted-rc4.pdf"), { password: "jontro-owner" })).toBe(1);
});

test("a pdf-lib-protected PDF unlocks to a file pdf-lib reopens (the spike's stale /Encrypt)", async () => {
  const source = await PDFDocument.load(await fixture("bookmarks.pdf"));
  source.encrypt({ userPassword: "u1", ownerPassword: "o1" });
  const locked = new Uint8Array(await source.save());
  expect(await unlock(locked, { password: "u1" })).toBe(2);
  expect(await unlock(locked, { password: "o1" })).toBe(2);
});

test("a wrong or empty password, an unprotected PDF and bad options are refused", async () => {
  const restricted = await fixture("restricted.pdf");
  expect(await unlock(restricted, { password: "nope" })).toBe("wrong-password");
  // A restricted PDF opens without a password elsewhere; Unlock never tries an empty one (D-066).
  expect(await unlock(restricted, { password: "" })).toBe("needs-password");
  expect(await unlock(await fixture("hello.pdf"), { password: "x" })).toBe("not-protected");
  expect(await unlock(restricted, { password: 1 })).toBe("invalid-options");
  expect(await unlock(restricted, { password: "x", keep: true })).toBe("invalid-options");
});

test("inspect takes a protected PDF and refuses an unprotected one", async () => {
  expect(await unlockTool.inspect?.(await fixture("user-password.pdf"))).toEqual({
    ok: true,
    info: { pageCount: 1, losses: [] },
  });
  expect(await unlockTool.inspect?.(await fixture("hello.pdf"))).toEqual({
    ok: false,
    error: { kind: "not-protected" },
  });
});
