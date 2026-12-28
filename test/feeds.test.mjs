import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  extractAtomEntries,
  extractRssEntries,
  extractSitemapFromXml,
} from "../scripts/lib/parity-extract.mjs";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "jekyll-parity.json"), "utf8"),
);
const feedXml = fs.readFileSync(path.join(rootDir, "dist", "feed.xml"), "utf8");
const gsocFeedXml = fs.readFileSync(path.join(rootDir, "dist", "feed-gsoc.xml"), "utf8");
const sitemapXml = fs.readFileSync(path.join(rootDir, "dist", "sitemap.xml"), "utf8");

test("Atom feed entries match the Jekyll fixture in content and order", () => {
  const entries = extractAtomEntries(feedXml);

  assert.deepEqual(entries, fixture.feeds["feed.xml"]);
  assert.equal((feedXml.match(/<entry>/g) ?? []).length, entries.length);
  assert.match(feedXml, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(feedXml, /<content type="html" xml:base="https:\/\/aallam\.com\/[^"]+"><!\[CDATA\[/);
  assert.doesNotMatch(feedXml, /code-execution-for-mcp/);
  assert.doesNotMatch(feedXml, /v8-memory-and-the-node-event-loop/);
});

test("feed content uses the full rendered post pipeline", () => {
  assert.match(feedXml, /<svg class="diagram diagram--jvm"/);
  assert.match(feedXml, /<blockquote class="markdown-alert markdown-alert-warning">/);
  assert.match(feedXml, /<div class="table-scroll"><table>/);
});

test("GSoC RSS feed matches the Jekyll fixture", () => {
  assert.deepEqual(extractRssEntries(gsocFeedXml), fixture.feeds["feed-gsoc.xml"]);
  assert.match(gsocFeedXml, /<rss version="2\.0" xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(gsocFeedXml, /<atom:link href="https:\/\/aallam\.com\/feed-gsoc\.xml" rel="self"/);
  assert.doesNotMatch(gsocFeedXml, /\/gsoc16\//);
  assert.doesNotMatch(gsocFeedXml, /<item>/);
});

test("sitemap URLs match the fixture set and legacy order", () => {
  const urls = Array.from(sitemapXml.matchAll(/<loc>([\s\S]*?)<\/loc>/g), (match) => match[1]);

  assert.deepEqual(extractSitemapFromXml(sitemapXml), fixture.sitemap);

  const sitemapUrlSet = new Set(fixture.sitemap);
  const visiblePosts = Object.values(fixture.postRoutes)
    .filter((post) => sitemapUrlSet.has(`https://aallam.com${post.url}`))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((post) => `https://aallam.com${post.url}`);
  const expectedOrder = [
    ...visiblePosts,
    "https://aallam.com/about/",
    "https://aallam.com/blog/",
    "https://aallam.com/",
    "https://aallam.com/projects/",
    "https://aallam.com/tags/",
  ];

  assert.deepEqual(urls, expectedOrder);
  assert.ok(!sitemapXml.includes("/404<"));
  assert.doesNotMatch(sitemapXml, /code-execution-for-mcp/);
  assert.doesNotMatch(sitemapXml, /v8-memory-and-the-node-event-loop/);
});
