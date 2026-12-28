import { defineConfig } from "astro/config";
import { siteConfig } from "./src/config.ts";
import { siteMarkdownOptions } from "./src/lib/markdown/site-markdown.ts";
import { normalizeBase } from "./src/lib/urls.ts";

const base = normalizeBase(process.env.BASE_PATH || "/");

export default defineConfig({
  output: "static",
  site: siteConfig.url,
  base,
  build: {
    format: "directory",
    inlineStylesheets: "always",
  },
  markdown: siteMarkdownOptions(base),
  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          loadPaths: ["src/styles"],
        },
      },
    },
  },
});
