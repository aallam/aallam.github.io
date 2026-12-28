import test from "node:test";
import assert from "node:assert/strict";
import {
  absoluteUrl,
  encodeShareQueryValue,
  legacyPostSlug,
  legacyPostUrl,
  normalizeBase,
  postRouteParam,
  withBase,
} from "../src/lib/urls.ts";

test("normalizeBase returns a single leading and trailing slash", () => {
  assert.equal(normalizeBase("/"), "/");
  assert.equal(normalizeBase(""), "/");
  assert.equal(normalizeBase("/preview"), "/preview/");
  assert.equal(normalizeBase("/preview/"), "/preview/");
  assert.equal(normalizeBase("preview"), "/preview/");
});

test("withBase prefixes internal paths and keeps external references intact", () => {
  assert.equal(withBase("/assets/x", "/preview/"), "/preview/assets/x");
  assert.equal(withBase("/", "/preview/"), "/preview/");
  assert.equal(withBase("/", "/"), "/");
  assert.equal(withBase("assets/images/profile.webp", "/"), "/assets/images/profile.webp");
  assert.equal(withBase("./assets/images/doodle/coffee.png", "/preview/"), "/preview/assets/images/doodle/coffee.png");
  assert.equal(withBase("/assets/x", "/"), "/assets/x");
  assert.equal(withBase("https://example.com/x", "/preview/"), "https://example.com/x");
  assert.equal(withBase("//cdn.example.com/x", "/preview/"), "//cdn.example.com/x");
  assert.equal(withBase("mailto:test@example.com", "/preview/"), "mailto:test@example.com");
  assert.equal(withBase("#section", "/preview/"), "#section");
  assert.equal(withBase("/preview/assets/x", "/preview/"), "/preview/assets/x");
});

test("withBase reads BASE_PATH when no explicit base is provided", () => {
  const previous = process.env.BASE_PATH;
  process.env.BASE_PATH = "/preview";

  try {
    assert.equal(withBase("/blog/"), "/preview/blog/");
    assert.equal(absoluteUrl("/feed.xml"), "https://aallam.com/preview/feed.xml");
  } finally {
    if (previous === undefined) {
      delete process.env.BASE_PATH;
    } else {
      process.env.BASE_PATH = previous;
    }
  }
});

test("absoluteUrl builds canonical and feed URLs with the configured base", () => {
  assert.equal(absoluteUrl("/assets/x", "/preview/"), "https://aallam.com/preview/assets/x");
  assert.equal(absoluteUrl("/", "/"), "https://aallam.com/");
  assert.equal(absoluteUrl("/", "/preview/"), "https://aallam.com/preview/");
  assert.equal(absoluteUrl("https://example.com/x", "/preview/"), "https://example.com/x");
});

test("encodeShareQueryValue preserves compatible URLs and escapes query delimiters", () => {
  assert.equal(
    encodeShareQueryValue(
      "Finding a Race Condition with TLA+ https://aallam.com/finding-a-race-condition-with-tla-plus/",
    ),
    "Finding%20a%20Race%20Condition%20with%20TLA+%20https://aallam.com/finding-a-race-condition-with-tla-plus/",
  );
  assert.equal(encodeShareQueryValue("A & B? #1"), "A%20%26%20B%3F%20%231");
});

test("legacyPostSlug and legacyPostUrl preserve colon and nested post URLs", () => {
  assert.equal(legacyPostSlug("_posts/2019-01-29-reactivex:-rxjava.md"), "reactivex-rxjava");
  assert.equal(legacyPostUrl("_posts/2019-01-29-reactivex:-rxjava.md"), "/reactivex-rxjava/");
  assert.equal(
    legacyPostSlug("_posts/rxjava/2019-01-30-rxjava:-collection-operators.md"),
    "rxjava-collection-operators",
  );
  assert.equal(
    legacyPostUrl("_posts/rxjava/2019-01-30-rxjava:-collection-operators.md"),
    "/rxjava-collection-operators/",
  );
  assert.equal(
    legacyPostUrl("_posts/2019-08-08-java-virtual-machine-architecture.md"),
    "/java-virtual-machine-architecture/",
  );
});

test("legacyPostUrl honors normalized front matter permalinks", () => {
  const sourcePath = "_posts/2026-08-02-configuration-is-a-distributed-system.md";

  assert.equal(
    legacyPostUrl(sourcePath, "/configuration-is-a-distributed-system/"),
    "/configuration-is-a-distributed-system/",
  );
  assert.equal(legacyPostUrl(sourcePath, "/custom-path/"), "/custom-path/");
  assert.equal(legacyPostUrl(sourcePath, "custom-path"), "/custom-path/");
  assert.equal(legacyPostUrl(sourcePath, ""), "/configuration-is-a-distributed-system/");
  assert.equal(legacyPostUrl(sourcePath), "/configuration-is-a-distributed-system/");
  assert.throws(() => legacyPostUrl(sourcePath, "https://example.com/custom/"), /permalink/i);
  assert.throws(() => legacyPostUrl(sourcePath, "//example.com/custom/"), /permalink/i);
});

test("postRouteParam maps the effective post URL to the Astro catch-all parameter", () => {
  assert.equal(postRouteParam(legacyPostUrl("_posts/2026-08-02-example.md", "/custom-post/")), "custom-post");
  assert.equal(postRouteParam("/nested/custom-post/"), "nested/custom-post");
});
