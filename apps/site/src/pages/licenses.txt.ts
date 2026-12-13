import type { APIRoute } from "astro";

import { loadCredits } from "@/lib/credits";

// Every license text in one file (D-145): the notices travel with the code we ship.
export const GET: APIRoute = async () => {
  const { packages, bundled } = await loadCredits();
  const entries = [...packages, ...bundled].map(
    ({ name, version, license, text }) =>
      `${name} ${version}\n${license}\n\n${text === "" ? "No license file of its own." : text}`,
  );
  return new Response(entries.join(`\n\n${"=".repeat(72)}\n\n`) + "\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
