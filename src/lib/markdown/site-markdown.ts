import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createMarkdownProcessor,
  unified,
  type UnifiedProcessorOptions,
} from "@astrojs/markdown-remark";
import { rehypeBaseUrl } from "./rehype-base-url";
import { rehypeInlineCodeBreaks } from "./rehype-inline-code-breaks";
import { rehypeTableScroll } from "./rehype-table-scroll";
import { remarkDiagramIncludes } from "./remark-diagram-includes";
import { remarkKramdownListBlocks } from "./remark-kramdown-list-blocks";
import { remarkMarkdownAlerts } from "./remark-markdown-alerts";
import { aallamShikiTheme } from "../shiki/theme";
import { kramdownCompatibilityTransformer } from "../shiki/transformers";
import { normalizeBase } from "../urls";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const diagramDir = path.join(rootDir, "src", "diagrams");
const tlaGrammar = JSON.parse(
  fs.readFileSync(path.join(rootDir, "src", "lib", "shiki", "tla.tmLanguage.json"), "utf8"),
);

function markdownProcessorConfig(
  base: string,
): Pick<UnifiedProcessorOptions, "remarkPlugins" | "rehypePlugins" | "gfm" | "smartypants"> {
  return {
    remarkPlugins: [
      remarkKramdownListBlocks,
      [remarkDiagramIncludes, { diagramDir }],
      remarkMarkdownAlerts,
    ],
    rehypePlugins: [
      rehypeInlineCodeBreaks,
      rehypeTableScroll,
      [rehypeBaseUrl, { base }],
    ],
    gfm: true,
    smartypants: { backticks: false },
  };
}

function shikiConfig() {
  return {
    theme: aallamShikiTheme,
    langs: [tlaGrammar],
    langAlias: {
      sh: "bash",
      text: "plaintext",
      debcontrol: "plaintext",
      control: "plaintext",
    },
    wrap: null,
    defaultColor: false as const,
    transformers: [kramdownCompatibilityTransformer],
  };
}

/**
 * Build the shared Markdown processor configuration used by Astro pages and XML endpoints.
 *
 * @param base Deployment base path for content URL rewriting.
 * @returns Astro `markdown` configuration object.
 */
export function siteMarkdownOptions(base = normalizeBase(process.env.BASE_PATH || "/")) {
  return {
    syntaxHighlight: "shiki" as const,
    processor: unified(markdownProcessorConfig(base)),
    shikiConfig: shikiConfig(),
  };
}

/**
 * Render post Markdown to HTML using the same pipeline as content pages.
 *
 * @param markdown Raw post Markdown body.
 * @param base Deployment base path for content URL rewriting.
 * @returns Rendered HTML content for feed/CDATA output.
 */
export async function renderMarkdownHtml(
  markdown: string,
  base = normalizeBase(process.env.BASE_PATH || "/"),
): Promise<string> {
  const processor = await createMarkdownProcessor({
    syntaxHighlight: "shiki" as const,
    shikiConfig: shikiConfig(),
    ...markdownProcessorConfig(base),
  });
  const result = await processor.render(markdown);
  return result.code;
}
