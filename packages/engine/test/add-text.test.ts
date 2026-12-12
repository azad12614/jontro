// Add text (M3 step 8, D-110): the settings parser and the line wrap. Drawing needs OffscreenCanvas
// and fonts, which Bun lacks: the page is proven in all three browsers (apps/site/e2e/add-text.e2e.ts).
import { expect, test } from "bun:test";

import { addTextTool } from "../src/add-text/add-text";
import { parseTextSettings, wrapLines } from "../src/add-text/text-layout";
import { fixture } from "./fixture";

const settings = {
  text: "Hello",
  font: "barlow",
  size: "medium",
  color: "white",
  outline: "thin",
  layout: "bar-below",
  place: 7,
  bar: "black",
} as const;

test("parseTextSettings takes all eight settings exactly (fail safe)", () => {
  expect(parseTextSettings(settings)).toEqual(settings);
  expect(parseTextSettings({ ...settings, text: "শুভ নববর্ষ" })?.text).toBe("শুভ নববর্ষ");
  for (const value of [
    undefined,
    { ...settings, text: " " },
    { ...settings, text: "x".repeat(201) },
    { ...settings, text: "日本" },
    { ...settings, font: "comic-sans" },
    { ...settings, size: "huge" },
    { ...settings, color: "pink" },
    { ...settings, outline: "fat" },
    { ...settings, layout: "bar-left" },
    { ...settings, place: 9 },
    { ...settings, bar: "red" },
    { ...settings, extra: 1 },
  ]) {
    expect(parseTextSettings(value)).toBeUndefined();
  }
});

// One unit per character, so widths are easy to see.
const measure = (line: string) => line.length;

test("wrapLines breaks at spaces, and a long word between letters", () => {
  expect(wrapLines("one two three four", 9, measure)).toEqual(["one two", "three", "four"]);
  expect(wrapLines("  spaced   out  ", 20, measure)).toEqual(["spaced out"]);
  expect(wrapLines("abcdefghij xy", 4, measure)).toEqual(["abcd", "efgh", "ij", "xy"]);
  // A Bangla conjunct (ক্ষ) is one grapheme: it is never split.
  expect(wrapLines("ক্ষক্ষ", 3, measure)).toEqual(["ক্ষ", "ক্ষ"]);
});

test("the tool refuses bad options and the wrong number of font files", async () => {
  const tool = addTextTool();
  const image = await fixture("transparent.png");
  const output = {
    type: "image/png",
    quality: 0.9,
    background: "#ffffff",
    forceWebpFallback: false,
  };
  const invalid = { ok: false, error: { kind: "invalid-options" } } as const;
  const progress = () => undefined;
  expect(await tool.run([image], { text: { ...settings, size: "x" }, output }, progress)).toEqual(
    invalid,
  );
  // Barlow needs five font files (its own two, Hind Siliguri's three), then the image.
  expect(await tool.run([image, image], { text: settings, output }, progress)).toEqual(invalid);
  expect(await tool.run([image], { text: settings, output, extra: 1 }, progress)).toEqual(invalid);
});
