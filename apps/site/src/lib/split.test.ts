import { expect, test } from "bun:test";

import { fieldText, pagesInField, splitNames } from "./split";

test("the field and the chosen pages convert both ways", () => {
  expect([...pagesInField("1-3, 8", 10)]).toEqual([1, 2, 3, 8]);
  expect(pagesInField("1-", 4).size).toBe(4);
  expect(pagesInField("1-x", 4).size).toBe(0);
  expect(fieldText(new Set([8, 2, 1, 3, 5, 6]))).toBe("1-3, 5-6, 8");
  expect(fieldText(new Set([4]))).toBe("4");
  expect(fieldText(new Set())).toBe("");
});

test("each mode names its outputs after the input file", () => {
  expect(splitNames("Lease.PDF", "keep", 1, "1-3", 9)).toEqual(["Lease-pages.pdf"]);
  expect(splitNames("a.pdf", "ranges", 2, "1-3, 8-", 9)).toEqual([
    "a-pages-1-3.pdf",
    "a-pages-8-9.pdf",
  ]);
  expect(splitNames("a.pdf", "ranges", 1, "4", 9)).toEqual(["a-page-4.pdf"]);
  expect(splitNames("a.pdf", "every", 2, "", 9)).toEqual(["a-part-1.pdf", "a-part-2.pdf"]);
  expect(splitNames("a.pdf", "odd-even", 1, "", 1)).toEqual(["a-odd.pdf"]);
});
