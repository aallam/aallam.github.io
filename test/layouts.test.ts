import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { extractHtmlContract } from "./helpers/contract-extract.ts";
import type { HtmlContract } from "./helpers/contract-extract.ts";
import { readSiteContractFixture } from "./helpers/site-contract-fixture.ts";

const rootDir = process.cwd();
const distDir = path.join(rootDir, "dist");
const fixture = readSiteContractFixture(rootDir);

const nonPostRoutes = ["/", "/about/", "/blog/", "/projects/", "/tags/", "/404.html"];
const contractFields: (keyof HtmlContract)[] = [
  "title",
  "description",
  "canonical",
  "ogImage",
  "ogTitle",
  "ogDescription",
  "ogUrl",
  "ogSiteName",
  "ogType",
  "twitterCard",
  "twitterImage",
  "twitterTitle",
  "publishedTime",
  "jsonLd",
  "noindex",
  "bodyClasses",
  "headings",
  "hasThemeToggle",
  "hasMermaid",
  "hasCopyCode",
  "relatedCount",
  "readingTime",
];

function readBuiltRoute(route: string): string {
  return fs.readFileSync(path.join(distDir, fixture.routes[route].file), "utf8");
}

test("non-post routes match the site route contract", () => {
  for (const route of nonPostRoutes) {
    const expected = fixture.routes[route];
    const filePath = path.join(distDir, expected.file);

    assert.ok(fs.existsSync(filePath), `expected ${expected.file} to exist`);
    const actual = extractHtmlContract(fs.readFileSync(filePath, "utf8"), expected.file);

    for (const field of contractFields) {
      assert.deepEqual(actual[field], expected[field], `${route} ${field} changed`);
    }
  }
});

test("navigation, theme toggle, favicon, and asset paths preserve shell markup", () => {
  const home = readBuiltRoute("/");
  const blog = readBuiltRoute("/blog/");
  const about = readBuiltRoute("/about/");
  const tags = readBuiltRoute("/tags/");

  assert.match(home, /<a class="link" href="\/" aria-current="page">Home<\/a>/);
  assert.match(blog, /<a class="link" href="\/blog" aria-current="page">Blog<\/a>/);
  assert.match(about, /<a class="link" href="\/about" aria-current="page">About<\/a>/);
  assert.doesNotMatch(tags, /aria-current="page"/);
  assert.doesNotMatch(home, /href="\/projects"/);

  for (const html of [home, blog, about, tags]) {
    assert.match(html, /<button class="theme-toggle" type="button" data-theme-toggle hidden/);
    assert.equal((html.match(/class="theme-toggle-icon/g) ?? []).length, 2);
    assert.match(html, /data-theme-toggle/);
    assert.match(html, /<script type="module">[\s\S]*themechange/);
    assert.match(
      html,
      /rel="icon" type="image\/svg\+xml" href="\/assets\/images\/favicon\/favicon\.svg"/,
    );
    assert.match(html, /\/assets\/images\/favicon\/apple-touch-icon\.png/);
    assert.equal((html.match(/rel="(?:icon|apple-touch-icon)"/g) ?? []).length, 2);
    assert.doesNotMatch(html, /apple-touch-icon-\d+x\d+|favicon-\d+x\d+\.png/);
    assert.match(html, /\/_astro\/newsreader-latin-standard-normal\.[^"]+\.woff2/);
    assert.match(html, /\/_astro\/source-sans-3-latin-wght-normal\.[^"]+\.woff2/);
    assert.doesNotMatch(html, /\/assets\/js\//);
    assert.doesNotMatch(html, /data-copy-code-script/);
    assert.doesNotMatch(html, /data-mermaid-script/);
    assert.doesNotMatch(html, /mermaid@11\.14\.0/);
  }

  assert.match(home, /\/assets\/images\/profile\.webp/);
  assert.match(home, /data-animate/);
  assert.match(about, /class="about-selfie"[^>]*src="\/assets\/images\/profile\.webp"/);
});

test("shell icons and metadata use modern HTML conventions", () => {
  const home = readBuiltRoute("/");
  const post = readBuiltRoute("/hello-world/");

  assert.doesNotMatch(home, /xlink:href|apple-touch-icon-precomposed|msapplication-/);
  assert.doesNotMatch(post, /xlink:href/);
  assert.match(home, /<use href="#icon-bsky"><\/use>/);
  assert.match(
    home,
    /<meta name="twitter:image" content="https:\/\/aallam\.com\/assets\/images\/social-card\.png">/,
  );
});

test("all page and post route files are emitted", () => {
  const expectedFiles = [
    "index.html",
    "about/index.html",
    "blog/index.html",
    "projects/index.html",
    "tags/index.html",
    "404.html",
    ...Object.values(fixture.posts).map((post) => `${post.url.slice(1)}index.html`),
  ];

  for (const file of expectedFiles) {
    assert.ok(fs.existsSync(path.join(distDir, file)), `expected dist/${file} to exist`);
  }
});
