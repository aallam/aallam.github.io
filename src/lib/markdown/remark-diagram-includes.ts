import fs from "node:fs";
import path from "node:path";

/** Options for resolving inline diagram markers. */
export interface DiagramIncludesOptions {
  /** Absolute directory containing the legacy inline SVG diagrams. */
  diagramDir: string;
}

interface TreeNode {
  type?: string;
  value?: string;
  children?: TreeNode[];
}

const MARKER_PATTERN = /<!--\s*diagram:([A-Za-z0-9_-]+)\s*-->/g;

function replaceMarkers(value: string, diagramDir: string): { value: string; replaced: boolean } {
  const replaced = MARKER_PATTERN.test(value);
  MARKER_PATTERN.lastIndex = 0;

  if (!replaced) {
    return { value, replaced: false };
  }

  const nextValue = value.replace(MARKER_PATTERN, (_, name: string) => {
    const diagramPath = path.join(diagramDir, `${name}.svg`);
    if (!fs.existsSync(diagramPath)) {
      throw new Error(
        `remarkDiagramIncludes: diagram "${name}" was not found at ${diagramPath} (marker <!-- diagram:${name} -->)`,
      );
    }
    return fs.readFileSync(diagramPath, "utf8");
  });

  return { value: nextValue, replaced: true };
}

function transformNode(node: TreeNode, diagramDir: string): void {
  if (typeof node.value === "string" && (node.type === "html" || node.type === "text")) {
    const { value, replaced } = replaceMarkers(node.value, diagramDir);
    if (replaced) {
      node.value = value;
      if (node.type === "text") {
        node.type = "html";
      }
    }
  }

  if (node.children) {
    for (const child of node.children) {
      transformNode(child, diagramDir);
    }
  }
}

/**
 * Replace `<!-- diagram:name -->` markers with the exact contents of `src/diagrams/name.svg`.
 *
 * The build fails with the missing marker name when a diagram file cannot be found.
 */
export function remarkDiagramIncludes(options: DiagramIncludesOptions) {
  const diagramDir = path.resolve(options.diagramDir);

  return (tree: TreeNode): void => {
    transformNode(tree, diagramDir);
  };
}
