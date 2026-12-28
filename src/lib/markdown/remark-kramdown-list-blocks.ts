import type { Code, List, ListItem, Root, RootContent } from "mdast";

function itemIndent(item: ListItem): number {
  const paragraph = item.children.find((child) => child.type === "paragraph");
  const paragraphColumn = paragraph?.position?.start.column;
  if (paragraphColumn && paragraphColumn > 1) {
    return paragraphColumn - 1;
  }
  return 2;
}

function isLegacyHighlightCode(code: Code): boolean {
  return (code.meta ?? "").split(/\s+/).includes("legacy-highlight");
}

function dedentCode(code: Code, indent: number): void {
  const prefix = " ".repeat(indent);
  code.value = code.value
    .split("\n")
    .map((line) => (line.startsWith(prefix) ? line.slice(indent) : line))
    .join("\n");
}

/**
 * Reproduce Kramdown's list behavior for fenced code blocks that follow list items.
 *
 * In the legacy site, a fenced code block immediately after a list item (with no blank line), and
 * any following list items, stay inside the same list. Kramdown also removes the list content
 * indentation from attached code lines. Astro's CommonMark parser instead closes the list before
 * the fence, so this plugin restores the legacy rendered structure and code indentation.
 */
export function remarkKramdownListBlocks() {
  return (tree: Root): void => {
    const result: RootContent[] = [];
    let index = 0;

    while (index < tree.children.length) {
      const node = tree.children[index];

      if (node.type !== "list") {
        result.push(node);
        index += 1;
        continue;
      }

      const list = node as List;
      let lastItem = list.children[list.children.length - 1];
      let indent = itemIndent(lastItem);
      let lastEndLine = list.position?.end.line ?? 0;
      let attachedCode = false;
      let nextIndex = index + 1;

      while (nextIndex < tree.children.length) {
        const next = tree.children[nextIndex];

        if (
          next.type === "code" &&
          !isLegacyHighlightCode(next as Code) &&
          next.position?.start.line === lastEndLine + 1
        ) {
          dedentCode(next as Code, indent);
          lastItem.children.push(next);
          lastEndLine = next.position?.end.line ?? lastEndLine;
          attachedCode = true;
          nextIndex += 1;
          continue;
        }

        if (next.type === "list" && attachedCode) {
          const nextList = next as List;
          list.children.push(...nextList.children);
          lastItem = list.children[list.children.length - 1];
          indent = itemIndent(lastItem);
          lastEndLine = next.position?.end.line ?? lastEndLine;
          nextIndex += 1;
          continue;
        }

        break;
      }

      result.push(list);
      index = nextIndex;
    }

    tree.children = result;
  };
}
