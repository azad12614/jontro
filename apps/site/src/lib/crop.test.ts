import { expect, test } from "bun:test";

import { cropOptions, cropSummary, cutsSomething, moveSide, NO_CROP } from "./crop";

test("a side moves within 0 and its opposite side, so a tenth of the page stays", () => {
  expect(moveSide(NO_CROP, 0, 0.25)).toEqual([0.25, 0, 0, 0]);
  expect(moveSide([0, 0, 0.5, 0], 0, 0.7)).toEqual([0.4, 0, 0.5, 0]);
  expect(moveSide(NO_CROP, 3, -0.2)).toEqual([0, 0, 0, 0]);
  expect(moveSide(NO_CROP, 1, 0.12345)).toEqual([0, 0.123, 0, 0]);
});

test("the summary reads in percent, side by side", () => {
  expect(cropSummary([0.1, 0, 0.055, 0])).toBe("Cut: top 10%, right 0%, bottom 6%, left 0%.");
});

test("options keep only exceptions for chosen pages, in page order", () => {
  const exceptions = new Map([
    [5, [0.1, 0, 0, 0] as const],
    [2, NO_CROP],
    [9, NO_CROP],
  ]);
  const options = cropOptions("1-5", NO_CROP, exceptions, new Set([1, 2, 3, 4, 5]));
  expect(options.exceptions.map(({ page }) => page)).toEqual([2, 5]);
  expect(cutsSomething(options)).toBe(true);
  expect(cutsSomething(cropOptions("1", NO_CROP, new Map(), new Set([1])))).toBe(false);
});
