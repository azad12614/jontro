// Fails when a page in apps/site/dist loads more than 100 KB of gzipped JS before the engine loads (D-034).
// Counts the page's inline scripts, module scripts, island components and renderers, and their static imports.
// Dynamic import() is left out: that is how the engine loads.
import { Glob } from "bun";
import { dirname, join, relative } from "node:path";

const DIST = "apps/site/dist";
export const LIMIT_BYTES = 100 * 1024;

const INLINE_SCRIPTS = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const SCRIPT_URLS = /<script[^>]*\ssrc="(\/[^"]+\.js)"|(?:component|renderer)-url="(\/[^"]+\.js)"/g;
const STATIC_IMPORTS = /(?:\bimport|\bexport|\bfrom)\s*["'](\.{1,2}\/[^"']+\.js)["']/g;

/** The site-absolute JS URLs a page loads: module scripts, island components and renderers. */
export function pageScriptUrls(html: string): string[] {
  return [...html.matchAll(SCRIPT_URLS)].flatMap((match) => {
    const url = match[1] ?? match[2];
    return url === undefined ? [] : [url];
  });
}

/** The code of every inline script on a page. */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(INLINE_SCRIPTS)].map((match) => match[1] ?? "");
}

/** Relative specifiers a module loads statically. Dynamic import() does not count. */
export function staticImports(code: string): string[] {
  return [...code.matchAll(STATIC_IMPORTS)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

async function staticImportClosure(entries: string[]): Promise<Set<string>> {
  const seen = new Set<string>();
  const queue = [...entries];
  for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
    if (seen.has(path)) continue;
    seen.add(path);
    const code = await Bun.file(path).text();
    for (const specifier of staticImports(code)) queue.push(join(dirname(path), specifier));
  }
  return seen;
}

/** Gzipped bytes of all JS a page loads before the engine, and the files counted. */
export async function measurePage(
  dist: string,
  page: string,
): Promise<{ gzipped: number; files: string[] }> {
  const html = await Bun.file(join(dist, page)).text();
  const files = await staticImportClosure(pageScriptUrls(html).map((url) => join(dist, url)));
  let gzipped = 0;
  for (const code of inlineScripts(html)) gzipped += Bun.gzipSync(code).length;
  for (const file of files) gzipped += Bun.gzipSync(await Bun.file(file).bytes()).length;
  return { gzipped, files: [...files].map((file) => relative(dist, file)) };
}

async function main(): Promise<void> {
  const pages = [...new Glob("**/*.html").scanSync(DIST)];
  if (pages.length === 0) {
    console.error(`No built pages in ${DIST}. Run \`bun run build\` first.`);
    process.exit(1);
  }

  let failed = false;
  for (const page of pages) {
    const { gzipped, files } = await measurePage(DIST, page);
    const over = gzipped > LIMIT_BYTES;
    if (over) failed = true;
    const kb = (gzipped / 1024).toFixed(1);
    console.log(
      `${over ? "OVER " : "ok   "} ${kb} KB  ${page}  (${String(files.length)} files: ${files.join(", ")})`,
    );
  }

  if (failed) {
    console.error(`A page is over the ${String(LIMIT_BYTES / 1024)} KB gzipped JS budget (D-034).`);
    process.exit(1);
  }
}

if (import.meta.main) await main();
