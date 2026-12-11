import { expect, test } from "bun:test";

import { duplicate, moveTo, planOptions, remove, startPlan, turn } from "./organize";

const keys = (plan: readonly { readonly key: number }[]): number[] => plan.map((item) => item.key);

test("turns go both ways and wrap around", () => {
  const plan = startPlan(2);
  const left = turn(plan, new Set([1]), -90);
  expect(left.map((item) => item.rotation)).toEqual([270, 0]);
  expect(turn(left, new Set([1]), 90).map((item) => item.rotation)).toEqual([0, 0]);
});

test("duplicate puts a copy with a new key right after each chosen page", () => {
  const plan = duplicate(startPlan(3), new Set([1, 3]));
  expect(keys(plan)).toEqual([1, 4, 2, 3, 5]);
  expect(plan.map((item) => item.page)).toEqual([1, 1, 2, 3, 3]);
});

test("remove takes chosen pages out, but never every page", () => {
  expect(keys(remove(startPlan(3), new Set([2])))).toEqual([1, 3]);
  expect(keys(remove(startPlan(2), new Set([1, 2])))).toEqual([1, 2]);
});

test("move to a position keeps the chosen pages' order", () => {
  const plan = startPlan(6);
  expect(keys(moveTo(plan, new Set([5, 2]), 1))).toEqual([2, 5, 1, 3, 4, 6]);
  expect(keys(moveTo(plan, new Set([1]), 99))).toEqual([2, 3, 4, 5, 6, 1]);
  expect(keys(moveTo(plan, new Set([6]), 3))).toEqual([1, 2, 6, 3, 4, 5]);
});

test("the engine gets source pages and turns in the new order", () => {
  const plan = turn([...startPlan(2)].reverse(), new Set([2]), 90);
  expect(planOptions(plan)).toEqual({
    pages: [
      { page: 2, rotation: 90 },
      { page: 1, rotation: 0 },
    ],
  });
});
