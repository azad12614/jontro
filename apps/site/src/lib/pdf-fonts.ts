// Fonts for text on PDF stamps (Watermark PDF, Page numbers; D-152): our own TTF, from our own
// origin. The page adds it for its preview and hands its bytes to the Worker for the run, as image
// tools do (D-090), so the engine makes no request.
import hindTtf from "@jontro/engine/assets/hind-siliguri-600.ttf?url";

/** The family name given to Hind Siliguri 600 when it is added to this page. */
const HIND_PDF_FAMILY = "Jontro Hind PDF";
/** The weight of the file: Hind Siliguri SemiBold is the 600 cut. */
const HIND_PDF_WEIGHT = "600";
export const FONT_ERROR = "The fonts could not load. Reload the page and try again.";

const loading = new Map<string, Promise<File>>();

/** One fetch of the Hind TTF: added to this page once, its bytes resolved as a file. A failed load
 * can be tried again because the cached promise is removed on failure. */
function loadHind(): Promise<File> {
  const known = loading.get(HIND_PDF_FAMILY);
  if (known !== undefined) return known;
  const load = (async () => {
    const bytes = await (await fetch(hindTtf)).arrayBuffer();
    const face = new FontFace(HIND_PDF_FAMILY, bytes.slice(0), { weight: HIND_PDF_WEIGHT });
    document.fonts.add(await face.load());
    return new File([bytes], `${HIND_PDF_FAMILY}.ttf`, { type: "font/ttf" });
  })();
  loading.set(HIND_PDF_FAMILY, load);
  load.catch(() => loading.delete(HIND_PDF_FAMILY));
  return load;
}

/**
 * Loads Hind Siliguri 600 once and returns its bytes as a file for the Worker. Call before the run
 * (and before the preview draws text) so no request happens during the run (`runProof` counts 0).
 */
export async function loadStampFont(): Promise<File> {
  return loadHind();
}
