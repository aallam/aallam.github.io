import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

function readFile(relativePath: string): string {
  return fs.readFileSync(path.join(rootDir, relativePath), "utf8");
}

function readBuiltFile(relativePath: string): string {
  return fs.readFileSync(path.join(rootDir, "dist", relativePath), "utf8");
}

function walkFiles(dirPath: string): string[] {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  return entries.flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      return walkFiles(fullPath);
    }

    return [fullPath];
  });
}

test("post listings do not nest aside elements inside links", () => {
  const blogIndex = readBuiltFile(path.join("blog", "index.html"));
  const tagsIndex = readBuiltFile(path.join("tags", "index.html"));
  const projectsIndex = readBuiltFile(path.join("projects", "index.html"));

  assert.doesNotMatch(
    blogIndex,
    /<a class="url"[\s\S]*?<aside class="date">/,
    "expected blog listing rows to use non-aside date markup inside links",
  );
  assert.doesNotMatch(
    tagsIndex,
    /<a class="url"[\s\S]*?<aside class="date">/,
    "expected tag listing rows to use non-aside date markup inside links",
  );
  assert.doesNotMatch(
    projectsIndex,
    /<a class="url"[^>]*>[\s\S]*?<aside\b/,
    "expected project listing rows to use non-aside date markup inside links",
  );
});

test("machine-readable dates use ISO format", () => {
  const pages = [
    readBuiltFile(path.join("blog", "index.html")),
    readBuiltFile(path.join("tags", "index.html")),
    readBuiltFile(path.join("projects", "index.html")),
    readBuiltFile(path.join("finding-a-race-condition-with-tla-plus", "index.html")),
  ];

  for (const html of pages) {
    for (const match of html.matchAll(/<time[^>]*datetime="([^"]*)"/g)) {
      assert.match(match[1], /^\d{4}-\d{2}-\d{2}$/, `expected ISO datetime, got ${match[1]}`);
    }
  }
});

test("animated helpers respect reduced-motion preferences", () => {
  const helpers = readFile(path.join("src", "styles", "base", "helpers.css"));

  assert.match(
    helpers,
    /@media\s*\(prefers-reduced-motion:\s*no-preference\)/,
    "expected animation helper to be guarded by prefers-reduced-motion",
  );
});

test("article rows use focus-visible instead of persistent focus-within highlighting", () => {
  for (const file of ["home-blog-projects.css", "tags.css"]) {
    const styles = readFile(path.join("src", "styles", "pages", file));

    assert.doesNotMatch(styles, /:focus-within/);
    assert.match(styles, /:focus-visible/);
  }
});

test("article author and footer share a single divider rule", () => {
  const author = readFile(path.join("src", "styles", "components", "author.css"));
  const footer = readFile(path.join("src", "styles", "components", "footer.css"));

  assert.doesNotMatch(author, /^\s*border-bottom:/m);
  assert.match(footer, /\.author\s*\+\s*\.footer-main\s*\{[^}]*margin-top:\s*0/);
});

test("compiled CSS includes a dedicated print stylesheet for content pages", () => {
  const html = readBuiltFile(path.join("finding-a-race-condition-with-tla-plus", "index.html"));
  const printCss = html.slice(html.indexOf("@media print{"));

  assert.match(html, /@media print\{/, "expected built CSS to include print rules");
  assert.match(
    printCss,
    /\.share[^{]*\{[^}]*display:none/,
    "expected print rules to hide share controls",
  );
  assert.match(
    printCss,
    /\.footer-main[^{]*\{[^}]*display:none/,
    "expected print rules to hide the footer",
  );
});

test("syntax highlighting uses CSS custom properties instead of hardcoded colors", () => {
  const syntax = readFile(path.join("src", "styles", "base", "syntax.css"));
  const shikiTheme = readFile(path.join("src", "lib", "shiki", "theme.ts"));

  assert.match(syntax, /var\(--color-/, "expected syntax styles to read runtime custom properties");
  assert.match(
    shikiTheme,
    /var\(--code-comment\)/,
    "expected Shiki token colors to read existing code custom properties",
  );
  assert.doesNotMatch(
    shikiTheme,
    /#dd1144|#999988|#009999/,
    "expected syntax palette to use runtime code color variables",
  );
});

test("stylesheets contain no Sass syntax or compile-time tokens", () => {
  const styleFiles = walkFiles(path.join(rootDir, "src", "styles"));
  const sassSyntaxPattern =
    /tokens\.\$|\$[a-z][\w-]*\s*:|@use\b|@forward\b|@mixin\b|@include\b|#\{/;

  const offenders = styleFiles
    .filter((filePath) => /\.css$/.test(filePath))
    .filter((filePath) => sassSyntaxPattern.test(fs.readFileSync(filePath, "utf8")))
    .map((filePath) => path.relative(rootDir, filePath));

  assert.deepEqual(
    offenders,
    [],
    `expected semantic token names everywhere under src/styles, found: ${offenders.join(", ")}`,
  );
});
