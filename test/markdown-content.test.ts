import test from "node:test";
import assert from "node:assert/strict";
import { hasPreformattedContent } from "../src/lib/markdown-content.ts";

test("detects fenced, indented, and raw preformatted blocks", () => {
  assert.equal(hasPreformattedContent('Inline ```backticks``` in prose.'), false);
  assert.equal(hasPreformattedContent("A paragraph with `code`.\n\n* list item\n"), false);

  assert.equal(hasPreformattedContent("```ts\nconst x = 1;\n```\n"), true);
  assert.equal(hasPreformattedContent("~~~\ncode\n~~~\n"), true);
  assert.equal(hasPreformattedContent('<pre class="mermaid">flowchart LR\nA --> B</pre>'), true);
  assert.equal(hasPreformattedContent("    const x = 1;\n"), true);
  assert.equal(hasPreformattedContent("     five-space code\n"), true);
  assert.equal(hasPreformattedContent("# heading\n    code\n"), true);
  assert.equal(hasPreformattedContent("\tconst x = 1;\n"), true);
  assert.equal(hasPreformattedContent("```inline```\n"), false);
  assert.equal(hasPreformattedContent("* item\n\n    code\n"), false);
  assert.equal(
    hasPreformattedContent('<div class="explainer">\n    <span>not code</span>\n</div>\n'),
    false,
  );
});
