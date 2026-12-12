import { expect, test } from "bun:test";

import { readBytes } from "./read-bytes";

test("reads the bytes of a file", async () => {
  expect(await readBytes(new Blob([new Uint8Array([1, 2, 3])]))).toEqual(new Uint8Array([1, 2, 3]));
});

test("a file the browser can no longer read gives undefined, not a throw", async () => {
  const gone = new Blob(["x"]);
  gone.arrayBuffer = () => Promise.reject(new DOMException("File moved", "NotReadableError"));
  expect(await readBytes(gone)).toBeUndefined();
});
