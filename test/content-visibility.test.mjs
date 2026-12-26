import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

function readBuiltFile(relativePath) {
  return fs.readFileSync(path.join(rootDir, "_site", relativePath), "utf8");
}

test("hidden posts are omitted from every discovery surface", () => {
  const listings = [
    path.join("blog", "index.html"),
    path.join("tags", "index.html"),
    "feed.xml",
    "feed-gsoc.xml",
    "sitemap.xml",
  ];

  for (const file of listings) {
    const content = readBuiltFile(file);
    assert.doesNotMatch(content, /code-execution-for-mcp/, `expected ${file} to omit the unlisted post`);
    assert.doesNotMatch(
      content,
      /v8-memory-and-the-node-event-loop/,
      `expected ${file} to omit the archived post`,
    );
  }

  assert.ok(fs.existsSync(path.join(rootDir, "_site", "code-execution-for-mcp", "index.html")));
});

test("GSoC feed omits archived GSOC-tagged posts", () => {
  const feed = readBuiltFile("feed-gsoc.xml");

  assert.doesNotMatch(feed, /\/gsoc16\//);
});

test("sitemap excludes utility and non-HTML pages", () => {
  const sitemap = readBuiltFile("sitemap.xml");

  for (const page of ["/404", "/feed.xml", "/feed-gsoc.xml", "/robots.txt", "/sitemap.xml"]) {
    assert.ok(!sitemap.includes(`${page}<`), `expected sitemap to omit ${page}`);
  }
  assert.match(sitemap, /<loc>https:\/\/aallam\.com\/about\/<\/loc>/);
});
