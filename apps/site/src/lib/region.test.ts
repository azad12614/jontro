import { describe, expect, test } from "bun:test";

import { dragCorner, fullRegion, moveRegion, setField } from "@/lib/region";

const image = { width: 400, height: 300 };

describe("fullRegion", () => {
  test("the whole image with no ratio, the largest centred box with one", () => {
    expect(fullRegion(image, undefined)).toEqual({ x: 0, y: 0, width: 400, height: 300 });
    expect(fullRegion(image, 1)).toEqual({ x: 50, y: 0, width: 300, height: 300 });
    expect(fullRegion(image, 16 / 9)).toEqual({ x: 0, y: 37, width: 400, height: 225 });
  });
});

describe("moveRegion", () => {
  test("moves in whole pixels and stops at the edges", () => {
    const box = { x: 10, y: 10, width: 100, height: 50 };
    expect(moveRegion(box, 5.4, -3, image)).toEqual({ ...box, x: 15, y: 7 });
    expect(moveRegion(box, -50, 999, image)).toEqual({ ...box, x: 0, y: 250 });
  });
});

describe("dragCorner", () => {
  const box = { x: 100, y: 100, width: 100, height: 100 };

  test("keeps the opposite corner and stops at the image's edges", () => {
    expect(dragCorner(box, "bottom-right", 250, 260, image, undefined)).toEqual({
      ...box,
      width: 150,
      height: 160,
    });
    expect(dragCorner(box, "top-left", -20, 50, image, undefined)).toEqual({
      x: 0,
      y: 50,
      width: 200,
      height: 150,
    });
    // Dragged past the fixed corner: never smaller than 1 x 1.
    expect(dragCorner(box, "bottom-right", 0, 0, image, undefined)).toEqual({
      ...box,
      width: 1,
      height: 1,
    });
  });

  test("with a ratio, the width leads and both shrink at an edge", () => {
    expect(dragCorner(box, "bottom-right", 260, 0, image, 2)).toEqual({
      ...box,
      width: 160,
      height: 80,
    });
    // 250 wide at 1:1 would pass the bottom (200 px of room): the height stops at 200.
    expect(dragCorner(box, "bottom-right", 350, 0, image, 1)).toEqual({
      ...box,
      width: 200,
      height: 200,
    });
  });
});

describe("setField", () => {
  const box = { x: 10, y: 10, width: 100, height: 50 };

  test("X and Y move, width and height resize, the ratio follows", () => {
    expect(setField(box, "x", 30, image, undefined)).toEqual({ ...box, x: 30 });
    expect(setField(box, "width", 120, image, undefined)).toEqual({ ...box, width: 120 });
    expect(setField(box, "width", 120, image, 2)).toEqual({ ...box, width: 120, height: 60 });
    expect(setField(box, "height", 70, image, 2)).toEqual({ ...box, width: 140, height: 70 });
    expect(setField(box, "width", Number.NaN, image, undefined)).toEqual(box);
  });
});
