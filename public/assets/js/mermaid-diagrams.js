const MERMAID_FONT_FAMILY = '"Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const DIAGRAM_THEMES = ["light", "dark"];

/**
 * Build Mermaid theme variables from CSS custom properties.
 * @param {(name: string) => string} readProperty
 * @returns {Record<string, string>}
 */
export function themeVariables(readProperty) {
  const color = (name) => readProperty(name).trim();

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
 *
 * @param {object} options
 * @param {Document} options.document
 * @param {{ initialize: (config: object) => void, render: (id: string, source: string) => Promise<{ svg: string }> }} options.mermaid
 * @param {Console} [options.logger]
 * @returns {Promise<void>}
 */
export async function initMermaidDiagrams({ document, mermaid, logger = console }) {
  const diagrams = Array.from(document.querySelectorAll("pre.mermaid"), (element) => {
    const source = element.textContent;
    const light = document.createElement("div");
    const dark = document.createElement("div");
    light.className = "mermaid-variant mermaid-variant--light";
    dark.className = "mermaid-variant mermaid-variant--dark";

    return {
      element,
      source,
      variants: { light, dark },
      rendered: new Set(),
    };
  });

  if (diagrams.length === 0) {
    return;
  }

  const tokenScope = document.createElement("div");
  tokenScope.hidden = true;
  document.body.append(tokenScope);

  const variablesByTheme = {};
  try {
    for (const theme of DIAGRAM_THEMES) {
      tokenScope.dataset.mermaidTheme = theme;
      const css = document.defaultView.getComputedStyle(tokenScope);
      variablesByTheme[theme] = themeVariables((name) => css.getPropertyValue(name));
    }
  } finally {
    tokenScope.remove();
  }

  for (const theme of DIAGRAM_THEMES) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "loose",
      theme: "base",
      themeVariables: variablesByTheme[theme],
    });

    for (const [index, diagram] of diagrams.entries()) {
      try {
        const { svg } = await mermaid.render(`mermaid-${theme}-${index}`, diagram.source);
        diagram.variants[theme].innerHTML = svg;
        diagram.rendered.add(theme);
      } catch (error) {
        logger.error(`Unable to render ${theme} Mermaid diagram`, error);
      }
    }
  }

  for (const diagram of diagrams) {
    if (DIAGRAM_THEMES.every((theme) => diagram.rendered.has(theme))) {
      diagram.element.replaceChildren(diagram.variants.light, diagram.variants.dark);
    }
  }
}
