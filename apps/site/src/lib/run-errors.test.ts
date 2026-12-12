import { expect, test } from "bun:test";

import { runErrorMessage } from "./run-errors";

test("every error kind has a plain sentence, with no hyphenated internal names", () => {
  for (const kind of [
    "unknown-file-type",
    "unsupported-output-type",
    "protected-pdf",
    "needs-password",
    "wrong-password",
    "broken-pdf",
    "broken-image",
    "not-protected",
    "non-latin-text",
    "image-too-large",
    "invalid-options",
    "malformed-message",
    "unknown-tool",
    "internal",
    "worker-crashed",
    "busy",
    "cancelled",
  ] as const) {
    const message = runErrorMessage({ kind });
    expect(message).toMatch(/^[A-Z].*\.$/);
    expect(message).not.toMatch(/\b[a-z]+-[a-z]+\b/);
  }
});
