import { expect, test } from "bun:test";

import { frameLimits, startingFrame } from "./image-border";

test("frameLimits: a quarter of the short side, and fully round short sides", () => {
  expect(frameLimits(400, 300, 0)).toEqual({ border: 75, radius: 150 });
  expect(frameLimits(400, 300, 20)).toEqual({ border: 75, radius: 170 });
  expect(frameLimits(20_000, 8000, 0).border).toBe(1000);
  expect(frameLimits(2, 1, 0)).toEqual({ border: 1, radius: 1 });
});

test("startingFrame is visible but small", () => {
  expect(startingFrame(400, 300)).toEqual({ border: 9, colour: "#ffffff", radius: 15 });
});
