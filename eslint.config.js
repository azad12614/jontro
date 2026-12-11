import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "**/dist/",
    "**/.astro/",
    "**/node_modules/",
    "**/test-results/",
    "**/playwright-report/",
    "docs/mockups/",
    // Copied from pdfjs-dist before dev and build (apps/site/scripts/copy-pdfjs-assets.ts).
    "apps/site/public/pdfjs/",
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  astro.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // AGENTS.md, TypeScript rules. `as const` stays allowed.
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-ignore": true, "ts-nocheck": true, "ts-expect-error": "allow-with-description" },
      ],
    },
  },
  {
    // The engine never touches the network (AGENTS.md, Architecture). It also runs in the browser, so no Bun APIs.
    files: ["packages/engine/src/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...["fetch", "XMLHttpRequest", "WebSocket", "EventSource"].map((name) => ({
          name,
          message: "The engine never touches the network.",
        })),
        { name: "Bun", message: "Engine code runs in the browser. Use Bun only in tests." },
      ],
      "no-restricted-properties": [
        "error",
        ...[
          ["navigator", "sendBeacon"],
          ["globalThis", "fetch"],
          ["self", "fetch"],
        ].map(([object, property]) => ({
          object,
          property,
          message: "The engine never touches the network.",
        })),
      ],
    },
  },
  {
    // astro-eslint-parser does not support projectService.
    files: ["**/*.astro"],
    languageOptions: { parserOptions: { projectService: false, project: true } },
  },
  {
    files: ["**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // Service workers are plain files that the browser loads as they are (M1 step 8).
    files: ["apps/site/public/sw*.js"],
    languageOptions: {
      globals: { self: "readonly", caches: "readonly", fetch: "readonly", URL: "readonly" },
    },
  },
);
