import { expect, test } from "bun:test";

import { pagesInRanges, parsePageRanges } from "../src/pdf/page-ranges";

test("parses single pages, ranges and open ranges, in the order typed", () => {
  expect(parsePageRanges("1-3, 5, 8-", 10)).toEqual({
    ok: true,
    ranges: [
      { first: 1, last: 3 },
      { first: 5, last: 5 },
      { first: 8, last: 10 },
    ],
  });
  expect(parsePageRanges(" 7 , 2 - 4 ,", 9)).toEqual({
    ok: true,
    ranges: [
      { first: 7, last: 7 },
      { first: 2, last: 4 },
    ],
  });
});

test("rejects empty, malformed, backwards and missing pages with a typed error", () => {
  expect(parsePageRanges(" , ", 5)).toEqual({ ok: false, error: { kind: "empty" } });
  for (const part of ["a", "0", "-3", "1-2-3", "1.5", "2 3"]) {
    expect(parsePageRanges(part, 5)).toEqual({ ok: false, error: { kind: "not-a-range", part } });
  }
  expect(parsePageRanges("4-2", 5)).toEqual({
    ok: false,
    error: { kind: "backwards", part: "4-2" },
  });
  expect(parsePageRanges("1, 6", 5)).toEqual({
    ok: false,
    error: { kind: "past-the-end", part: "6", pageCount: 5 },
  });
  expect(parsePageRanges("9-", 5)).toEqual({ ok: false, error: { kind: "backwards", part: "9-" } });
});

test("pagesInRanges lists each page once, in page order", () => {
  const parsed = parsePageRanges("4-5, 1-3, 2", 5);
  expect(parsed.ok && pagesInRanges(parsed.ranges)).toEqual([1, 2, 3, 4, 5]);
});
