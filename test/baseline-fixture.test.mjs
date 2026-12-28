import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "jekyll-parity.json"), "utf8"),
);

test("fixture captures every page, feed, sitemap, and post route", () => {
  const expectedNonPostRoutes = [
    "/",
    "/about/",
    "/blog/",
    "/projects/",
    "/tags/",
    "/404.html",
    "/feed.xml",
    "/feed-gsoc.xml",
    "/sitemap.xml",
  ];

  for (const route of expectedNonPostRoutes) {
    assert.ok(fixture.routes[route], `expected route ${route} in the fixture`);
  }

  const postRoutes = Object.values(fixture.postRoutes);
  assert.equal(postRoutes.length, 43, "expected all 43 published posts in postRoutes");

  for (const [sourceKey, post] of Object.entries(fixture.postRoutes)) {
    assert.ok(
      fixture.routes[post.url],
      `expected post ${sourceKey} route ${post.url} in the route fixture`,
    );
    assert.equal(fixture.routes[post.url].file, `${post.url.slice(1)}index.html`);
  }
});

test("hidden posts stay out of discovery surfaces while direct routes remain", () => {
  const archived = fixture.postRoutes["2026-07-28-v8-memory-and-the-node-event-loop.md"];
  const unlisted = fixture.postRoutes["2026-04-12-code-execution-for-mcp.md"];

  assert.equal(archived.url, "/v8-memory-and-the-node-event-loop/");
  assert.equal(unlisted.url, "/code-execution-for-mcp/");
  assert.ok(fixture.routes[archived.url]);
  assert.ok(fixture.routes[unlisted.url]);

  const hiddenTitles = [archived.title, unlisted.title];
  const hiddenSlugs = ["v8-memory-and-the-node-event-loop", "code-execution-for-mcp"];

  for (const route of ["/blog/", "/projects/", "/tags/"]) {
    const headingTexts = fixture.routes[route].headings.map((heading) => heading.text);
    for (const title of hiddenTitles) {
      assert.ok(!headingTexts.includes(title), `expected ${route} headings to omit ${title}`);
    }
  }

  for (const entries of Object.values(fixture.feeds)) {
    for (const entry of entries) {
      for (const slug of hiddenSlugs) {
        assert.ok(!entry.link.includes(slug), `expected feed entry to omit ${slug}`);
      }
    }
  }

  for (const loc of fixture.sitemap) {
    for (const slug of hiddenSlugs) {
      assert.ok(!loc.includes(slug), `expected sitemap to omit ${slug}`);
    }
  }
});

test("legacy post source paths map to exact public URLs", () => {
  assert.equal(
    fixture.postRoutes["2019-08-08-java-virtual-machine-architecture.md"].url,
    "/java-virtual-machine-architecture/",
  );
  assert.equal(
    fixture.postRoutes["2019-01-29-reactivex:-rxjava.md"].url,
    "/reactivex-rxjava/",
  );
  assert.equal(
    fixture.postRoutes["rxjava/2019-01-30-rxjava:-collection-operators.md"].url,
    "/rxjava-collection-operators/",
  );
  assert.equal(
    fixture.postRoutes["2026-08-02-configuration-is-a-distributed-system.md"].url,
    "/configuration-is-a-distributed-system/",
  );
  assert.equal(
    fixture.postRoutes["2016-04-06-hello-world.md"].displayDate,
    "Wednesday. April 06, 2016",
  );
});

test("fixture captures feed entries, sitemap entries, cards, and static files", () => {
  assert.equal(fixture.feeds["feed.xml"].length, 7);
  assert.equal(fixture.feeds["feed-gsoc.xml"].length, 0);
  assert.ok(fixture.sitemap.includes("https://aallam.com/about/"));
  assert.equal(Object.keys(fixture.postCards).length, 34);
  assert.ok(fixture.staticFiles.includes("assets/js/theme-toggle.js"));
  assert.ok(fixture.staticFiles.includes("robots.txt"));
  assert.ok(fixture.staticFiles.includes("keybase.txt"));
  assert.ok(!fixture.staticFiles.includes("Makefile"));
  assert.ok(!fixture.staticFiles.includes("initpost.sh"));
  assert.ok(!fixture.staticFiles.includes("package-lock.json"));
});
