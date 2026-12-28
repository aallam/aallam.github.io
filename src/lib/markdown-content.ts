import type { Root } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";

function containsPreformattedNode(node: Root["children"][number]): boolean {
  if (node.type === "code") {
    return true;
  }

  if (node.type === "html" && /<pre\b/i.test(node.value)) {
    return true;
  }

  if ("children" in node && Array.isArray(node.children)) {
    return node.children.some((child) =>
      containsPreformattedNode(child as Root["children"][number]),
    );
  }

  return false;
}

/**
 * Return true when Markdown can produce preformatted HTML for a post.
 *
 * @param markdown Raw Markdown body.
 * @returns Whether the parsed Markdown contains a code block or raw `<pre>` HTML.
 */
export function hasPreformattedContent(markdown: string): boolean {
  const tree = unified().use(remarkParse).parse(markdown) as Root;
  return tree.children.some(containsPreformattedNode);
}
