import { describe, expect, test } from "bun:test";

import { admitFiles, INPUT_LIMITS, type InputLimits, refusalMessage } from "./limits";

const LIMITS: InputLimits = { warnBytes: 5, maxBytes: 10, maxFiles: 3, maxBatchBytes: 20 };
const file = (name: string, size: number): File => new File([new Uint8Array(size)], name);
const names = (files: readonly File[]): string[] => files.map(({ name }) => name);

describe("admitFiles", () => {
  test("takes files that fit and refuses one over the size limit", () => {
    const { accepted, refused } = admitFiles([], [file("a", 10), file("b", 11)], LIMITS);
    expect(names(accepted)).toEqual(["a"]);
    expect(refused).toEqual([{ name: "b", reason: "file-too-large" }]);
  });

  test("counts the files already in the tray against the file count", () => {
    const { accepted, refused } = admitFiles(
      [file("kept", 1), file("kept2", 1)],
      [file("c", 1), file("d", 1)],
      LIMITS,
    );
    expect(names(accepted)).toEqual(["c"]);
    expect(refused).toEqual([{ name: "d", reason: "too-many-files" }]);
  });

  test("refuses a file that takes the batch past its total, but takes a smaller one after it", () => {
    const { accepted, refused } = admitFiles(
      [file("kept", 15)],
      [file("e", 10), file("f", 1)],
      LIMITS,
    );
    expect(names(accepted)).toEqual(["f"]);
    expect(refused).toEqual([{ name: "e", reason: "batch-too-large" }]);
  });
});

describe("refusalMessage", () => {
  test("names the file and the limit it broke", () => {
    expect(refusalMessage({ name: "big.pdf", reason: "file-too-large" }, INPUT_LIMITS.pdf)).toBe(
      "big.pdf was not added. It is bigger than 500.0 MB, the most this tool takes in one file.",
    );
    expect(refusalMessage({ name: "x.png", reason: "too-many-files" }, INPUT_LIMITS.image)).toBe(
      "x.png was not added. This tool takes at most 200 files at a time.",
    );
    expect(refusalMessage({ name: "y.png", reason: "batch-too-large" }, INPUT_LIMITS.image)).toBe(
      "y.png was not added. All files together may be at most 500.0 MB.",
    );
  });
});

describe("INPUT_LIMITS", () => {
  test("each kind warns before it refuses, and one file fits in a batch", () => {
    for (const limits of Object.values(INPUT_LIMITS)) {
      expect(limits.warnBytes).toBeLessThan(limits.maxBytes);
      expect(limits.maxBytes).toBeLessThanOrEqual(limits.maxBatchBytes);
    }
  });
});
