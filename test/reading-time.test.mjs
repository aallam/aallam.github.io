import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  fenceOpening,
  isFenceClosing,
  stripFencedBlocks,
} from "../src/lib/markdown-fences.ts";
import { postSchema } from "../src/lib/post-schema.ts";
import { parsePostSource } from "../src/lib/post-source.ts";
import { readingTimeMinutes, wordCount } from "../src/lib/reading-time.ts";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "site-contract.json"), "utf8"),
);

function prose(words) {
  return Array.from({ length: words }, () => "word").join(" ");
}

test("recognizes backtick and tilde opening fences", () => {
  assert.deepEqual(fenceOpening("```ruby\n"), ["`", 3]);
  assert.deepEqual(fenceOpening("  ````\n"), ["`", 4]);
  assert.deepEqual(fenceOpening("~~~\n"), ["~", 3]);
  assert.equal(fenceOpening("    ```"), null);
  assert.equal(fenceOpening("```inline```\n"), null);
});

test("closes only with the same character and at least the opening length", () => {
  assert.equal(isFenceClosing("````\n", ["`", 3]), true);
  assert.equal(isFenceClosing("~~~~\n", ["~", 4]), true);
  assert.equal(isFenceClosing("```\n", ["`", 4]), false);
  assert.equal(isFenceClosing("~~~\n", ["`", 3]), false);
  assert.equal(isFenceClosing("```ruby\n", ["`", 3]), false);
});

test("stripFencedBlocks removes fence lines and content", () => {
  const content = "before\n\n````md\n```\n> [!NOTE]\nalert\n```\n````\n\nafter\n";

  assert.equal(stripFencedBlocks(content), "before\n\n\n\n\n\n\n\n\nafter\n");
});

test("reading time rounds with a one-minute floor", () => {
  assert.equal(readingTimeMinutes(prose(179)), 1);
  assert.equal(readingTimeMinutes(prose(359)), 1);
  assert.equal(readingTimeMinutes(prose(360)), 2);
  assert.equal(readingTimeMinutes(prose(540)), 3);
});

test("reading time ignores markup, code, and diagrams", () => {
  const content = `${prose(358)}

\`\`\`ruby
puts "not prose"
\`\`\`

~~~text
also not prose
~~~

\`inline code\` [label](https://example.com) ![diagram](image.png)
<svg><text>diagram</text></svg>
<script>ignore()</script>
<style>.ignore { color: red; }</style>
`;

  assert.equal(readingTimeMinutes(content), 1);
  assert.equal(readingTimeMinutes(`${prose(359)} label`), 2);
});

test("markdown and rendered html count the same words", () => {
  const markdown = `${prose(360)}\n\n[label](https://example.com) ![image](image.png)\n\n\`code\`\n`;
  const html = `<h1>${prose(360)}</h1><p><a href="https://example.com">label</a> <img src="image.png"></p><pre>code</pre>`;

  assert.equal(readingTimeMinutes(markdown), 2);
  assert.equal(readingTimeMinutes(html), 2);
  assert.equal(wordCount(prose(360)), 360);
});

test("every post reading time matches the site contract", () => {
  for (const [id, post] of Object.entries(fixture.posts)) {
    const source = fs.readFileSync(path.join(rootDir, "src", "content", "blog", `${id}.md`), "utf8");
    const { data, body } = parsePostSource(source);
    const frontMatter = postSchema.parse(data);
    const minutes = frontMatter.readingTime ?? readingTimeMinutes(body);

    assert.equal(minutes, fixture.routes[post.url].readingTime, `reading time changed for ${id}`);
  }

  assert.equal(fixture.routes["/debconf-in-debian-packages/"].readingTime, 2);
  assert.equal(fixture.routes["/data-mining-recommender-systems/"].readingTime, 7);
});
