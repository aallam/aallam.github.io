import type { Element, Root, RootContent } from "hast";

function processChildren(parent: { children: RootContent[] }): void {
  const nextChildren: RootContent[] = [];

  for (const child of parent.children) {
    if (child.type === "element" && child.tagName === "table") {
      const wrapper: Element = {
        type: "element",
        tagName: "div",
        properties: { className: ["table-scroll"] },
        children: [child],
      };
      nextChildren.push(wrapper);
      continue;
    }

    if (child.type === "element") {
      processChildren(child);
    }

    nextChildren.push(child);
  }

  parent.children = nextChildren;
}

/**
 * Wrap every Markdown table in a `<div class="table-scroll">` container.
 */
export function rehypeTableScroll() {
  return (tree: Root): void => {
    processChildren(tree);
  };
}
