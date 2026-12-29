import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  extractAtomEntries,
  extractHtmlContract,
  extractRssEntries,
  extractSitemapFromXml,
  extractXmlRouteContract,
  posixPath,
  routeForHtmlFile,
} from "./helpers/contract-extract.ts";
import type { HtmlContract } from "./helpers/contract-extract.ts";
import { readSiteContractFixture } from "./helpers/site-contract-fixture.ts";

const rootDir = process.cwd();
const distDir = path.join(rootDir, "dist");
const fixture = readSiteContractFixture(rootDir);

function walkFiles(dirPath: string): string[] {
  return fs.readdirSync(dirPath, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);
    return entry.isDirectory() ? walkFiles(fullPath) : [fullPath];
  });
}

function collectDistRoutes(): Record<string, HtmlContract> {
  const routes: Record<string, HtmlContract> = {};

  for (const filePath of walkFiles(distDir)) {
    const relativeFile = posixPath(path.relative(distDir, filePath));

    if (relativeFile.endsWith(".html")) {
      const route = routeForHtmlFile(relativeFile);
      if (route) {
        routes[route] = extractHtmlContract(fs.readFileSync(filePath, "utf8"), relativeFile);
      }
    } else if (
      relativeFile === "feed.xml" ||
      relativeFile === "feed-gsoc.xml" ||
      relativeFile === "sitemap.xml"
    ) {
      routes[`/${relativeFile}`] = extractXmlRouteContract(relativeFile);
    }
  }

  return routes;
}

test("every route exists in dist with the exact same metadata contract", () => {
  const routes = collectDistRoutes();

  assert.deepEqual(
    Object.keys(routes).sort(),
    Object.keys(fixture.routes).sort(),
    "public route set drifted from the site contract",
  );

  for (const [route, expected] of Object.entries(fixture.routes)) {
    assert.deepEqual(routes[route], expected, `${route} contract drifted`);
  }
});

test("all post, page, feed, and sitemap files exist at their public paths", () => {
  const expectedFiles = [
    ...Object.values(fixture.routes).map((route) => route.file),
    ...Object.values(fixture.posts).map((post) => `${post.url.slice(1)}index.html`),
  ];

  for (const file of new Set(expectedFiles)) {
    assert.ok(fs.existsSync(path.join(distDir, file)), `expected dist/${file} to exist`);
  }
});

test("public static asset inventory matches the contract plus CNAME", () => {
  const allDistFiles = walkFiles(distDir)
    .map((filePath) => posixPath(path.relative(distDir, filePath)))
    .filter(
      (relativeFile) =>
        !relativeFile.endsWith(".html") &&
        !relativeFile.endsWith(".xml") &&
        relativeFile !== "test" &&
        !relativeFile.startsWith("test/"),
    )
    .sort();
  const actualStaticFiles = allDistFiles.filter(
    (relativeFile) => !relativeFile.startsWith("_astro/"),
  );
  const expectedStaticFiles = [...fixture.staticFiles, "CNAME"].sort();

  assert.deepEqual(actualStaticFiles, expectedStaticFiles);

  const expectedAssetFiles = fixture.staticFiles.filter((file) => file.startsWith("assets/"));
  const actualAssetFiles = actualStaticFiles.filter((file) => file.startsWith("assets/"));
  assert.deepEqual(actualAssetFiles, expectedAssetFiles);

  for (const bundledFile of allDistFiles.filter((file) => file.startsWith("_astro/"))) {
    assert.ok(fs.statSync(path.join(distDir, bundledFile)).size > 0, `empty bundle ${bundledFile}`);
  }
});

test("built pages reference existing bundled scripts and no removed public script paths", () => {
  const builtPages = walkFiles(distDir)
    .map((filePath) => ({ filePath, relativeFile: posixPath(path.relative(distDir, filePath)) }))
    .filter(({ relativeFile }) => relativeFile.endsWith(".html"));

  assert.ok(builtPages.length > 0, "expected built HTML pages");

  for (const { filePath, relativeFile } of builtPages) {
    const html = fs.readFileSync(filePath, "utf8");

    assert.doesNotMatch(
      html,
      /\/assets\/js\//,
      `${relativeFile} references a removed public script path`,
    );
    if (routeForHtmlFile(relativeFile)) {
      assert.match(
        html,
        /<script type="module">[\s\S]*themechange/,
        `${relativeFile} is missing theme wiring`,
      );
    }
  }
});

test("static robots.txt is served without front matter or template syntax", () => {
  const robots = fs.readFileSync(path.join(distDir, "robots.txt"), "utf8");

  assert.doesNotMatch(robots, /^---|\{\{|\{%/);
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Sitemap: https:\/\/aallam\.com\/sitemap\.xml$/m);
});

test("feeds and sitemap entries match the site contract", () => {
  const feed = fs.readFileSync(path.join(distDir, "feed.xml"), "utf8");
  const gsocFeed = fs.readFileSync(path.join(distDir, "feed-gsoc.xml"), "utf8");
  const sitemap = fs.readFileSync(path.join(distDir, "sitemap.xml"), "utf8");

  assert.deepEqual(extractAtomEntries(feed), fixture.feeds["feed.xml"]);
  assert.deepEqual(extractRssEntries(gsocFeed), fixture.feeds["feed-gsoc.xml"]);
  assert.deepEqual(extractSitemapFromXml(sitemap), fixture.sitemap);
});

test("every generated post card exists and is referenced by post SEO metadata", () => {
  const referencedImages = new Set(
    Object.values(fixture.routes)
      .map((route) => route.ogImage)
      .filter(Boolean),
  );

  for (const [filename, card] of Object.entries(fixture.postCards)) {
    const filePath = path.join(distDir, "assets", "images", "generated", "posts", filename);

    assert.ok(fs.existsSync(filePath), `missing generated card ${filename}`);
    assert.ok(
      referencedImages.has(`https://aallam.com${card.imageUrl}`),
      `generated card ${filename} is not referenced by post metadata`,
    );
  }
});
