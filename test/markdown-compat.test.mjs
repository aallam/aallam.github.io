import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { rehypeBaseUrl } from "../src/lib/markdown/rehype-base-url.ts";
import { rehypeInlineCodeBreaks } from "../src/lib/markdown/rehype-inline-code-breaks.ts";
import { rehypeTableScroll } from "../src/lib/markdown/rehype-table-scroll.ts";
import { remarkDiagramIncludes } from "../src/lib/markdown/remark-diagram-includes.ts";
import { remarkKramdownListBlocks } from "../src/lib/markdown/remark-kramdown-list-blocks.ts";
import { remarkMarkdownAlerts } from "../src/lib/markdown/remark-markdown-alerts.ts";

const rootDir = process.cwd();
const diagramDir = path.join(rootDir, "src", "diagrams");

async function renderMarkdown(markdown, { remarkPlugins = [], rehypePlugins = [] } = {}) {
  const processor = unified().use(remarkParse).use(remarkGfm);

  for (const entry of remarkPlugins) {
    const [plugin, options] = Array.isArray(entry) ? entry : [entry, undefined];
    processor.use(plugin, options);
  }

  processor.use(remarkRehype, { allowDangerousHtml: true });

  for (const entry of rehypePlugins) {
    const [plugin, options] = Array.isArray(entry) ? entry : [entry, undefined];
    processor.use(plugin, options);
  }

  processor.use(rehypeStringify, { allowDangerousHtml: true });
  return String(await processor.process(markdown));
}

function stripTags(html) {
  return html.replace(/<[^>]*>/g, "");
}

test("alerts inside nested fences remain literal and valid alerts transform", async () => {
  const nestedFence = "````md\n```\n> [!NOTE]\n> example\n```\n````\n";
  const nestedOutput = await renderMarkdown(nestedFence, {
    remarkPlugins: [remarkMarkdownAlerts],
  });
  assert.doesNotMatch(nestedOutput, /markdown-alert/);
  assert.match(nestedOutput, /\[!NOTE\]/);

  const mismatchedFences = "```text\n~~~\n> [!TIP]\n> still code\n```\n";
  const mismatchedOutput = await renderMarkdown(mismatchedFences, {
    remarkPlugins: [remarkMarkdownAlerts],
  });
  assert.doesNotMatch(mismatchedOutput, /markdown-alert/);
  assert.match(mismatchedOutput, /\[!TIP\]/);

  const afterFence = "````md\n> [!NOTE]\n> inside code\n````\n\n> [!TIP]\n> real body\n";
  const afterFenceOutput = await renderMarkdown(afterFence, {
    remarkPlugins: [remarkMarkdownAlerts],
  });
  assert.match(afterFenceOutput, /\[!NOTE\]/);
  assert.match(afterFenceOutput, /markdown-alert-tip/);
  assert.match(afterFenceOutput, /octicon-light-bulb/);
  assert.match(afterFenceOutput, /real body/);
});

test("alert markup replaces the marker, keeps body lines, and uses type icons", async () => {
  const output = await renderMarkdown("> [!IMPORTANT]\n> First line\n> Second line\n", {
    remarkPlugins: [remarkMarkdownAlerts],
  });

  assert.match(output, /<blockquote class="markdown-alert markdown-alert-important">/);
  assert.match(output, /markdown-alert-title/);
  assert.match(output, /octicon-report/);
  assert.match(output, /First line/);
  assert.match(output, /Second line/);
  assert.doesNotMatch(output, /\[!IMPORTANT\]/);
  assert.match(stripTags(output), /Important\s+First line/);

  const expectedIcons = {
    NOTE: "info",
    TIP: "light-bulb",
    IMPORTANT: "report",
    WARNING: "alert",
    CAUTION: "stop",
  };

  for (const [type, icon] of Object.entries(expectedIcons)) {
    const result = await renderMarkdown(`> [!${type}]\n> Body\n`, {
      remarkPlugins: [remarkMarkdownAlerts],
    });
    const label = type.charAt(0) + type.slice(1).toLowerCase();
    assert.match(result, new RegExp(`octicon-${icon}`));
    assert.match(result, new RegExp(label));
    assert.match(result, new RegExp(`markdown-alert-${type.toLowerCase()}`));
  }
});

test("fenced code after a list item stays in the list and dedents like Kramdown", async () => {
  const markdown = [
    "* Item:",
    "```kotlin",
    "fun main() {",
    "    println(1)",
    "}",
    "```",
    "* Next",
    "",
    "```",
    "    keep indent",
    "```",
  ].join("\n");
  const output = await renderMarkdown(markdown, {
    remarkPlugins: [remarkKramdownListBlocks],
  });

  assert.equal((output.match(/<ul>/g) ?? []).length, 1);
  assert.match(
    output,
    /<li>Item:\n<pre><code class="language-kotlin">fun main\(\) \{\n  println\(1\)\n\}\n<\/code><\/pre>\n<\/li>/,
  );
  assert.match(output, /<li>Next<\/li>/);
  assert.match(output, /<pre><code> {4}keep indent\n<\/code><\/pre>/);

  const legacy = await renderMarkdown(
    "* Item:\n```bash legacy-highlight\necho hi\n```\n",
    { remarkPlugins: [remarkKramdownListBlocks] },
  );
  assert.match(legacy, /<li>Item:<\/li>\n<\/ul>\n<pre><code class="language-bash">echo hi/);
});

test("diagram markers inline SVG contents and fail clearly when missing", async () => {
  const markdown = `<figure class="text-center">
<!-- diagram:jvm-architecture -->
<figcaption>Java 8 JVM</figcaption>
</figure>
`;
  const output = await renderMarkdown(markdown, {
    remarkPlugins: [[remarkDiagramIncludes, { diagramDir }]],
  });

  assert.match(output, /<svg class="diagram diagram--jvm" viewBox="0 0 960 472"/);
  assert.match(output, /<figcaption>Java 8 JVM<\/figcaption>/);
  assert.doesNotMatch(output, /diagram:jvm-architecture/);

  await assert.rejects(
    renderMarkdown("<!-- diagram:does-not-exist -->", {
      remarkPlugins: [[remarkDiagramIncludes, { diagramDir }]],
    }),
    /does-not-exist/,
  );
});

test("inline code break opportunities preserve text and skip preformatted blocks", async () => {
  const markdown = [
    "Inline: `a.b/c::d` and `Foo::bar` and `path/to` and `plain` and `a.1` and `a._x` and `a.$x`.",
    "",
    "```",
    "a.b/c::d",
    "```",
  ].join("\n");
  const output = await renderMarkdown(markdown, {
    rehypePlugins: [rehypeInlineCodeBreaks],
  });

  assert.match(output, /a\.<wbr>b\/<wbr>c::<wbr>d/);
  assert.match(output, /Foo::<wbr>bar/);
  assert.match(output, /path\/<wbr>to/);
  assert.match(output, /a\.<wbr>_x/);
  assert.match(output, /a\.<wbr>\$x/);
  assert.match(output, /a\.1/);
  assert.doesNotMatch(stripTags(output), /<wbr>/);
  assert.equal(stripTags(output).includes("a.b/c::d"), true);

  const preMatch = output.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/);
  assert.ok(preMatch);
  assert.doesNotMatch(preMatch[1], /<wbr>/);
  assert.match(preMatch[1], /a\.b\/c::d/);
});

test("markdown tables get exactly one table-scroll wrapper", async () => {
  const markdown = "| Command | Purpose |\n| --- | --- |\n| `jps` | list |\n";
  const output = await renderMarkdown(markdown, {
    rehypePlugins: [rehypeTableScroll],
  });

  assert.equal((output.match(/class="table-scroll"/g) ?? []).length, 1);
  assert.match(output, /<div class="table-scroll"><table>/);
  assert.match(output, /<th>Command<\/th>/);
  assert.match(output, /<td><code>jps<\/code><\/td>/);
});

test("base URL rewriting prefixes only root-relative content URLs", async () => {
  const markdown = [
    "[link](/about/) ![img](/assets/x.png) [frag](#section) [external](https://example.com) [mail](mailto:test@example.com)",
    "",
    '<iframe src="/assets/frame.html" title="Frame"></iframe>',
  ].join("\n");
  const output = await renderMarkdown(markdown, {
    rehypePlugins: [[rehypeBaseUrl, { base: "/preview/" }]],
  });

  assert.match(output, /href="\/preview\/about\/"/);
  assert.match(output, /src="\/preview\/assets\/x\.png"/);
  assert.match(output, /src="\/preview\/assets\/frame\.html"/);
  assert.match(output, /href="#section"/);
  assert.match(output, /href="https:\/\/example\.com"/);
  assert.match(output, /href="mailto:test@example\.com"/);

  const rootOutput = await renderMarkdown(markdown, {
    rehypePlugins: [[rehypeBaseUrl, { base: "/" }]],
  });
  assert.match(rootOutput, /href="\/about\/"/);
  assert.match(rootOutput, /src="\/assets\/x\.png"/);
});

test("raw figures, iframes, and mermaid source keep their attributes", async () => {
  const markdown = `<figure class="text-center">
<iframe src="/assets/frame.html" loading="lazy"></iframe>
</figure>

<pre class="mermaid">
flowchart LR
    A --> B
</pre>

![Alt text](/assets/image.svg)
`;
  const output = await renderMarkdown(markdown, {
    rehypePlugins: [rehypeTableScroll, [rehypeBaseUrl, { base: "/" }]],
  });

  assert.match(output, /<figure class="text-center">/);
  assert.match(output, /<iframe src="\/assets\/frame\.html" loading="lazy"><\/iframe>/);
  assert.match(output, /<pre class="mermaid">/);
  assert.match(output, /flowchart LR/);
  assert.match(output, /<img src="\/assets\/image\.svg" alt="Alt text">/);
});

test("built posts contain no legacy Liquid or Kramdown syntax", () => {
  const postFiles = fs
    .readdirSync(path.join(rootDir, "dist"))
    .flatMap((entry) => {
      const candidate = path.join(rootDir, "dist", entry, "index.html");
      return fs.existsSync(candidate) ? [candidate] : [];
    });

  for (const file of postFiles) {
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(html, /\{%|\{\{|\{:width=/, `legacy syntax leaked in ${file}`);
  }
});

test("built posts include alert, diagram, table, and Mermaid contracts", () => {
  const jvm = fs.readFileSync(
    path.join(rootDir, "dist", "java-virtual-machine-architecture", "index.html"),
    "utf8",
  );
  assert.match(jvm, /<blockquote class="markdown-alert markdown-alert-warning">/);
  assert.match(jvm, /<div class="table-scroll"><table>/);
  assert.match(jvm, /<svg class="diagram diagram--jvm" viewBox="0 0 960 472"/);

  const mcp = fs.readFileSync(
    path.join(rootDir, "dist", "code-execution-for-mcp", "index.html"),
    "utf8",
  );
  assert.match(mcp, /<pre class="mermaid">/);
  assert.match(mcp, /flowchart LR/);
  assert.match(mcp, /<img src="\/assets\/images\/blog\/direct_vs_code_execution\.svg" alt="Direct MCP tool calling versus code execution" width="90%">/);

  const v8 = fs.readFileSync(
    path.join(rootDir, "dist", "v8-memory-and-the-node-event-loop", "index.html"),
    "utf8",
  );
  assert.match(v8, /src="\/assets\/files\/v8-memory-and-the-node-event-loop\/v8-memory\.html"/);
  assert.match(v8, /src="\/assets\/files\/v8-memory-and-the-node-event-loop\/node-concurrency\.html"/);
});
