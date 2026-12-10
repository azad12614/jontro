// Fails when any tracked or new (not ignored) text file contains an em dash (AGENTS.md, Code health).
const EM_DASH = String.fromCharCode(0x2014);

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
  const bytes = await file.bytes();
  if (bytes.includes(0)) continue; // Binary file.
  const lines = new TextDecoder().decode(bytes).split("\n");
  lines.forEach((line, index) => {
    if (line.includes(EM_DASH)) offenders.push(`${path}:${String(index + 1)}`);
  });
}

if (offenders.length > 0) {
  console.error(
    `Em dash (U+2014) found. Use a period, comma or parentheses instead:\n${offenders.join("\n")}`,
  );
  process.exit(1);
}
console.log(`No em dash in ${String(paths.length)} files.`);
