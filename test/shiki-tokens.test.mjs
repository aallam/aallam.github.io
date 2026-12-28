import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHighlighter } from "shiki";
import { aallamShikiTheme } from "../src/lib/shiki/theme.ts";
import { kramdownCompatibilityTransformer } from "../src/lib/shiki/transformers.ts";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "jekyll-parity.json"), "utf8"),
);
const tlaGrammar = JSON.parse(
  fs.readFileSync(path.join(rootDir, "src", "lib", "shiki", "tla.tmLanguage.json"), "utf8"),
);
const themeSource = fs.readFileSync(path.join(rootDir, "src", "styles", "base", "theme.sass"), "utf8");
const homeHtml = fs.readFileSync(path.join(rootDir, "dist", "index.html"), "utf8");

function walkFiles(dirPath) {
  return fs.readdirSync(dirPath, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);
    return entry.isDirectory() ? walkFiles(fullPath) : [fullPath];
  });
}

function htmlToText(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&#x3C;/g, "<")
    .replace(/&#x3E;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function expectedCodeBlockCount(markdown) {
  const lines = markdown.split("\n");
  let count = 0;
  let fence = null;

  for (const line of lines) {
    if (fence) {
      if (new RegExp(`^ {0,3}${fence.character}{${fence.length},}\\s*$`).test(line)) {
        fence = null;
      }
      continue;
    }

    const opening = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (opening) {
      fence = { character: opening[1][0], length: opening[1].length };
      count += 1;
    }
  }

  return count;
}

test("every post code block renders through Shiki and keeps its source blocks", () => {
  const totalBlocks = Object.values(fixture.postRoutes).reduce((sum, post) => {
    const source = fs.readFileSync(path.join(rootDir, post.sourcePath), "utf8");
    const markdown = source.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, "");
    const expected = expectedCodeBlockCount(markdown);
    const html = fs.readFileSync(path.join(rootDir, "dist", post.url.slice(1), "index.html"), "utf8");
    const actual = (html.match(/<pre class="astro-code[^"]*"/g) ?? []).length;

    assert.equal(actual, expected, `code block count changed for ${post.sourcePath}`);
    return sum + actual;
  }, 0);

  assert.ok(totalBlocks > 0, "expected highlighted code blocks across posts");
});

test("legacy highlight code text is preserved in rendered output", () => {
  const hello = htmlToText(
    fs.readFileSync(path.join(rootDir, "dist", "hello-world", "index.html"), "utf8"),
  );
  assert.match(hello, /#include\s*<stdio\.h>/);
  assert.match(hello, /printf\("hello, world\\n"\)/);

  const debconf = htmlToText(
    fs.readFileSync(path.join(rootDir, "dist", "debconf-in-debian-packages", "index.html"), "utf8"),
  );
  assert.match(debconf, /\$ apt install debconf po-debconf/);
  assert.match(debconf, /\$\{misc:Depends\}/);

  const mining = htmlToText(
    fs.readFileSync(path.join(rootDir, "dist", "data-mining-recommender-systems", "index.html"), "utf8"),
  );
  assert.match(mining, /import graphlab as gl/);
});

test("TLA+ code blocks carry mapped token colors and preserved text", () => {
  const html = fs.readFileSync(
    path.join(rootDir, "dist", "finding-a-race-condition-with-tla-plus", "index.html"),
    "utf8",
  );
  const start = html.indexOf('data-language="tla"');
  const block = html.slice(start, html.indexOf("</pre>", start) + 6);

  assert.ok(start !== -1, "expected TLA+ code block");
  assert.match(block, /color:inherit;font-weight:bold">\s*MODULE/);
  assert.match(block, /color:var\(--code-name-accent\)">\s*CacheRace/);
  assert.match(block, /color:var\(--code-function\);font-weight:bold">\s*Readers/);
  assert.match(block, /color:var\(--code-string\)">"A"/);
  assert.match(block, /color:var\(--code-number\)/);
  const blockText = htmlToText(block);
  assert.match(blockText, /---- MODULE CacheRace ----/);
  assert.match(blockText, /SettingFreshness ==/);
  assert.match(htmlToText(html), /INVARIANT TypeOK SettingFreshness/);
});

test("TLA+ grammar highlights comments, strings, numbers, and operators", async () => {
  const highlighter = await createHighlighter({
    langs: [tlaGrammar],
    themes: [aallamShikiTheme],
  });
  const html = highlighter.codeToHtml(
    '---- MODULE Demo ----\nReader == "A" /\\ count = 1 \\* comment\n',
    { lang: "tla", theme: "aallam", defaultColor: false },
  );

  assert.match(html, /--code-comment/);
  assert.match(html, /--code-string/);
  assert.match(html, /--code-number/);
  assert.match(html, /--code-function/);
  assert.match(html, /color:inherit;font-weight:bold/);
});

test("legacy language token compatibility matches the Rouge mapping", async () => {
  const highlighter = await createHighlighter({
    langs: ["java", "typescript", "python", "shellscript", "c"],
    themes: [aallamShikiTheme],
  });
  const render = (lang, code) =>
    highlighter.codeToHtml(code, {
      lang,
      theme: "aallam",
      defaultColor: false,
      transformers: [kramdownCompatibilityTransformer],
    });

  const java = render(
    "java",
    "class Reorder {\n  void run(Thread worker) { worker.start(); new Thread(); synchronized (Reorder.class) {} }\n  long bits = 0x00000000FFFFFFFFL;\n}\n",
  );
  assert.match(java, /color:inherit;font-weight:bold">\s*class<\/span><span style="color:var\(--code-type\);font-weight:bold"> Reorder/);
  assert.match(java, /color:var\(--code-name\)"> worker<\/span><span style="color:inherit;font-weight:bold">\.<\/span><span style="color:var\(--code-name-accent\)">start/);
  assert.match(java, /color:var\(--code-type\);font-weight:bold"> Thread/);
  assert.match(java, /color:var\(--code-type\);font-weight:bold">Reorder<\/span><span style="color:inherit;font-weight:bold">\.<\/span><span style="color:var\(--code-name-accent\)">class/);
  assert.match(java, /color:var\(--code-number\)"> 0x00000000FFFFFFFF<\/span><span style="color:var\(--code-name-accent\)">L/);

  const typescript = render("typescript", "const server = new McpServer({ name: `found ${args.query}` });\n");
  assert.match(typescript, /color:var\(--code-type\);font-weight:bold"> McpServer/);
  assert.match(typescript, /color:inherit">args\.query<\/span>/);

  const python = render(
    "python",
    'import matplotlib.pyplot as plt\nconn = sqlite3.connect("db")\nprint conn\nagg.SUM("plays")\nx = True\n',
  );
  assert.match(python, /color:var\(--code-name\)">matplotlib<\/span><span style="color:var\(--code-name\)">\.<\/span><span style="color:var\(--code-name\)">pyplot/);
  assert.match(python, /color:var\(--code-function\);font-weight:bold">connect/);
  assert.match(python, /color:inherit;font-weight:bold">print/);
  assert.match(python, /color:var\(--code-type\);font-weight:bold">SUM/);
  assert.match(python, /color:var\(--code-heading\)"> True/);

  const shell = render(
    "shellscript",
    '$ apt install debconf\nDL_MIRROR="$RET" install\nif [ -e /tmp/x ]; then\n  echo "hi $1" >&2\nfi\nexit 0\n',
  );
  assert.match(shell, /color:var\(--code-name-accent\)">\$ /);
  assert.match(shell, /color:var\(--code-name-builtins\)">install/);
  assert.match(shell, /color:var\(--code-name-accent\)">DL_MIRROR/);
  assert.match(shell, /color:var\(--code-name-accent\)">\$RET/);
  assert.match(shell, /color:var\(--code-tag\)">-e/);
  assert.match(shell, /color:var\(--code-name-accent\)">\$1/);
  assert.match(shell, /color:inherit;font-weight:bold">\[<\/span>/);
  assert.match(shell, /color:inherit;font-weight:bold">\]<\/span>/);
  assert.match(shell, /color:inherit;font-weight:bold"> ><\/span><span style="color:inherit">&#x26;2/);
  assert.match(shell, /color:inherit">0<\/span>/);

  const c = render("c", '#include <stdio.h>\nint main(void) {\n  printf("hi\\n");\n  return 0;\n}\n');
  assert.match(c, /color:var\(--code-heading\);font-weight:bold">#include /);
  assert.match(c, /color:inherit">&#x3C;stdio\.h>/);
  assert.match(c, /color:var\(--code-function\);font-weight:bold"> main/);
  assert.match(c, /color:var\(--code-name\)">  printf/);
});

test("Shiki token variables resolve to the baseline light and dark code palette", () => {
  const expectedTokens = {
    "--code-comment": ["#706f63", "#948c80"],
    "--code-heading": ["#686868", "#a8a095"],
    "--code-name": ["#333333", "#e4ded5"],
    "--code-name-accent": ["teal", "#6fd3c7"],
    "--code-name-builtins": ["#006f94", "#6cb6ff"],
    "--code-keyword-accent": ["#800080", "#d2a8ff"],
    "--code-type": ["#445588", "#9db7ff"],
    "--code-number": ["#007b7b", "#6fd6c8"],
    "--code-string": ["#dd1144", "#ff8f9e"],
    "--code-string-symbol": ["#990073", "#e0a3ff"],
    "--code-function": ["#990000", "#ff9d8a"],
    "--code-tag": ["navy", "#9bb8ff"],
    "--code-regex": ["#009926", "#7bd88f"],
  };

  for (const [token, [light, dark]] of Object.entries(expectedTokens)) {
    assert.match(themeSource, new RegExp(`${token}: ${light}(?:;|\\s|$)`));
    assert.match(themeSource, new RegExp(`${token}: ${dark}(?:;|\\s|$)`));
  }

  assert.match(homeHtml, /--code-comment: ?#706f63/);
  assert.match(homeHtml, /--code-comment: ?#948c80/);

  const usedVariables = new Set(
    JSON.stringify(aallamShikiTheme).match(/var\((--[a-z0-9-]+)\)/g)?.map((value) => value.slice(4, -1)) ?? [],
  );
  assert.ok(usedVariables.size > 0);
  for (const variable of usedVariables) {
    assert.match(themeSource, new RegExp(`${variable}:`), `${variable} should be defined in theme.sass`);
  }
});

test("theme.sass remains the only Sass color literal source", () => {
  const sassRoot = path.join(rootDir, "src", "styles");
  const allowed = new Set([
    path.join(sassRoot, "base", "theme.sass"),
    path.join(sassRoot, "base", "normalize.scss"),
  ]);
  const colorLiteralPattern = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
  const offenders = walkFiles(sassRoot)
    .filter((filePath) => /\.(sass|scss)$/.test(filePath))
    .filter((filePath) => !allowed.has(filePath))
    .filter((filePath) => colorLiteralPattern.test(fs.readFileSync(filePath, "utf8")))
    .map((filePath) => path.relative(rootDir, filePath));

  assert.deepEqual(offenders, []);
});
