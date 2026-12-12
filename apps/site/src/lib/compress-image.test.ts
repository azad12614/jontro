import { describe, expect, test } from "bun:test";

import { compressNames, compressSummary, goalOption } from "./compress-image";

test("goalOption: quality, or a target in KB of 1000 bytes", () => {
  expect(goalOption("quality", "x")).toEqual({ by: "quality" });
  expect(goalOption("size", "20")).toEqual({ by: "size", bytes: 20_000 });
  expect(goalOption("size", "")).toBeUndefined();
  expect(goalOption("size", "0")).toBeUndefined();
  expect(goalOption("size", "2.5")).toBeUndefined();
});

test("compressNames: a kept image keeps its own name", () => {
  expect(
    compressNames(
      [
        { name: "a.png", size: { before: 100, after: 40 } },
        { name: "b.jpg", size: { before: 100, after: 100 } },
        { name: "a.jpg", size: { before: 100, after: 40 } },
      ],
      "webp",
    ),
  ).toEqual(["a-compressed.webp", "b.jpg", "a-compressed-2.webp"]);
});

describe("compressSummary", () => {
  test("the total cut", () => {
    expect(compressSummary([{ before: 1_300_000, after: 240_000 }])).toBe(
      "1.3 MB to 240 KB: 81% smaller.",
    );
  });

  test("images kept as they were", () => {
    expect(compressSummary([{ before: 5000, after: 5000 }])).toBe(
      "This image is already small. Compress could not make it smaller, so it is unchanged.",
    );
    expect(
      compressSummary([
        { before: 50_000, after: 10_000 },
        { before: 5000, after: 5000 },
      ]),
    ).toBe("55 KB to 15 KB: 72% smaller. 1 image is already small, so unchanged.");
  });

  test("images over the target", () => {
    expect(compressSummary([{ before: 50_000, after: 21_000 }], 20_000)).toBe(
      "50 KB to 21 KB: 58% smaller. It could not reach 20 KB.",
    );
    expect(
      compressSummary(
        [
          { before: 50_000, after: 21_000 },
          { before: 50_000, after: 19_000 },
        ],
        20_000,
      ),
    ).toBe("100 KB to 40 KB: 60% smaller. 1 image could not reach 20 KB.");
  });
});
