import { expect, test } from "bun:test";

import { compressResult } from "./compress";

test("the result line gives the cut, or says the file is already small", () => {
  expect(compressResult(1_392_736, 582_000)).toMatch(/: 58% smaller\.$/);
  expect(compressResult(953, 953)).toContain("already small");
});
