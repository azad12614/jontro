// The credits page data, read at build time (D-119). The package list is the license check's own
// shipped closure, so the page and the check cannot disagree. Code that ships inside a package
// under its own license is not in npm data, so it is listed here by hand (TECH.md, Licenses).
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readManifest, shippedPackageDirs } from "../../../../scripts/check-licenses";

export interface Credit {
  name: string;
  version: string;
  license: string;
  /** The package's own license files, joined. */
  text: string;
}

interface BundledCode {
  name: string;
  /** The npm package that carries it. */
  inside: string;
  license: string;
  /** License files, relative to the package folder. */
  files: readonly string[];
}

const BUNDLED: readonly BundledCode[] = [
  {
    name: "libwebp",
    inside: "@jsquash/webp",
    license: "BSD-3-Clause",
    files: ["codec/LICENSE.codec.md"],
  },
  {
    name: "Foxit fonts (PDFium)",
    inside: "pdfjs-dist",
    license: "BSD-3-Clause",
    files: ["standard_fonts/LICENSE_FOXIT"],
  },
  { name: "Adobe CMaps", inside: "pdfjs-dist", license: "BSD-3-Clause", files: ["cmaps/LICENSE"] },
  {
    name: "JBIG2 decoder (PDFium)",
    inside: "pdfjs-dist",
    license: "BSD-3-Clause AND Apache-2.0",
    files: ["wasm/LICENSE_JBIG2", "wasm/LICENSE_PDFJS_JBIG2"],
  },
  {
    name: "OpenJPEG",
    inside: "pdfjs-dist",
    license: "BSD-2-Clause",
    files: ["wasm/LICENSE_OPENJPEG", "wasm/LICENSE_PDFJS_OPENJPEG"],
  },
  {
    name: "qcms",
    inside: "pdfjs-dist",
    license: "MIT",
    files: ["wasm/LICENSE_QCMS", "wasm/LICENSE_PDFJS_QCMS"],
  },
];

const LICENSE_FILE = /^(licen[cs]e|copying|notice)/i;

// The build runs in apps/site (bun run --filter), so the repo root is two folders up.
function repoRoot(): string {
  const root = join(process.cwd(), "../..");
  if (!existsSync(join(root, "scripts/check-licenses.ts"))) {
    throw new Error(`Credits: no repo root at ${root}. Build from apps/site.`);
  }
  return root;
}

async function readTexts(dir: string, files: readonly string[]): Promise<string> {
  const texts = await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()));
  return texts.map((text) => text.trim()).join("\n\n");
}

export interface Credits {
  packages: Credit[];
  bundled: Credit[];
}

export async function loadCredits(): Promise<Credits> {
  const dirs = await shippedPackageDirs(repoRoot());
  const byName = new Map<string, { dir: string; version: string }>();
  const packages: Credit[] = [];
  for (const dir of dirs) {
    const { name, version, license } = await readManifest(dir);
    if (name.startsWith("@jontro/")) continue; // Our own code.
    if (version === undefined || license === undefined) {
      throw new Error(`Credits: ${name} has no version or license field.`);
    }
    byName.set(name, { dir, version });
    const files = readdirSync(dir).filter((file) => LICENSE_FILE.test(file));
    // Native platform builds (an optional dependency used only outside browsers) ship no license
    // file of their own. Their parent package carries it.
    const text = files.length > 0 ? await readTexts(dir, files) : "";
    packages.push({ name, version, license, text });
  }
  packages.sort((a, b) => a.name.localeCompare(b.name));

  const bundled: Credit[] = [];
  for (const code of BUNDLED) {
    const parent = byName.get(code.inside);
    if (parent === undefined) throw new Error(`Credits: ${code.inside} is no longer shipped.`);
    bundled.push({
      name: code.name,
      version: `in ${code.inside} ${parent.version}`,
      license: code.license,
      text: await readTexts(parent.dir, code.files),
    });
  }
  return { packages, bundled };
}
