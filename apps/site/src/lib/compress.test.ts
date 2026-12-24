import { expect, test } from "bun:test";

import { compressResult } from "./compress";

test("the result line gives the cut, or says the file is already small", () => {
  expect(compressResult(1_392_736, 582_000)).toMatch(/: 58% smaller\.$/);
  expect(compressResult(953, 953)).toContain("already small");
});

test("a target that is not reached is said in the result line", () => {
  expect(compressResult(1_000_000, 800_000, 500_000)).toContain("It could not reach 500 KB.");
  expect(compressResult(1_000_000, 1_000_000, 500_000)).toContain("could not reach 500 KB.");
});
