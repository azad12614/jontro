import type { RunError } from "@jontro/engine";

const RELOAD = "Reload the page and try again.";

/**
 * One plain message per typed error. The `Record` makes the build fail when the engine adds an error
 * kind without a message. "cancelled" is not an error for the user: the panel goes back to ready.
 */
const MESSAGES: Record<RunError["kind"], string> = {
  "unknown-file-type": "This tool cannot read this type of file.",
  "unsupported-output-type":
    "This browser cannot save images in this format. Choose another format.",
  "invalid-options": `The tool got a setting it does not know. ${RELOAD}`,
  "malformed-message": `Something went wrong inside the tool. ${RELOAD}`,
  "unknown-tool": `Something went wrong inside the tool. ${RELOAD}`,
  internal: `Something went wrong inside the tool. ${RELOAD}`,
  // Also when the Worker cannot load at all, so the message does not only blame the file.
  "worker-crashed": "The tool stopped. Reload the page. If it happens again, try a smaller file.",
  busy: "A job is already running. Wait for it to finish, or cancel it.",
  cancelled: "The job was cancelled.",
};

export function runErrorMessage(error: RunError): string {
  return MESSAGES[error.kind];
}
