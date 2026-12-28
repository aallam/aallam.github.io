import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isVisible,
  relatedPosts,
  sitemapPages,
  visibleBlogPosts,
  visiblePosts,
} from "../src/lib/content-visibility.ts";

const rootDir = process.cwd();

function readBuiltFile(relativePath) {
  return fs.readFileSync(path.join(rootDir, "dist", relativePath), "utf8");
}

test("visible excludes archived and unlisted only when true", () => {
  assert.equal(isVisible({ archived: true }), false);
  assert.equal(isVisible({ unlisted: true }), false);
  assert.equal(isVisible({ archived: false }), true);
  assert.equal(isVisible({}), true);
});

test("visiblePosts preserves order and accepts plain drops", () => {
  const first = { url: "/first/" };
  const second = { url: "/second/" };
  const hidden = { url: "/hidden/", unlisted: true };

  assert.deepEqual(visiblePosts([first, hidden, second]), [first, second]);
});

test("visibleBlogPosts excludes hidden and non-blog entries", () => {
  const first = { url: "/first/", blog: true };
  const nonBlog = { url: "/non-blog/", blog: false };
  const missingBlog = { url: "/missing-blog/" };
  const archived = { url: "/archived/", blog: true, archived: true };
  const unlisted = { url: "/unlisted/", blog: true, unlisted: true };
  const second = { url: "/second/", blog: true };

  assert.deepEqual(
    visibleBlogPosts([first, nonBlog, missingBlog, archived, unlisted, second]),
    [first, second],
  );
  assert.deepEqual(visibleBlogPosts([nonBlog, missingBlog, archived, unlisted]), []);
});

test("relatedPosts excludes current, hidden, duplicates, and respects the limit", () => {
  const current = { url: "/current/", tags: ["jvm", "java"] };
  const first = { url: "/first/", tags: ["jvm", "kotlin"] };
  const second = { url: "/second/", tags: ["java"] };
  const hidden = { url: "/hidden/", tags: ["jvm"], archived: true };
  const unrelated = { url: "/other/", tags: ["python"] };
  const third = { url: "/third/", tags: ["jvm"] };

  assert.deepEqual(
    relatedPosts([first, hidden, second, unrelated, third, first], current, 2),
    [first, second],
  );
});

test("relatedPosts matches the current post by URL for plain records", () => {
  const current = { url: "/current/", tags: ["jvm"] };
  const same = { url: "/current/", tags: ["jvm"] };
  const other = { url: "/other/", tags: ["jvm"] };

  assert.deepEqual(relatedPosts([same, other], current), [other]);
});

test("sitemapPages filters excluded and noindex pages", () => {
  const article = { url: "/article/" };
  const about = { url: "/about/" };
  const hidden = { url: "/hidden/", sitemap: false };
  const noindex = { url: "/noindex/", noindex: true };

  assert.deepEqual(
    sitemapPages([article, hidden, about, noindex]),
    [article, about],
  );
});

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

  assert.ok(fs.existsSync(path.join(rootDir, "dist", "code-execution-for-mcp", "index.html")));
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
