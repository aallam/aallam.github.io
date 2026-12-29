import type { Element, ElementContent, Root, RootContent } from "hast";

const BREAK_PATTERN = /(?:[./]|::)(?=[\p{L}_$])/gu;

function addBreakOpportunities(text: string): ElementContent[] {
  const parts: ElementContent[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(BREAK_PATTERN)) {
    const end = (match.index ?? 0) + match[0].length;
    parts.push(
      { type: "text", value: text.slice(lastIndex, end) },
      { type: "element", tagName: "wbr", properties: {}, children: [] },
    );
    lastIndex = end;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }

  return parts.length > 0 ? parts : [{ type: "text", value: text }];
}

function processElement(element: Element): void {
  if (element.tagName === "pre") {
    return;
  }

  if (element.tagName === "code") {
    const nextChildren: ElementContent[] = [];
    for (const child of element.children) {
      if (child.type === "text") {
        nextChildren.push(...addBreakOpportunities(child.value));
      } else {
        nextChildren.push(child);
      }
    }
    element.children = nextChildren;
    return;
  }

  for (const child of element.children) {
    if (child.type === "element") {
      processElement(child);
    }
  }
}

/**
 * Insert `<wbr>` break opportunities after `.`, `/`, and `::` inside inline code only.
 *
 * Fenced code blocks (`<pre>`) are left untouched.
 */
export function rehypeInlineCodeBreaks() {
  const walk = (children: RootContent[]): void => {
    for (const child of children) {
      if (child.type === "element") {
        processElement(child);
      }
    }
  };

  return (tree: Root): void => {
    walk(tree.children);
  };
}
