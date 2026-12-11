import { parsePageRanges } from "@jontro/engine";
import { expect, test } from "bun:test";

import { copyLossMessage, pageRangeMessage } from "./pdf-text";

function messageFor(text: string, pageCount: number): string | undefined {
  const result = parsePageRanges(text, pageCount);
  return result.ok ? undefined : pageRangeMessage(result.error);
}

test("every page range error gets a plain sentence that names the problem", () => {
  expect(messageFor("", 3)).toBe("Enter the pages, for example 1-3, 5.");
  expect(messageFor("a", 3)).toBe(
    '"a" is not a page or a range. Use page numbers, such as 2 or 4-6.',
  );
  expect(messageFor("3-1", 3)).toBe('"3-1" runs backwards. Put the smaller page number first.');
  expect(messageFor("4", 3)).toBe('This PDF has 3 pages, so "4" is not in it.');
  expect(messageFor("2", 1)).toBe('This PDF has 1 page, so "2" is not in it.');
});

test("the warning lists what a copy loses, and is absent when nothing is", () => {
  expect(copyLossMessage([])).toBeUndefined();
  expect(copyLossMessage(["bookmarks"])).toBe("The new file will not keep its bookmarks.");
  expect(copyLossMessage(["form-fields", "bookmarks", "signature"])).toBe(
    "The new file will not keep its form fields, its bookmarks and its digital signature.",
  );
});
