import type { APIRoute } from "astro";

import { sitemapXml } from "@/lib/seo";

export const GET: APIRoute = ({ site }) => {
  if (site === undefined) throw new Error("astro.config.ts has no site: the sitemap needs it");
  return new Response(sitemapXml(site), { headers: { "Content-Type": "application/xml" } });
};
