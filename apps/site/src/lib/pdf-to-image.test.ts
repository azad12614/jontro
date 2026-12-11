import { expect, test } from "bun:test";

import { imageNames, pagesInOrder, parseShrunk, shrunkMessage } from "./pdf-to-image";

test("pages keep the typed order, and names follow the file and the format", () => {
  expect(pagesInOrder("3, 1-2", 4)).toEqual([3, 1, 2]);
  expect(pagesInOrder("9", 4)).toEqual([]);
  expect(imageNames("lease.pdf", [3, 1, 3], "jpg")).toEqual([
    "lease-page-3.jpg",
    "lease-page-1.jpg",
    "lease-page-3-2.jpg",
  ]);
});

test("the shrink report is parsed strictly and named in one sentence", () => {
  const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  expect(parseShrunk(bytes({ shrunk: [2, 5] }))).toEqual([2, 5]);
  for (const bad of [{ shrunk: ["2"] }, { shrunk: [0] }, {}, [1]]) {
    expect(parseShrunk(bytes(bad))).toBeUndefined();
  }
  expect(shrunkMessage([], 300)).toBeUndefined();
  expect(shrunkMessage([2], 300)).toBe(
    "Page 2 was too big for this browser at 300 DPI, so the image is smaller.",
  );
  expect(shrunkMessage([1, 2, 5], 150)).toBe(
    "Pages 1, 2 and 5 were too big for this browser at 150 DPI, so the image is smaller.",
  );
});
