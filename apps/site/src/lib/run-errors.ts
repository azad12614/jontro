import type { RunError } from "@jontro/engine/worker/runner";

const RELOAD = "Reload the page and try again.";

/**
 * One plain message per typed error. The `Record` makes the build fail when the engine adds an error
 * kind without a message. "cancelled" is not an error for the user: the panel goes back to ready.
 */
const MESSAGES: Record<RunError["kind"], string> = {
  "unknown-file-type": "This tool cannot read this type of file.",
  "unsupported-output-type":
    "This browser cannot save images in this format. Choose another format.",
  "protected-pdf":
    "This PDF is protected with a password. Remove the protection first with Unlock PDF.",
  "needs-password": "Enter the password of this PDF.",
  "wrong-password": "That password does not open this PDF. Check it and try again.",
  "broken-pdf": "This PDF is damaged, so the tool cannot read it.",
  "broken-image": "This image is damaged, so the tool cannot read it.",
  "not-protected": "This PDF has no password, so there is nothing to unlock.",
  "non-latin-text": "Latin and Bangla text only for now. This text cannot be written yet.",
  "image-too-large": "That size is too big for this browser. Choose a smaller size.",
  "invalid-options": `The tool got a setting it does not know. ${RELOAD}`,
  "malformed-message": `Something went wrong inside the tool. ${RELOAD}`,
  "unknown-tool": `Something went wrong inside the tool. ${RELOAD}`,
  internal: `Something went wrong inside the tool. ${RELOAD}`,
  // Also when the Worker cannot load at all, so the message does not only blame the file.
  "worker-crashed": "The tool stopped. Reload the page. If it happens again, try a smaller file.",
  busy: "A job is already running. Wait for it to finish, or cancel it.",
  "unreadable-file":
    "The browser cannot read this file. It may have been moved or deleted. Add it again.",
  cancelled: "The job was cancelled.",
};

export function runErrorMessage(error: RunError): string {
  return MESSAGES[error.kind];
}
