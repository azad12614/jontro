// Output file names (D-037, PRD "Common to every tool"): the original name plus a suffix, and
// unique names inside a ZIP, stored as UTF-8.

interface SplitName {
  readonly base: string;
  /** Without the dot. Empty when the name has none. */
  readonly extension: string;
}

/** A leading dot (".bashrc") is part of the base, not an extension. */
function splitName(name: string): SplitName {
  const dot = name.lastIndexOf(".");
  return dot <= 0
    ? { base: name, extension: "" }
    : { base: name.slice(0, dot), extension: name.slice(dot + 1) };
}

function joinName({ base, extension }: SplitName): string {
  return extension === "" ? base : `${base}.${extension}`;
}

/**
 * A name that is safe as a file name and as a ZIP entry: NFC Unicode (macOS hands out NFD), no
 * folder separators (a ZIP entry with "/" or "../" would write outside the target folder when
 * unpacked), no control characters, and never empty.
 */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[/\\]/g, "_")
    .replace(/\p{Cc}/gu, "")
    .trim();
  return cleaned === "" || cleaned === "." || cleaned === ".." ? "file" : cleaned;
}

/** `scan.jpg` with suffix "compressed" becomes `scan-compressed.jpg`. `extension` replaces the old one. */
export function outputName(original: string, suffix: string, extension?: string): string {
  const parts = splitName(safeFileName(original));
  return safeFileName(
    joinName({ base: `${parts.base}-${suffix}`, extension: extension ?? parts.extension }),
  );
}

/**
 * Makes every name unique, in order: the first keeps its name, later ones get "-2", "-3", and so on
 * (`scan.jpg`, `scan-2.jpg`). Names that differ only in case count as the same, because Windows
 * and macOS file systems treat them so.
 */
export function uniqueNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const safe = safeFileName(name);
    let candidate = safe;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) {
      const parts = splitName(safe);
      candidate = joinName({ base: `${parts.base}-${String(n)}`, extension: parts.extension });
    }
    taken.add(candidate.toLowerCase());
    return candidate;
  });
}
