import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

async function loadMermaidModule() {
  return import(pathToFileURL(path.join(rootDir, "src", "scripts", "mermaid-diagrams.ts")).href);
}

class FakeElement {
  tagName: string;
  className: string;
  dataset: { mermaidTheme?: string };
  hidden: boolean;
  textContent: string;
  innerHTML: string;
  children: FakeElement[];
  parent: FakeElement | null;
  removed: boolean;
  replacedChildren: FakeElement[] | null;

  constructor(tagName: string) {
    this.tagName = tagName;
    this.className = "";
    this.dataset = {};
    this.hidden = false;
    this.textContent = "";
    this.innerHTML = "";
    this.children = [];
    this.parent = null;
    this.removed = false;
    this.replacedChildren = null;
  }

  append(...nodes: FakeElement[]): void {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }

  remove(): void {
    this.removed = true;
    if (this.parent) {
      this.parent.children = this.parent.children.filter((child) => child !== this);
    }
  }

  replaceChildren(...nodes: FakeElement[]): void {
    this.replacedChildren = nodes;
    this.children = nodes;
  }
}

type ThemeTokens = Record<string, string>;

function createDocument(sources: string[], tokensByTheme: Record<string, ThemeTokens>) {
  const diagrams = sources.map((source) => {
    const element = new FakeElement("pre");
    element.textContent = source;
    return element;
  });
  const body = new FakeElement("body");
  const created: FakeElement[] = [];

  const document = {
    body,
    querySelectorAll(selector: string): FakeElement[] {
      assert.equal(selector, "pre.mermaid");
      return diagrams;
    },
    createElement(tagName: string): FakeElement {
      const element = new FakeElement(tagName);
      created.push(element);
      return element;
    },
    defaultView: {
      getComputedStyle(element: FakeElement) {
        return {
          getPropertyValue(name: string): string {
            return tokensByTheme[element.dataset.mermaidTheme ?? ""]?.[name] ?? "";
          },
        };
      },
    },
  };

  return { document, diagrams, body, created };
}

function createTokens(): Record<string, ThemeTokens> {
  return {
    light: {
      "--mermaid-primary": "#efe7ff",
      "--mermaid-primary-text": "#20113a",
      "--mermaid-primary-border": "#6a3fd4",
      "--mermaid-secondary": "#d8f3ef",
      "--mermaid-secondary-text": "#0f3c36",
      "--mermaid-secondary-border": "#1b8c7a",
      "--mermaid-tertiary": "#fff3d6",
      "--mermaid-tertiary-text": "#4f3200",
      "--mermaid-tertiary-border": "#d1a11f",
      "--mermaid-surface": "#fafafd",
      "--mermaid-cluster-bg": "#f7f7fb",
      "--mermaid-cluster-border": "#d3d5df",
    },
    dark: {
      "--mermaid-primary": "#332650",
    },
  };
}

interface MermaidConfig {
  startOnLoad: boolean;
  securityLevel: string;
  theme: string;
  themeVariables: Record<string, string>;
}

interface MermaidRenderCall {
  id: string;
  source: string;
}

function createMermaid({ failIds = new Set<string>() }: { failIds?: Set<string> } = {}) {
  const calls: { initialize: MermaidConfig[]; render: MermaidRenderCall[] } = {
    initialize: [],
    render: [],
  };

  return {
    calls,
    initialize(config: MermaidConfig): void {
      calls.initialize.push(config);
    },
    async render(id: string, source: string): Promise<{ svg: string }> {
      calls.render.push({ id, source });
      if (failIds.has(id)) {
        throw new Error("render failed");
      }
      return { svg: `<svg data-id="${id}">${source}</svg>` };
    },
  };
}

test("theme variables map diagram tokens and keep the font stack", async () => {
  const { themeVariables } = await loadMermaidModule();
  const variables = themeVariables((name: string) => ` ${name} `);

  assert.equal(variables.primaryColor, "--mermaid-primary");
  assert.equal(variables.clusterBorder, "--mermaid-cluster-border");
  assert.equal(
    variables.fontFamily,
    '"Source Sans 3 Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  );
});

test("diagrams render light and dark variants and remove the token scope", async () => {
  const { initMermaidDiagrams } = await loadMermaidModule();
  const { document, diagrams, body } = createDocument(
    ["graph TD; A-->B;", "sequenceDiagram; C->>D;"],
    createTokens(),
  );
  const mermaid = createMermaid();

  await initMermaidDiagrams({ document, mermaid });

  assert.equal(mermaid.calls.initialize.length, 2);
  assert.equal(mermaid.calls.initialize[0].themeVariables.primaryColor, "#efe7ff");
  assert.equal(mermaid.calls.initialize[1].themeVariables.primaryColor, "#332650");
  assert.deepEqual(
    mermaid.calls.render.map(({ id, source }) => [id, source]),
    [
      ["mermaid-light-0", "graph TD; A-->B;"],
      ["mermaid-light-1", "sequenceDiagram; C->>D;"],
      ["mermaid-dark-0", "graph TD; A-->B;"],
      ["mermaid-dark-1", "sequenceDiagram; C->>D;"],
    ],
  );

  assert.equal(body.children.length, 0);
  for (const [index, diagram] of diagrams.entries()) {
    assert.ok(diagram.replacedChildren);
    assert.equal(diagram.replacedChildren.length, 2);
    assert.equal(diagram.replacedChildren[0].className, "mermaid-variant mermaid-variant--light");
    assert.equal(diagram.replacedChildren[1].className, "mermaid-variant mermaid-variant--dark");
    assert.match(
      diagram.replacedChildren[0].innerHTML,
      new RegExp(`data-id="mermaid-light-${index}"`),
    );
    assert.match(
      diagram.replacedChildren[1].innerHTML,
      new RegExp(`data-id="mermaid-dark-${index}"`),
    );
  }
});

test("render failure keeps the source and logs the error", async () => {
  const { initMermaidDiagrams } = await loadMermaidModule();
  const { document, diagrams, body, created } = createDocument(["first", "second"], createTokens());
  const mermaid = createMermaid({ failIds: new Set(["mermaid-dark-1"]) });
  const errors: Array<[string, ...unknown[]]> = [];
  const logger = {
    error(...args: [string, ...unknown[]]): void {
      errors.push(args);
    },
  };

  await initMermaidDiagrams({ document, mermaid, logger });

  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /dark Mermaid diagram/);
  assert.notEqual(diagrams[0].replacedChildren, null);
  assert.equal(diagrams[1].replacedChildren, null);
  assert.equal(diagrams[1].textContent, "second");
  const tokenScope = created.find((element) => element.hidden);
  assert.ok(tokenScope);
  assert.equal(tokenScope.removed, true);
  assert.equal(body.children.includes(tokenScope), false);
});
