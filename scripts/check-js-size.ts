// Fails when a page in apps/site/dist loads more than 100 KB of gzipped JS before the engine loads (D-034).
// Counts the page's module scripts, its island components and renderers, and their static imports.
// Dynamic import() is left out: that is how the engine loads.
import { Glob } from "bun";
import { dirname, join, relative } from "node:path";

const DIST = "apps/site/dist";
const LIMIT_BYTES = 100 * 1024;

const INLINE_SCRIPTS = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const SCRIPT_URLS = /<script[^>]*\ssrc="(\/[^"]+\.js)"|(?:component|renderer)-url="(\/[^"]+\.js)"/g;
const STATIC_IMPORTS = /(?:\bimport|\bexport|\bfrom)\s*["'](\.{1,2}\/[^"']+\.js)["']/g;

async function staticImportClosure(entries: string[]): Promise<Set<string>> {
  const seen = new Set<string>();
  const queue = [...entries];
  for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
    if (seen.has(path)) continue;
    seen.add(path);
    const code = await Bun.file(path).text();
    for (const match of code.matchAll(STATIC_IMPORTS)) {
      const specifier = match[1];
      if (specifier !== undefined) queue.push(join(dirname(path), specifier));
    }
  }
  return seen;
}

const pages = [...new Glob("**/*.html").scanSync(DIST)];
if (pages.length === 0) {
  console.error(`No built pages in ${DIST}. Run \`bun run build\` first.`);
  process.exit(1);
}

let failed = false;
for (const page of pages) {
  const html = await Bun.file(join(DIST, page)).text();
  const entries = [...html.matchAll(SCRIPT_URLS)].flatMap((match) => {
    const url = match[1] ?? match[2];
    return url === undefined ? [] : [join(DIST, url)];
  });
  const files = await staticImportClosure(entries);
  let gzipped = 0;
  for (const match of html.matchAll(INLINE_SCRIPTS)) gzipped += Bun.gzipSync(match[1] ?? "").length;
  for (const file of files) gzipped += Bun.gzipSync(await Bun.file(file).bytes()).length;
  const kb = (gzipped / 1024).toFixed(1);
  const over = gzipped > LIMIT_BYTES;
  if (over) failed = true;
  console.log(
    `${over ? "OVER " : "ok   "} ${kb} KB  ${page}  (${String(files.size)} files: ${[...files].map((file) => relative(DIST, file)).join(", ")})`,
  );
}

if (failed) {
  console.error(`A page is over the ${String(LIMIT_BYTES / 1024)} KB gzipped JS budget (D-034).`);
  process.exit(1);
}
