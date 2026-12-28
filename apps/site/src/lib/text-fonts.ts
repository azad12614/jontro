// Fonts for text on images (Watermark image, Add text; D-090, D-109, D-110): our own files, from our
// own origin. The page adds them for its preview and hands their bytes to the Worker for the run, as
// the engine makes no request. The weight in each file name is the cut each tool draws with.
import barlowCondensedExt from "@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-700-normal.woff2?url";
import barlowCondensed from "@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2?url";
import barlowExt from "@fontsource/barlow/files/barlow-latin-ext-600-normal.woff2?url";
import barlow from "@fontsource/barlow/files/barlow-latin-600-normal.woff2?url";
import chivoMonoExt from "@fontsource/chivo-mono/files/chivo-mono-latin-ext-600-normal.woff2?url";
import chivoMono from "@fontsource/chivo-mono/files/chivo-mono-latin-600-normal.woff2?url";
import hindBangla from "@fontsource/hind-siliguri/files/hind-siliguri-bengali-600-normal.woff2?url";
import hindExt from "@fontsource/hind-siliguri/files/hind-siliguri-latin-ext-600-normal.woff2?url";
import hind from "@fontsource/hind-siliguri/files/hind-siliguri-latin-600-normal.woff2?url";
import { firstUnwritable, fontFamilies, type TextFont } from "@jontro/engine/image/text-fonts";

/** Each family's file, by the engine's family names. */
const FILES: Readonly<Record<string, string>> = {
  "Jontro Hind Latin": hind,
  "Jontro Hind Latin Ext": hindExt,
  "Jontro Hind Bangla": hindBangla,
  "Jontro Barlow Latin": barlow,
  "Jontro Barlow Latin Ext": barlowExt,
  "Jontro Barlow Condensed Latin": barlowCondensed,
  "Jontro Barlow Condensed Latin Ext": barlowCondensedExt,
  "Jontro Chivo Mono Latin": chivoMono,
  "Jontro Chivo Mono Latin Ext": chivoMonoExt,
};

const loading = new Map<string, Promise<File>>();

/** One family: fetched and added to this page once. A failed load can be tried again. */
function loadFamily(family: string): Promise<File> {
  const known = loading.get(family);
  if (known !== undefined) return known;
  const url = FILES[family];
  const load = (async () => {
    if (url === undefined) throw new Error(`No file for ${family}`);
    const bytes = await (await fetch(url)).arrayBuffer();
    const face = new FontFace(family, bytes.slice(0), { weight: "400" });
    document.fonts.add(await face.load());
    return new File([bytes], `${family}.woff2`, { type: "font/woff2" });
  })();
  loading.set(family, load);
  load.catch(() => loading.delete(family));
  return load;
}

/**
 * Loads `font` and its fallbacks: adds them to this page and resolves their bytes as files, in the
 * engine's `fontFamilies` order, for the run. Call it before the preview draws any text (Chromium
 * keeps the fallback it found for a font string).
 */
export function loadFonts(font: TextFont): Promise<readonly File[]> {
  return Promise.all(fontFamilies(font).map(loadFamily));
}

/** The text field's error: empty, or a character our fonts cannot write (D-090). */
export function textError(text: string): string | undefined {
  const stranger = firstUnwritable(text);
  if (stranger !== undefined) {
    return `Latin and Bangla text only for now. "${stranger}" cannot be written yet.`;
  }
  return text.trim() === "" ? "Type the text." : undefined;
}
