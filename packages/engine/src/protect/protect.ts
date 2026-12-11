import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import type { WorkerTool } from "../worker/serve-tool";

interface Limits {
  readonly ownerPassword: string;
  readonly printing: boolean;
  readonly copying: boolean;
  readonly changing: boolean;
}

/**
 * Protect PDF (PRD tool 8, D-078). One unprotected input. Options: `{ password, limits }`, limits
 * null or `{ ownerPassword, printing, copying, changing }`. AES-256. With limits, the owner password
 * must differ from the open password, or anyone who opens the file could lift them.
 */
export const protectTool: WorkerTool = {
  name: "protect-pdf",
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    // The whole file is kept; only a digital signature breaks, as the file is rewritten.
    const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
    return { ok: true, info: { pageCount: opened.pdf.getPageCount(), losses } };
  },
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const { password, limits } = parsed;
    // pdf-lib denies any permission it is not given, so "no limits" names every one.
    const changing = limits?.changing ?? true;
    opened.pdf.encrypt({
      userPassword: password,
      ownerPassword: limits?.ownerPassword ?? password,
      algorithm: "AES-256",
      permissions: {
        printing: (limits?.printing ?? true) ? "highResolution" : false,
        copying: limits?.copying ?? true,
        // Screen readers may always read the text.
        contentAccessibility: true,
        modifying: changing,
        annotating: changing,
        fillingForms: changing,
        documentAssembly: changing,
      },
    });
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await opened.pdf.save())] };
  },
};

function parseOptions(
  options: unknown,
): { readonly password: string; readonly limits: Limits | null } | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
    return undefined;
  }
  if (!("password" in options) || !("limits" in options)) return undefined;
  const { password, limits } = options;
  if (typeof password !== "string" || password === "") return undefined;
  if (limits === null) return { password, limits: null };
  const parsed = parseLimits(limits);
  return parsed === undefined || parsed.ownerPassword === password
    ? undefined
    : { password, limits: parsed };
}

function parseLimits(limits: unknown): Limits | undefined {
  if (typeof limits !== "object" || limits === null || Object.keys(limits).length !== 4) {
    return undefined;
  }
  if (!("ownerPassword" in limits) || !("printing" in limits)) return undefined;
  if (!("copying" in limits) || !("changing" in limits)) return undefined;
  const { ownerPassword, printing, copying, changing } = limits;
  if (typeof ownerPassword !== "string" || ownerPassword === "") return undefined;
  if (typeof printing !== "boolean" || typeof copying !== "boolean") return undefined;
  if (typeof changing !== "boolean") return undefined;
  return { ownerPassword, printing, copying, changing };
}
