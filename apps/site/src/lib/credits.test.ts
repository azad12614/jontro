import { expect, test } from "bun:test";

import { creditParts } from "./credits";

test("creditParts: code is grouped in plain parts, and unknown code fails", () => {
  expect(
    creditParts([
      { name: "react", license: "MIT" },
      { name: "scheduler", license: "MIT" },
      { name: "@napi-rs/canvas-linux-x64-gnu", license: "MIT" },
      { name: "pdfjs-dist", license: "Apache-2.0" },
    ]).map(({ name, licenses }) => [name, licenses]),
  ).toEqual([
    ["PDF.js", ["Apache-2.0", "MIT"]],
    ["React", ["MIT"]],
  ]);
  expect(() => creditParts([{ name: "left-pad", license: "MIT" }])).toThrow("left-pad");
});
