import { expect, test } from "bun:test";

import { PDFDict, PDFDocument, PDFName, PDFNumber } from "@cantoo/pdf-lib";

import { openPdf, openWithPassword } from "../src/pdf/open";
import { protectTool } from "../src/protect/protect";
import { unlockTool } from "../src/unlock/unlock";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function protect(name: string, options: unknown): Promise<Uint8Array<ArrayBuffer> | string> {
  const result = await protectTool.run([await fixture(name)], options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");
  return output;
}

/** The permission bits written in the file: 4 print, 8 change, 16 copy (ISO 32000, table 22). */
async function permissionBits(bytes: Uint8Array): Promise<number> {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const encrypt = pdf.context.lookup(pdf.context.trailerInfo.Encrypt, PDFDict);
  return encrypt.lookup(PDFName.of("P"), PDFNumber).asNumber() & (4 | 8 | 16);
}

test("the password protects with AES-256; it opens, and Unlock gives the pages back", async () => {
  const locked = await protect("bookmarks.pdf", { password: "pass word", limits: null });
  if (typeof locked === "string") throw new Error(locked);
  expect((await openPdf(locked)).ok).toBe(false);
  expect(await openWithPassword(locked, "wrong")).toMatchObject({ ok: false });
  expect(await permissionBits(locked)).toBe(4 | 8 | 16);
  const unlocked = await unlockTool.run([locked], { password: "pass word" }, () => undefined);
  const [output] = unlocked.ok ? unlocked.outputs : [];
  if (output === undefined) throw new Error("unlock failed");
  const reopened = await openPdf(output);
  expect(reopened.ok && reopened.pdf.getPageCount()).toBe(2);
});

test("limits are written, and the owner password opens the file too", async () => {
  const limits = { ownerPassword: "owner", printing: true, copying: false, changing: false };
  const locked = await protect("hello.pdf", { password: "open", limits });
  if (typeof locked === "string") throw new Error(locked);
  expect(await permissionBits(locked)).toBe(4);
  expect((await openWithPassword(locked, "owner")).ok).toBe(true);
  const none = await protect("hello.pdf", {
    password: "open",
    limits: { ...limits, printing: false },
  });
  if (typeof none === "string") throw new Error(none);
  expect(await permissionBits(none)).toBe(0);
});

test("an empty password, an owner password equal to it, bad options or a protected PDF are refused", async () => {
  const limits = { ownerPassword: "same", printing: true, copying: true, changing: true };
  expect(await protect("hello.pdf", { password: "", limits: null })).toBe("invalid-options");
  expect(await protect("hello.pdf", { password: "same", limits })).toBe("invalid-options");
  expect(await protect("hello.pdf", { password: "x", limits: { ...limits, copying: "no" } })).toBe(
    "invalid-options",
  );
  expect(await protect("hello.pdf", { password: "x" })).toBe("invalid-options");
  expect(await protect("restricted.pdf", { password: "x", limits: null })).toBe("protected-pdf");
});

test("inspect names only a signature as lost: forms and bookmarks stay", async () => {
  expect(await protectTool.inspect?.(await fixture("form.pdf"))).toEqual({
    ok: true,
    info: { pageCount: 1, losses: [] },
  });
  expect(await protectTool.inspect?.(await fixture("signed.pdf"))).toMatchObject({
    ok: true,
    info: { losses: ["signature"] },
  });
});
