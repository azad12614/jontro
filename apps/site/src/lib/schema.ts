/**
 * Schema.org data for a tool page (D-117): a `WebApplication` and a `BreadcrumbList` (Home, the
 * category, the tool), built from the tool registry with no hand-written text.
 */
import { CATEGORIES, categoryPath, type Tool, type ToolCategory, toolPath } from "@/lib/tools";

/** Values from the `applicationCategory` list that Google's software app docs name. */
const APPLICATION_CATEGORIES = {
  pdf: "BusinessApplication",
  image: "MultimediaApplication",
} as const satisfies Record<ToolCategory, string>;

/** The JSON-LD graph for one tool page. `site` is the site origin from `astro.config.ts`. */
export function toolSchema(tool: Tool, site: URL): object {
  const category = CATEGORIES.find(({ id }) => id === tool.category);
  if (category === undefined) throw new Error(`${tool.slug} has no category in the registry`);
  const url = (path: string): string => new URL(path, site).href;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: tool.name,
        description: tool.description,
        url: url(toolPath(tool)),
        applicationCategory: APPLICATION_CATEGORIES[tool.category],
        operatingSystem: "Any",
        browserRequirements: "Runs in the browser. Requires JavaScript.",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { name: "Home", path: "/" },
          { name: category.label, path: categoryPath(category.id) },
          { name: tool.name, path: toolPath(tool) },
        ].map(({ name, path }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          item: url(path),
        })),
      },
    ],
  };
}

/**
 * JSON for a `<script type="application/ld+json">` body. `<` is escaped so that no text can close
 * the script element early.
 */
export function jsonLd(data: object): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
