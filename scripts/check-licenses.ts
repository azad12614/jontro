// Checks every installed package against the two SPDX allowlists (D-038).
// Shipped: what the site and engine depend on at runtime, followed through all their dependencies.
// Dev: everything else that is installed.
import { readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

export const SHIPPED_ALLOWED: ReadonlySet<string> = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Zlib",
  "0BSD",
  "OFL-1.1",
]);
export const DEV_ALLOWED: ReadonlySet<string> = new Set([
  ...SHIPPED_ALLOWED,
  "CC0-1.0",
  "CC-BY-4.0",
  "BlueOak-1.0.0",
  "Python-2.0",
  "MPL-2.0", // D-039
  "LGPL-3.0-or-later", // D-040
  "PSF-2.0", // D-127
  "FSL-1.1-Apache-2.0", // D-127, the Sentry CLI under Lighthouse
]);
// Each exception needs a line in docs/DECISIONS.md. Only libheif-js (D-023) is planned so far.
const EXCEPTIONS = new Map<string, string>();

const WORKSPACES = ["apps/site", "packages/engine"];
const STORE = "node_modules/.bun";

export interface Manifest {
  name: string;
  version: string | undefined;
  license: string | undefined;
  dependencies: string[];
}

function stringKeys(value: unknown): string[] {
  return typeof value === "object" && value !== null ? Object.keys(value) : [];
}

/** The SPDX expression a package.json declares, from "license" or the old "licenses" array. */
export function licenseFromManifest(json: object): string | undefined {
  const license: unknown = Reflect.get(json, "license");
  const legacy: unknown = Reflect.get(json, "licenses");
  let spdx: string | undefined;
  if (typeof license === "string") spdx = license;
  else if (typeof license === "object" && license !== null) {
    const type: unknown = Reflect.get(license, "type");
    if (typeof type === "string") spdx = type;
  } else if (Array.isArray(legacy)) {
    const types = legacy.map((entry: unknown): unknown =>
      typeof entry === "object" && entry !== null ? Reflect.get(entry, "type") : undefined,
    );
    if (types.every((type): type is string => typeof type === "string")) spdx = types.join(" OR ");
  }
  return spdx;
}

export async function readManifest(dir: string): Promise<Manifest> {
  const json: unknown = await Bun.file(join(dir, "package.json")).json();
  if (typeof json !== "object" || json === null) throw new Error(`Bad package.json in ${dir}`);
  const name: unknown = Reflect.get(json, "name");
  if (typeof name !== "string") throw new Error(`No name in ${dir}/package.json`);
  const version: unknown = Reflect.get(json, "version");
  return {
    name,
    version: typeof version === "string" ? version : undefined,
    license: licenseFromManifest(json),
    dependencies: [
      ...stringKeys(Reflect.get(json, "dependencies")),
      ...stringKeys(Reflect.get(json, "peerDependencies")),
      ...stringKeys(Reflect.get(json, "optionalDependencies")),
    ],
  };
}

/** True when the SPDX expression allows use under the given list. Unknown shapes are rejected. */
export function isAllowed(expression: string, allowed: ReadonlySet<string>): boolean {
  const clean = expression.replace(/[()]/g, "").trim();
  if (clean.includes(" OR ") && clean.includes(" AND ")) return false;
  if (clean.includes(" OR ")) return clean.split(" OR ").some((id) => allowed.has(id.trim()));
  if (clean.includes(" AND ")) return clean.split(" AND ").every((id) => allowed.has(id.trim()));
  return allowed.has(clean);
}

// The node_modules folder a package's own dependencies resolve from (Bun's isolated layout).
function siblingRoot(packageDir: string, name: string): string {
  return name.startsWith("@") ? dirname(dirname(packageDir)) : dirname(packageDir);
}

function resolveFrom(root: string, name: string): string | undefined {
  try {
    return realpathSync(join(root, name));
  } catch {
    return undefined; // An optional or peer dependency that is not installed.
  }
}

/**
 * The shipped closure: the folders of every package the site and engine depend on at runtime,
 * followed through all their dependencies. `root` is the repo root. The credits page reads it too.
 */
export async function shippedPackageDirs(root: string): Promise<Set<string>> {
  const shipped = new Set<string>();
  const queue: string[] = [];
  for (const workspace of WORKSPACES.map((path) => join(root, path))) {
    const manifest = await readManifest(workspace);
    for (const dep of stringKeys(
      Reflect.get(await Bun.file(join(workspace, "package.json")).json(), "dependencies"),
    )) {
      const dir = resolveFrom(join(workspace, "node_modules"), dep);
      if (dir === undefined)
        throw new Error(`${manifest.name} depends on ${dep}, but it is not installed.`);
      queue.push(dir);
    }
  }
  for (let dir = queue.pop(); dir !== undefined; dir = queue.pop()) {
    if (shipped.has(dir)) continue;
    shipped.add(dir);
    const manifest = await readManifest(dir);
    for (const dep of manifest.dependencies) {
      const depDir = resolveFrom(siblingRoot(dir, manifest.name), dep);
      if (depDir !== undefined) queue.push(depDir);
    }
  }
  return shipped;
}

async function main(): Promise<void> {
  const shipped = await shippedPackageDirs(".");

  // 2. Every installed package, from Bun's store.
  const installed: string[] = [];
  for (const entry of readdirSync(STORE, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "node_modules") continue;
    const modules = join(STORE, entry.name, "node_modules");
    for (const child of readdirSync(modules, { withFileTypes: true })) {
      if (child.isSymbolicLink()) continue; // A dependency link, not this entry's own package.
      if (child.name.startsWith(".")) continue; // .bin and other tool folders.
      const dirs = child.name.startsWith("@")
        ? readdirSync(join(modules, child.name), { withFileTypes: true })
            .filter((scoped) => !scoped.isSymbolicLink())
            .map((scoped) => join(modules, child.name, scoped.name))
        : [join(modules, child.name)];
      installed.push(...dirs.map((dir) => realpathSync(dir)));
    }
  }

  // 3. Check each package against its list.
  const failures: string[] = [];
  for (const dir of installed) {
    const { name, license } = await readManifest(dir);
    const isShipped = shipped.has(dir);
    if (EXCEPTIONS.has(name)) continue;
    if (license === undefined || !isAllowed(license, isShipped ? SHIPPED_ALLOWED : DEV_ALLOWED)) {
      failures.push(`${name} (${license ?? "no license field"}, ${isShipped ? "shipped" : "dev"})`);
    }
  }

  if (failures.length > 0) {
    console.error(
      `Licenses outside the allowlists (D-038). Each needs a decision in docs/DECISIONS.md:\n${failures.join("\n")}`,
    );
    process.exit(1);
  }
  console.log(
    `Licenses ok: ${String(installed.length)} packages, ${String(shipped.size)} shipped.`,
  );
}

if (import.meta.main) await main();
