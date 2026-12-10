import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
  security: {
    csp: {
      // Without default-src, font, media, frame and manifest loads may go to any host (D-033).
      directives: ["default-src 'self'"],
    },
  },
});
