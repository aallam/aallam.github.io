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
  assert.equal(posts.length, 6, "expected all 6 remaining posts in the contract");

  for (const [id, post] of Object.entries(fixture.posts)) {
    assert.ok(
      fixture.routes[post.url],
      `expected post ${id} route ${post.url} in the route contract`,
    );
    assert.equal(fixture.routes[post.url].file, `${post.url.slice(1)}index.html`);
    assert.equal(post.url, `/${id}/`);
  }
});

test("clean post IDs map to exact public URLs and dates", () => {
  assert.equal(fixture.posts["java-virtual-machine-architecture"].url, "/java-virtual-machine-architecture/");
  assert.equal(fixture.posts["java-memory-model"].url, "/java-memory-model/");
  assert.equal(fixture.posts["java-8-interface-methods-for-android"].url, "/java-8-interface-methods-for-android/");
  assert.equal(
    fixture.posts["writing-libraries-is-writing-contracts"].url,
    "/writing-libraries-is-writing-contracts/",
  );
  assert.equal(fixture.posts["hello-world"].displayDate, "Wednesday. April 06, 2016");
});

test("contract captures feed entries, sitemap entries, cards, and static files", () => {
  assert.equal(fixture.feeds["feed.xml"].length, 6);
  assert.equal(fixture.feeds["feed-gsoc.xml"].length, 0);
  assert.ok(!fixture.feeds["feed.xml"].some((entry) => entry.link.includes("reactivex-rxjava")));
  assert.ok(!fixture.posts["reactivex-rxjava"]);
  assert.ok(fixture.sitemap.includes("https://aallam.com/about/"));
  assert.ok(!fixture.sitemap.some((url) => url.includes("reactivex-rxjava")));
  assert.equal(Object.keys(fixture.postCards).length, 6);
  assert.ok(fixture.staticFiles.includes("assets/images/profile.webp"));
  assert.ok(!fixture.staticFiles.some((file) => file.startsWith("assets/images/blog/")));
  assert.ok(fixture.staticFiles.includes("robots.txt"));
  assert.ok(fixture.staticFiles.includes("keybase.txt"));
  assert.ok(!fixture.staticFiles.includes("assets/js/theme-toggle.js"));
  assert.ok(!fixture.staticFiles.includes("assets/images/doodle/coffee.png"));
});
