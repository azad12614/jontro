import { expect, test } from "bun:test";

import { formatFileSize } from "./file-size";

test("formats sizes in decimal units", () => {
  expect(formatFileSize(0)).toBe("0 B");
  expect(formatFileSize(999)).toBe("999 B");
  expect(formatFileSize(1000)).toBe("1 KB");
  expect(formatFileSize(612_400)).toBe("612 KB");
  expect(formatFileSize(1_400_000)).toBe("1.4 MB");
  expect(formatFileSize(2_500_000_000)).toBe("2.5 GB");
});
