import type { Root as HastRoot } from "hast";
import { withBase } from "../urls";

export type { Element, Root, RootContent } from "hast";

/** Options for base URL rewriting in rendered Markdown. */
export interface BaseUrlOptions {
  /** Deployment base path, normalized to `/` or `/<prefix>/`. */
  base: string;
}

interface RawNode {
  type?: string;
  value?: string;
  children?: RawNode[];
  properties?: Record<string, unknown>;
}

function rewriteUrl(value: string, base: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return value;
  }
  return withBase(value, base);
}

function rewriteRawHtml(value: string, base: string): string {
  return value.replace(
    /\b(href|src)=(["'])(\/[^"']*)\2/g,
    (_, attribute: string, quote: string, url: string) => {
      return `${attribute}=${quote}${rewriteUrl(url, base)}${quote}`;
    },
  );
}

function transformNode(node: RawNode, base: string): void {
  if (node.type === "raw" && typeof node.value === "string") {
    node.value = rewriteRawHtml(node.value, base);
  }

  if (node.properties) {
    for (const key of ["href", "src"]) {
      const value = node.properties[key];
      if (typeof value === "string") {
        node.properties[key] = rewriteUrl(value, base);
      }
    }
  }

  if (node.children) {
    for (const child of node.children) {
      transformNode(child, base);
    }
  }
}

/**
 * Prefix root-relative `href` and `src` URLs in rendered content with the configured base path.
 *
 * Fragments, protocol-relative URLs, absolute URLs, `mailto:`, and `data:` URLs are unchanged.
 */
export function rehypeBaseUrl(options: BaseUrlOptions) {
  return (tree: HastRoot): void => {
    transformNode(tree as unknown as RawNode, options.base);
  };
}
