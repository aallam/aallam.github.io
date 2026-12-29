import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import { generatePostCards } from "./scripts/generate-post-cards.ts";
import { siteConfig } from "./src/config.ts";
import { siteMarkdownOptions } from "./src/lib/markdown/site-markdown.ts";
import { normalizeBase } from "./src/lib/urls.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const base = normalizeBase(process.env.BASE_PATH || "/");

function postTitleCards() {
  const generate = () => {
    generatePostCards({ rootDir });
  };

  return {
    name: "post-title-cards",
    hooks: {
      "astro:server:setup": generate,
      "astro:build:start": generate,
    },
  };
}

export default defineConfig({
  site: siteConfig.url,
  base,
  build: {
    inlineStylesheets: "always",
  },
  markdown: siteMarkdownOptions(base),
  integrations: [postTitleCards()],
});
