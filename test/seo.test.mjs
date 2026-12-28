import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { extractHtmlContract } from "../scripts/lib/parity-extract.mjs";
import { seoForPage, seoForPost } from "../src/lib/seo.ts";

const rootDir = process.cwd();
const fixture = JSON.parse(
  fs.readFileSync(path.join(rootDir, "test", "fixtures", "jekyll-parity.json"), "utf8"),
);

const seoFields = [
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
];

test("built route metadata matches the Jekyll SEO fixture", () => {
  for (const [route, expected] of Object.entries(fixture.routes)) {
    if (route.endsWith(".xml")) {
      continue;
    }

    const filePath = path.join(rootDir, "dist", expected.file);
    const actual = extractHtmlContract(fs.readFileSync(filePath, "utf8"), expected.file);

    for (const field of seoFields) {
      assert.deepEqual(actual[field], expected[field], `${route} ${field} changed`);
    }
  }
});

test("seoForPage builds page metadata with the configured base and JSON-LD type", () => {
  const about = seoForPage(
    {
      title: "About",
      description: "About page",
      canonicalPath: "/about/",
    },
    "/preview/",
  );

  assert.equal(about.title, "About | Mouaad Aallam");
  assert.equal(about.pageTitle, "About");
  assert.equal(about.canonical, "https://aallam.com/preview/about/");
  assert.equal(about.image, "https://aallam.com/preview/assets/images/social-card.png");
  assert.equal(about.type, "website");
  assert.equal(about.twitterCard, "summary_large_image");
  assert.equal(about.jsonLd["@type"], "WebSite");
  assert.equal(about.jsonLd.name, "Mouaad Aallam");
  assert.equal(about.jsonLd.url, "https://aallam.com/preview/about/");

  const blog = seoForPage(
    { title: "Blog", description: "Blog page", canonicalPath: "/blog/" },
    "/",
  );
  assert.equal(blog.jsonLd["@type"], "WebPage");
  assert.equal(blog.canonical, "https://aallam.com/blog/");

  const gsoc = seoForPage(
    { title: "GSOC'16", description: "Google Summer Of Code", canonicalPath: "/gsoc16/" },
    "/",
  );
  assert.equal(gsoc.pageTitle, "GSOC’16");
  assert.equal(gsoc.title, "GSOC’16 | Mouaad Aallam");
});

test("seoForPost builds BlogPosting metadata and escapes JSON-LD text", () => {
  const post = {
    title: "RxJava: Observable & Observer",
    description: "Description",
    url: "/rxjava-observable-and-observer/",
    sourcePath: "_posts/2026-01-02-rxjava-observable-and-observer.md",
    date: new Date(Date.UTC(2026, 0, 2, 12, 10)),
  };
  const seo = seoForPost(post, "/");

  assert.equal(seo.title, "RxJava: Observable & Observer | Mouaad Aallam");
  assert.equal(seo.canonical, "https://aallam.com/rxjava-observable-and-observer/");
  assert.equal(
    seo.image,
    "https://aallam.com/assets/images/generated/posts/2026-01-02-rxjava-observable-and-observer.png",
  );
  assert.equal(seo.type, "article");
  assert.equal(seo.publishedTime, "2026-01-02T12:10:00+00:00");
  assert.equal(seo.jsonLd["@type"], "BlogPosting");
  assert.equal(seo.jsonLd.headline, "RxJava: Observable &amp; Observer");
  assert.equal(seo.jsonLd.datePublished, "2026-01-02T12:10:00+00:00");
  assert.equal(seo.jsonLd.dateModified, "2026-01-02T12:10:00+00:00");
  assert.deepEqual(seo.jsonLd.mainEntityOfPage, {
    "@type": "WebPage",
    "@id": "https://aallam.com/rxjava-observable-and-observer/",
  });

  const withImage = seoForPost(
    { ...post, image: "/assets/images/blog/custom.png" },
    "/preview/",
  );
  assert.equal(withImage.image, "https://aallam.com/preview/assets/images/blog/custom.png");
  assert.equal(withImage.canonical, "https://aallam.com/preview/rxjava-observable-and-observer/");
});
