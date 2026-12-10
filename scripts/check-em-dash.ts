// Fails when any tracked or new (not ignored) text file contains an em dash (AGENTS.md, Code health).
const EM_DASH = String.fromCharCode(0x2014);

/** The "path:line" of every line with an em dash. Binary files (any NUL byte) are skipped. */
export function findEmDashes(path: string, bytes: Uint8Array): string[] {
  if (bytes.includes(0)) return [];
  const lines = new TextDecoder().decode(bytes).split("\n");
  return lines.flatMap((line, index) =>
    line.includes(EM_DASH) ? [`${path}:${String(index + 1)}`] : [],
  );
}

async function main(): Promise<void> {
  const listing = Bun.spawnSync([
    "git",
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
  ]);
  if (listing.exitCode !== 0) throw new Error(`git ls-files failed: ${listing.stderr.toString()}`);
  const paths = listing.stdout
    .toString()
    .split("\0")
    .filter((path) => path !== "");

  const offenders: string[] = [];
  for (const path of paths) {
    const file = Bun.file(path);
    if (!(await file.exists())) continue; // Deleted in the working tree.
    offenders.push(...findEmDashes(path, await file.bytes()));
  }

  if (offenders.length > 0) {
    console.error(
      `Em dash (U+2014) found. Use a period, comma or parentheses instead:\n${offenders.join("\n")}`,
    );
    process.exit(1);
  }
  console.log(`No em dash in ${String(paths.length)} files.`);
}

if (import.meta.main) await main();
