import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const sassRoot = path.join(rootDir, "src", "styles");

function walkFiles(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  return entries.flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      return walkFiles(fullPath);
    }

    return [fullPath];
  });
}

function sassFiles() {
  return walkFiles(sassRoot).filter((filePath) => /\.(sass|scss)$/.test(filePath));
}

test("theme colors are defined only in the theme token source", () => {
  const allowedLiteralFiles = new Set([
    path.join(sassRoot, "base", "theme.sass"),
    path.join(sassRoot, "base", "normalize.scss"),
  ]);
  const colorLiteralPattern = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
  const offenders = sassFiles()
    .filter((filePath) => !allowedLiteralFiles.has(filePath))
    .filter((filePath) => colorLiteralPattern.test(fs.readFileSync(filePath, "utf8")))
    .map((filePath) => path.relative(rootDir, filePath));

  assert.deepEqual(
    offenders,
    [],
    `expected color literals only in theme.sass or normalize.scss, found: ${offenders.join(", ")}`,
  );
});

test("inline SVG diagrams consume runtime diagram tokens", () => {
  const diagramFiles = fs
    .readdirSync(path.join(rootDir, "src", "diagrams"))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => path.join(rootDir, "src", "diagrams", name));

  assert.ok(diagramFiles.length > 0, "expected inline diagram includes");

  for (const filePath of diagramFiles) {
    const svg = fs.readFileSync(filePath, "utf8");

    assert.doesNotMatch(
      svg,
      /#[0-9a-fA-F]{3,8}\b/,
      `expected ${path.relative(rootDir, filePath)} to use diagram custom properties`,
    );
    assert.match(svg, /var\(--diagram-/, "expected diagram tokens in inline SVG");
  }
});

test("static article diagrams are inline SVG includes", () => {
  const postFiles = walkFiles(path.join(rootDir, "_posts")).filter((filePath) => filePath.endsWith(".md"));

  for (const filePath of postFiles) {
    const post = fs.readFileSync(filePath, "utf8");
    assert.doesNotMatch(
      post,
      /assets\/diagrams\//,
      `${path.relative(rootDir, filePath)} should include inline diagram SVG`,
    );
  }

  const html = fs.readFileSync(path.join(rootDir, "dist", "java-virtual-machine-architecture", "index.html"), "utf8");

  assert.match(html, /<svg class="diagram diagram--jvm" viewBox="0 0 960 472"/);
  assert.doesNotMatch(html, /assets\/diagrams\//);
});

test("Mermaid post classes are styled by runtime Mermaid tokens", () => {
  const postFiles = [
    path.join(rootDir, "_posts", "2026-04-12-code-execution-for-mcp.md"),
    path.join(rootDir, "_posts", "2026-08-02-configuration-is-a-distributed-system.md"),
  ];

  for (const filePath of postFiles) {
    const post = fs.readFileSync(filePath, "utf8");

    assert.doesNotMatch(post, /classDef\s+\w+[^\n]*#[0-9a-fA-F]{3,8}\b/);
    assert.match(post, /^\s*class\s+\S+\s+(model|catalog|tool|stored|working|broken)\s*$/m);
  }

  const postStyles = fs.readFileSync(path.join(rootDir, "src", "styles", "pages", "post.sass"), "utf8");

  for (const className of ["model", "catalog", "tool", "working", "stored", "broken"]) {
    assert.match(postStyles, new RegExp(`\\.${className}\\b`), `expected a style for .${className}`);
  }
  assert.match(postStyles, /\.label-container[\s\S]*?fill:\s*var\(--mermaid-/);
  assert.match(postStyles, /\.nodeLabel[\s\S]*?color:\s*var\(--mermaid-/);
  assert.match(postStyles, /\.mermaid-variant--dark[\s\S]*?display:\s*none/);
  assert.match(postStyles, /:root\[data-theme="dark"\] \.post > \.mermaid[\s\S]*?\.mermaid-variant--light/);
});

test("post-authored inline colors use runtime tokens", () => {
  const post = fs.readFileSync(
    path.join(rootDir, "_posts", "2026-12-20-finding-a-race-condition-with-tla-plus.md"),
    "utf8",
  );

  assert.doesNotMatch(post, /color:\s*#[0-9a-fA-F]{3,8}\b/);
  assert.match(post, /<summary[^>]*color:\s*var\(--color-accent\)/);
});

test("Sass styles do not use compile-time color tokens", () => {
  const colorTokenPattern = /\$color-[\w-]+/;
  const offenders = sassFiles()
    .filter((filePath) => colorTokenPattern.test(fs.readFileSync(filePath, "utf8")))
    .map((filePath) => path.relative(rootDir, filePath));

  assert.deepEqual(
    offenders,
    [],
    `expected runtime custom properties instead of Sass color variables, found: ${offenders.join(", ")}`,
  );
});
