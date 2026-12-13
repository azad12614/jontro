import { expect, test } from "bun:test";

import { namedOutputs } from "./download";

test("namedOutputs: each output takes its name in order, and a missing one gets a number", () => {
  const first = Uint8Array.of(1);
  const second = Uint8Array.of(2);
  expect(namedOutputs([first, second], ["a.jpg"], ".jpg")).toEqual([
    { name: "a.jpg", bytes: first },
    { name: "file-2.jpg", bytes: second },
  ]);
});
