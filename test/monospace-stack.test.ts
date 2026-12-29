import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

function readBuiltFile(relativePath: string): string {
  return fs.readFileSync(path.join(rootDir, "dist", relativePath), "utf8");
}

test("built pages serve JetBrains Mono locally", () => {
  const html = readBuiltFile(path.join("index.html"));

  assert.match(
    html,
    /font-family:\s*["']?JetBrains Mono Variable/,
    "expected built CSS to declare the bundled JetBrains Mono variable font",
  );
  assert.match(
    html,
    /src:url\(["']?\/_astro\/jetbrains-mono-[^)]*\.woff2/,
    "expected built CSS to reference the locally bundled JetBrains Mono font",
  );
  assert.doesNotMatch(html, /\/assets\/fonts\/[^)]*\.woff2/);
});

test("compiled code styles use JetBrains Mono as the primary monospace font", () => {
  const html = readBuiltFile(path.join("index.html"));

  assert.match(
    html,
    /--font-monospace:\s*["']?JetBrains Mono Variable/,
    "expected the monospace token to use JetBrains Mono first",
  );
  assert.match(
    html,
    /code,tt\{[^}]*font-family:\s*var\(--font-monospace\)/,
    "expected compiled inline code styles to use JetBrains Mono first",
  );
  assert.match(
    html,
    /pre\{[^}]*font-family:\s*var\(--font-monospace\)/,
    "expected compiled preformatted code styles to use JetBrains Mono first",
  );
});
