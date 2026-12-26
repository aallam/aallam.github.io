import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

const cases = [
  {
    url: "finding-a-race-condition-with-tla-plus",
    card: "2026-12-20-finding-a-race-condition-with-tla-plus.svg",
  },
  {
    url: "java-virtual-machine-architecture",
    card: "2019-08-08-java-virtual-machine-architecture.svg",
  },
];

function readFile(relativePath) {
  return fs.readFileSync(path.join(rootDir, relativePath), "utf8");
}

function pageMinutes(url) {
  const html = readFile(path.join("_site", url, "index.html"));
  const match = html.match(/class="reading-time"[^>]*>\s*(\d+)\s+min/);

  assert.ok(match, `expected a reading time on ${url}`);
  return Number(match[1]);
}

function cardMinutes(card) {
  const svg = readFile(path.join(".jekyll-cache", "auto-post-title-cards", card));
  const match = svg.match(/(\d+) min read/);

  assert.ok(match, `expected a card reading time in ${card}`);
  return Number(match[1]);
}

test("rendered posts and generated title cards use the same reading time", () => {
  for (const { url, card } of cases) {
    assert.equal(
      pageMinutes(url),
      cardMinutes(card),
      `expected ${url} page and card reading times to match`,
    );
  }
});
