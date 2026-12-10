import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  integrations: [react()],
  // No Markdown pages. Shiki would add inline styles that the CSP blocks, and Astro warns on every build.
  markdown: { syntaxHighlight: false },
  vite: {
    plugins: [tailwindcss()],
  },
  security: {
    csp: {
      // Without default-src, font, media, frame and manifest loads may go to any host (D-033).
      directives: ["default-src 'self'", "connect-src 'self' https://cloudflareinsights.com"],
      // Only the Cloudflare Web Analytics beacon may load from another host (D-011). Listing resources
      // replaces Astro's default sources, so 'self' is listed again.
      scriptDirective: {
        resources: ["'self'", "https://static.cloudflareinsights.com"],
      },
    },
  },
});
