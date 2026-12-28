import test from "node:test";
import assert from "node:assert/strict";
import { SITEMAP_STATIC_PAGES, STATIC_PAGES } from "../src/lib/site-pages.ts";

test("static page registry preserves legacy sitemap order and excludes 404", () => {
  assert.deepEqual(
    Object.values(STATIC_PAGES).map(({ url, pageKind, sitemap }) => [url, pageKind, sitemap]),
    [
      ["/about/", "about", true],
      ["/blog/", "blog", true],
      ["/", "home", true],
      ["/projects/", "projects", true],
      ["/tags/", "tags", true],
      ["/404", "404", false],
    ],
  );
  assert.deepEqual(
    SITEMAP_STATIC_PAGES.map((page) => page.url),
    ["/about/", "/blog/", "/", "/projects/", "/tags/"],
  );
});
