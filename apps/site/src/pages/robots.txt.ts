import type { APIRoute } from "astro";

import { robotsTxt } from "@/lib/seo";

export const GET: APIRoute = ({ site }) => {
  if (site === undefined) throw new Error("astro.config.ts has no site: robots.txt needs it");
  return new Response(robotsTxt(site), { headers: { "Content-Type": "text/plain" } });
};
