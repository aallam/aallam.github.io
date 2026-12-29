const MERMAID_FONT_FAMILY =
  '"Source Sans 3 Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const DIAGRAM_THEMES = ["light", "dark"] as const;

export type MermaidTheme = (typeof DIAGRAM_THEMES)[number];

export interface MermaidConfig {
  startOnLoad: boolean;
  securityLevel: string;
  theme: string;
  themeVariables: Record<string, string>;
}

export interface MermaidRenderer {
  initialize: (config: MermaidConfig) => void;
  render: (id: string, source: string) => Promise<{ svg: string }>;
}

export interface MermaidDiagramOptions {
  document: Document;
  mermaid: MermaidRenderer;
  logger?: Pick<Console, "error">;
}

export interface MermaidDiagram {
  element: HTMLElement;
  source: string | null;
  variants: Record<MermaidTheme, HTMLDivElement>;
  rendered: Set<MermaidTheme>;
}

/**
 * Build Mermaid theme variables from CSS custom properties.
 */
export function themeVariables(readProperty: (name: string) => string): Record<string, string> {
  const color = (name: string) => readProperty(name).trim();

  return {
    primaryColor: color("--mermaid-primary"),
    primaryTextColor: color("--mermaid-primary-text"),
    primaryBorderColor: color("--mermaid-primary-border"),
    lineColor: color("--mermaid-primary-border"),
    secondaryColor: color("--mermaid-secondary"),
    secondaryTextColor: color("--mermaid-secondary-text"),
    secondaryBorderColor: color("--mermaid-secondary-border"),
    tertiaryColor: color("--mermaid-tertiary"),
    tertiaryTextColor: color("--mermaid-tertiary-text"),
    tertiaryBorderColor: color("--mermaid-tertiary-border"),
    background: color("--mermaid-surface"),
    mainBkg: color("--mermaid-primary"),
    secondBkg: color("--mermaid-secondary"),
    tertiaryBkg: color("--mermaid-tertiary"),
    clusterBkg: color("--mermaid-cluster-bg"),
    clusterBorder: color("--mermaid-cluster-border"),
    fontFamily: MERMAID_FONT_FAMILY,
  };
}

/**
 * Render light and dark variants for each Mermaid source block.
 *
 * A source block is replaced only when both variants render. A render failure is logged and
 * leaves the original preformatted source readable.
 */
export async function initMermaidDiagrams({
  document,
  mermaid,
  logger = console,
}: MermaidDiagramOptions): Promise<void> {
  const diagrams: MermaidDiagram[] = Array.from(
    document.querySelectorAll<HTMLElement>("pre.mermaid"),
    (element) => {
      const source = element.textContent;
      const light = document.createElement("div");
      const dark = document.createElement("div");
      light.className = "mermaid-variant mermaid-variant--light";
      dark.className = "mermaid-variant mermaid-variant--dark";

      return {
        element,
        source,
        variants: { light, dark },
        rendered: new Set<MermaidTheme>(),
      };
    },
  );

  if (diagrams.length === 0) {
    return;
  }

  const tokenScope = document.createElement("div");
  tokenScope.hidden = true;
  document.body.append(tokenScope);

  const variablesByTheme = {} as Record<MermaidTheme, Record<string, string>>;
  try {
    for (const theme of DIAGRAM_THEMES) {
      tokenScope.dataset.mermaidTheme = theme;
      const css = document.defaultView!.getComputedStyle(tokenScope);
      variablesByTheme[theme] = themeVariables((name) => css.getPropertyValue(name));
    }
  } finally {
    tokenScope.remove();
  }

  const renderTheme = async (theme: MermaidTheme): Promise<void> => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "loose",
      theme: "base",
      themeVariables: variablesByTheme[theme],
    });

    await diagrams.reduce(
      (previous, diagram, index) =>
        previous.then(async () => {
          try {
            const { svg } = await mermaid.render(`mermaid-${theme}-${index}`, diagram.source ?? "");
            diagram.variants[theme].innerHTML = svg;
            diagram.rendered.add(theme);
          } catch (error) {
            logger.error(`Unable to render ${theme} Mermaid diagram`, error);
          }
        }),
      Promise.resolve(),
    );
  };

  await DIAGRAM_THEMES.reduce(
    (previous, theme) => previous.then(() => renderTheme(theme)),
    Promise.resolve(),
  );

  for (const diagram of diagrams) {
    if (DIAGRAM_THEMES.every((theme) => diagram.rendered.has(theme))) {
      diagram.element.replaceChildren(diagram.variants.light, diagram.variants.dark);
    }
  }
}
