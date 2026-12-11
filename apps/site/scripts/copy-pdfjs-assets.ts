// Copies the PDF.js files that PDF.js fetches on demand into public/pdfjs/, served from our own
// domain (CSP 'self'). Runs before dev and build. Left out on purpose:
// - the Liberation Sans fonts: GPLv2 with a font exception, banned by D-008 (D-068);
// - quickjs-eval: it runs JavaScript inside PDFs, which no tool needs.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const engineDir = join(import.meta.dir, "../../../packages/engine");
const pdfjs = dirname(Bun.resolveSync("pdfjs-dist/package.json", engineDir));
const target = join(import.meta.dir, "../public/pdfjs");

const skip = (name: string): boolean => /liberation|quickjs/i.test(name);

rmSync(target, { recursive: true, force: true });
for (const folder of ["standard_fonts", "cmaps", "wasm"]) {
  mkdirSync(join(target, folder), { recursive: true });
  for (const name of readdirSync(join(pdfjs, folder)).filter((file) => !skip(file))) {
    cpSync(join(pdfjs, folder, name), join(target, folder, name));
  }
}
