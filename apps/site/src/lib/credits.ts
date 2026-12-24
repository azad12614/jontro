// The credits page data, read at build time (D-119). The package list is the license check's own
// shipped closure, so the page and the check cannot disagree. Code that ships inside a package
// under its own license is not in npm data, so it is listed here by hand (TECH.md, Licenses).
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readManifest, shippedPackageDirs } from "../../../../scripts/check-licenses";

interface Credit {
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

/** Code files that are not inside any shipped npm package, listed by hand so their licenses appear
 * in /licenses.txt (D-145). Paths are relative to the repo root. */
const STANDALONE: readonly {
  readonly name: string;
  readonly license: string;
  readonly files: readonly string[];
}[] = [
  {
    name: "Hind Siliguri 600 font",
    license: "OFL-1.1",
    files: ["packages/engine/assets/hind-siliguri-OFL.txt"],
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

interface Credits {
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
  for (const code of STANDALONE) {
    bundled.push({
      name: code.name,
      version: "bundled file",
      license: code.license,
      text: await readTexts(repoRoot(), code.files),
    });
  }
  return { packages, bundled };
}

/** One row of the credits page: a part of the site in plain words, and the code it is made of. */
interface Part {
  name: string;
  does: string;
  licenses: string[];
}

const PARTS: readonly { name: string; does: string; code: readonly string[] }[] = [
  {
    name: "PDF.js",
    does: "Reads and draws PDF pages.",
    code: [
      "pdfjs-dist",
      "@napi-rs/canvas",
      "Foxit fonts (PDFium)",
      "Adobe CMaps",
      "JBIG2 decoder (PDFium)",
      "OpenJPEG",
      "qcms",
    ],
  },
  {
    name: "pdf-lib",
    does: "Writes and edits PDF files.",
    code: [
      "@cantoo/pdf-lib",
      "@cantoo/fontkit",
      "restructure",
      "dfa",
      "brotli",
      "base64-js",
      "node-html-better-parser",
      "html-entities",
      "culori",
      "tslib",
      "Hind Siliguri 600 font",
    ],
  },
  { name: "fflate", does: "Makes ZIP files.", code: ["fflate"] },
  {
    name: "jSquash and libwebp",
    does: "Saves WebP images in browsers that cannot.",
    code: ["@jsquash/webp", "wasm-feature-detect", "libwebp"],
  },
  { name: "React", does: "Draws the tool pages.", code: ["react", "react-dom", "scheduler"] },
  {
    name: "Barlow, Barlow Condensed, Chivo Mono and Hind Siliguri",
    does: "The fonts.",
    code: [
      "@fontsource/barlow",
      "@fontsource/barlow-condensed",
      "@fontsource/chivo-mono",
      "@fontsource/hind-siliguri",
    ],
  },
];

/** A native build of a package, for one system, is credited with its package. */
const NATIVE_BUILD = /-(linux|darwin|win32|android|freebsd)-.*$/;

/** Every shipped piece of code must be in one part, or the build fails: nothing goes uncredited. */
export function creditParts(credits: readonly { name: string; license: string }[]): Part[] {
  const licenses = new Map<string, Set<string>>();
  for (const { name, license } of credits) {
    const base = name.replace(NATIVE_BUILD, "");
    const part = PARTS.find((known) => known.code.includes(base));
    if (part === undefined) throw new Error(`Credits: ${name} is in no part of the credits page.`);
    const set = licenses.get(part.name) ?? new Set<string>();
    licenses.set(part.name, set.add(license));
  }
  return PARTS.flatMap(({ name, does }) => {
    const found = licenses.get(name);
    return found === undefined ? [] : [{ name, does, licenses: [...found].sort() }];
  });
}
