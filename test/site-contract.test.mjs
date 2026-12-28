import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "site-contract.json"), "utf8"),
);

test("contract captures every page, feed, sitemap, and post route", () => {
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
    assert.ok(fixture.routes[route], `expected route ${route} in the contract`);
  }

  const posts = Object.values(fixture.posts);
  assert.equal(posts.length, 43, "expected all 43 published posts in the contract");

  for (const [id, post] of Object.entries(fixture.posts)) {
    assert.ok(
      fixture.routes[post.url],
      `expected post ${id} route ${post.url} in the route contract`,
    );
    assert.equal(fixture.routes[post.url].file, `${post.url.slice(1)}index.html`);
    assert.equal(post.url, `/${id}/`);
  }
});

test("hidden posts stay out of discovery surfaces while direct routes remain", () => {
  const archived = fixture.posts["v8-memory-and-the-node-event-loop"];
  const unlisted = fixture.posts["code-execution-for-mcp"];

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

test("clean post IDs map to exact public URLs and dates", () => {
  assert.equal(fixture.posts["java-virtual-machine-architecture"].url, "/java-virtual-machine-architecture/");
  assert.equal(fixture.posts["reactivex-rxjava"].url, "/reactivex-rxjava/");
  assert.equal(fixture.posts["rxjava-collection-operators"].url, "/rxjava-collection-operators/");
  assert.equal(
    fixture.posts["configuration-is-a-distributed-system"].url,
    "/configuration-is-a-distributed-system/",
  );
  assert.equal(fixture.posts["hello-world"].displayDate, "Wednesday. April 06, 2016");
});

test("contract captures feed entries, sitemap entries, cards, and static files", () => {
  assert.equal(fixture.feeds["feed.xml"].length, 7);
  assert.equal(fixture.feeds["feed-gsoc.xml"].length, 0);
  assert.equal(fixture.feeds["feed.xml"][4].id, "https://aallam.com/reactivex-rxjava");
  assert.ok(fixture.sitemap.includes("https://aallam.com/about/"));
  assert.equal(Object.keys(fixture.postCards).length, 34);
  assert.ok(fixture.staticFiles.includes("assets/images/profile.webp"));
  assert.ok(fixture.staticFiles.includes("robots.txt"));
  assert.ok(fixture.staticFiles.includes("keybase.txt"));
  assert.ok(!fixture.staticFiles.includes("assets/js/theme-toggle.js"));
  assert.ok(!fixture.staticFiles.includes("assets/images/doodle/coffee.png"));
});
