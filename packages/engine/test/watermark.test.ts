import { expect, test } from "bun:test";
import { degrees, PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { openPdfjs, readPageText } from "../src/pdf/pdfjs";
import { firstNonLatin } from "../src/pdf/win-ansi";
import { place } from "../src/pdf/place";
import { watermarkTool } from "../src/watermark/watermark";
import { fixture } from "./fixture";

const text = { kind: "text", pages: "1-", opacity: 0.3, angle: 45, place: 4 };
const mark = { ...text, text: "DRAFT", size: "large", color: "red" };

async function run(
  inputs: Uint8Array<ArrayBuffer>[],
  options: unknown,
): Promise<Uint8Array | string> {
  const result = await watermarkTool.run(inputs, options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) throw new Error("no output");
  return output;
}

test("the Latin guard matches the characters Helvetica can write", async () => {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  const known = new Set(font.getCharacterSet());
  for (let point = 0x20; point < 0x3000; point++) {
    expect([point, firstNonLatin(String.fromCodePoint(point)) === undefined]).toEqual([
      point,
      known.has(point),
    ]);
  }
  expect(firstNonLatin("Café – 50 €")).toBeUndefined();
  expect(firstNonLatin("Draft খসড়া")).toBe("খ");
});

test("a text mark is written on the chosen pages only", async () => {
  const output = await run([await fixture("bookmarks.pdf")], { ...mark, pages: "2" });
  if (typeof output === "string") throw new Error(output);
  const opened = await openPdfjs(new Uint8Array(output));
  if (!opened.ok) throw new Error("open");
  expect(await readPageText(opened.document.pdf, 1)).not.toContain("DRAFT");
  expect(await readPageText(opened.document.pdf, 2)).toContain("DRAFT");
  await opened.document.close();
});

test("overlapping ranges stamp a page once", async () => {
  const output = await run([await fixture("bookmarks.pdf")], { ...mark, pages: "1-2, 2" });
  if (typeof output === "string") throw new Error(output);
  const opened = await openPdfjs(new Uint8Array(output));
  if (!opened.ok) throw new Error("open");
  expect((await readPageText(opened.document.pdf, 2)).split("DRAFT")).toHaveLength(2);
  await opened.document.close();
});

test("place: on a page too small for the edge, the mark still fits with a positive size", async () => {
  const page = (await PDFDocument.create()).addPage([60, 60]);
  const at = place(page, 100, 20, { angle: 0, place: 0 });
  expect(at.fit).toBeGreaterThan(0);
  expect(at.x).toBeGreaterThanOrEqual(0);
  expect(at.x + 100 * at.fit).toBeLessThanOrEqual(60);
});

test("an image mark takes a PNG or JPG", async () => {
  const image = { kind: "image", pages: "1", opacity: 1, angle: 0, place: 0, scale: 0.5 };
  const hello = await fixture("hello.pdf");
  expect(typeof (await run([hello, await fixture("transparent.png")], image))).not.toBe("string");
  expect(typeof (await run([hello, await fixture("orientation-6.jpg")], image))).not.toBe("string");
  expect(await run([hello, await fixture("tiny.gif")], image)).toBe("unknown-file-type");
});

test("place: centred on the page as shown, shrunk to fit, turned with the page", async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([600, 800]);
  const centre = place(page, 100, 20, { angle: 0, place: 4 });
  expect([centre.x, centre.y, centre.fit, centre.rotate.angle]).toEqual([250, 390, 1, 0]);
  // Top left keeps half an inch from the edges.
  const corner = place(page, 100, 20, { angle: 0, place: 0 });
  expect([corner.x, corner.y]).toEqual([36, 800 - 36 - 20]);
  expect(place(page, 1056, 20, { angle: 0, place: 4 }).fit).toBe(0.5);
  // A page shown turned 90: the shown centre (400, 300) is stored at (600 - 300, 400).
  page.setRotation(degrees(90));
  const turned = place(page, 100, 20, { angle: 0, place: 4 });
  expect([turned.x, turned.y, turned.rotate.angle]).toEqual([310, 350, 90]);
});

test("Bangla text, a bad option or a missing image is refused", async () => {
  const hello = await fixture("hello.pdf");
  const font = new Uint8Array(
    await Bun.file(new URL("../assets/hind-siliguri-600.ttf", import.meta.url)).arrayBuffer(),
  );
  // Bangla is written, not refused: Hind Siliguri 600 is embedded and subset (D-152).
  const output = await run([hello, font], { ...mark, text: "খসড়া" });
  if (typeof output === "string") throw new Error(output);
  const opened = await openPdfjs(new Uint8Array(output));
  if (!opened.ok) throw new Error("open");
  expect(await readPageText(opened.document.pdf, 1)).toContain("খসড়া");
  await opened.document.close();
  expect(await run([hello], { ...mark, opacity: 0 })).toBe("invalid-options");
  expect(await run([hello], { ...mark, angle: 30 })).toBe("invalid-options");
  expect(await run([hello], { ...mark, text: " " })).toBe("invalid-options");
  expect(await run([hello], { ...text, kind: "image", scale: 0.5 })).toBe("invalid-options");
  expect(await run([await fixture("restricted.pdf")], mark)).toBe("protected-pdf");
});

test("a JPG mark turned by its EXIF is drawn upright, its bytes unchanged", async () => {
  const image = { kind: "image", pages: "1", opacity: 0.5, angle: 0, place: 0, scale: 0.5 };
  const hello = await fixture("hello.pdf");
  const out = await run([hello, await fixture("orientation-6.jpg")], image);
  if (typeof out === "string") throw new Error(out);
  const text = Buffer.from(out).toString("latin1");
  // Stored 4 x 2: the bytes stay that way, and the drawing turns.
  expect(text).toMatch(/\/Width 4\b/);
  expect(text).toMatch(/\/Height 2\b/);
});
