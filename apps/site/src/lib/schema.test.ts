import { describe, expect, test } from "bun:test";

import { jsonLd, toolSchema } from "./schema";
import { TOOLS } from "./tools";

const SITE = new URL("https://example.com");

describe("toolSchema", () => {
  test("describes a tool as a free WebApplication with a Home, category, tool breadcrumb", () => {
    const tool = TOOLS.find(({ slug }) => slug === "compress-image");
    if (tool === undefined) throw new Error("compress-image is not in the registry");

    expect(toolSchema(tool, SITE)).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebApplication",
          name: "Compress image",
          description: tool.description,
          url: "https://example.com/images/compress-image/",
          applicationCategory: "MultimediaApplication",
          operatingSystem: "Any",
          browserRequirements: "Runs in the browser. Requires JavaScript.",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://example.com/" },
            {
              "@type": "ListItem",
              position: 2,
              name: "Image tools",
              item: "https://example.com/images/",
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Compress image",
              item: "https://example.com/images/compress-image/",
            },
          ],
        },
      ],
    });
  });

  test("builds for every tool in the registry", () => {
    for (const tool of TOOLS) {
      expect(jsonLd(toolSchema(tool, SITE))).toContain(`"url":"https://example.com/`);
    }
  });
});

describe("jsonLd", () => {
  test("escapes < so a value cannot close the script element", () => {
    expect(jsonLd({ name: "</script><b>" })).toBe('{"name":"\\u003c/script>\\u003cb>"}');
  });
});
