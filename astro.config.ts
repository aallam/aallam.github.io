import { defineConfig } from "astro/config";
import { siteConfig } from "./src/config.ts";
import { postTitleCards } from "./src/integrations/post-title-cards.ts";
import { siteMarkdownOptions } from "./src/lib/markdown/site-markdown.ts";
import { normalizeBase } from "./src/lib/urls.ts";

const base = normalizeBase(process.env.BASE_PATH || "/");

export default defineConfig({
  site: siteConfig.url,
  base,
  build: {
    inlineStylesheets: "always",
  },
  markdown: siteMarkdownOptions(base),
  integrations: [postTitleCards()],
});
