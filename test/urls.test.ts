import test from "node:test";
import assert from "node:assert/strict";
import {
  absoluteUrl,
  configuredBase,
  encodeShareQueryValue,
  normalizeBase,
  postFeedId,
  postUrl,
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
  assert.equal(
    withBase("./assets/images/doodle/coffee.png", "/preview/"),
    "/preview/assets/images/doodle/coffee.png",
  );
  assert.equal(withBase("/assets/x", "/"), "/assets/x");
  assert.equal(withBase("https://example.com/x", "/preview/"), "https://example.com/x");
  assert.equal(withBase("//cdn.example.com/x", "/preview/"), "//cdn.example.com/x");
  assert.equal(withBase("mailto:test@example.com", "/preview/"), "mailto:test@example.com");
  assert.equal(withBase("#section", "/preview/"), "#section");
  assert.equal(withBase("/preview/assets/x", "/preview/"), "/preview/assets/x");
});

test("configuredBase reads BASE_PATH when no Astro environment is present", () => {
  const previous = process.env.BASE_PATH;
  process.env.BASE_PATH = "/preview";

  try {
    assert.equal(configuredBase(), "/preview/");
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

test("postUrl and postFeedId derive clean public post URLs", () => {
  assert.equal(postUrl("hello-world"), "/hello-world/");
  assert.equal(postUrl("java-memory-model"), "/java-memory-model/");
  assert.throws(() => postUrl(""), /Unsupported post ID/);
  assert.equal(
    postFeedId({ url: "/java-memory-model/" }, "/"),
    "https://aallam.com/java-memory-model",
  );
  assert.equal(
    postFeedId({ url: "/hello-world/" }, "/preview/"),
    "https://aallam.com/preview/hello-world",
  );
});
