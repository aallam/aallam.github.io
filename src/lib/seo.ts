import { siteConfig } from "../config";
import { formatXmlSchemaDate } from "./dates";
import { postImage } from "./post-image";
import { absoluteUrl, configuredBase } from "./urls";

/** Minimal post fields needed to build blog post SEO metadata. */
export interface SeoPostInput {
  id: string;
  title: string;
  description: string;
  url: string;
  date: Date;
  image?: string;
}

/** Page-level inputs used to build the site SEO metadata contract. */
export interface SeoPageInput {
  title: string;
  description: string;
  canonicalPath: string;
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
}

/** Complete SEO metadata rendered into the document head. */
export interface SeoResult {
  /** Full document `<title>` text including the site name suffix. */
  title: string;
  /** Page title used for Open Graph, Twitter, and JSON-LD headlines. */
  pageTitle: string;
  description: string;
  canonical: string;
  image: string;
  type: "website" | "article";
  publishedTime?: string;
  twitterCard: string;
  jsonLd: Record<string, unknown>;
}

function defaultBase(): string {
  return configuredBase();
}

/**
 * Apply the smart apostrophe substitution used by the SEO and feed templates.
 *
 * @param value Plain text.
 * @returns Text with internal straight apostrophes converted to typographic apostrophes.
 */
export function smartifyText(value: string): string {
  return value.replace(/([\p{L}\p{N}])'([\p{L}\p{N}])/gu, "$1’$2");
}

function escapeOnce(value: string): string {
  return value
    .replace(/&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function documentTitleFor(
  pageTitle: string,
  description: string,
  siteTitle: string,
): string {
  if (pageTitle && pageTitle !== siteTitle) {
    return `${pageTitle} | ${siteTitle}`;
  }

  if (description && siteTitle) {
    return `${siteTitle} | ${description}`;
  }

  return pageTitle || siteTitle;
}

function jsonLdTypeFor(
  type: "website" | "article",
  canonicalPath: string,
): "BlogPosting" | "WebSite" | "WebPage" {
  if (type === "article") {
    return "BlogPosting";
  }

  if (canonicalPath === "/" || canonicalPath === "/about/") {
    return "WebSite";
  }

  return "WebPage";
}

function jsonLdFor(input: {
  jsonLdType: "BlogPosting" | "WebSite" | "WebPage";
  jsonLdTitle: string;
  jsonLdDescription: string;
  canonical: string;
  image: string;
  siteTitle: string;
  publishedTime?: string;
}): Record<string, unknown> {
  if (input.jsonLdType === "BlogPosting") {
    return {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      dateModified: input.publishedTime,
      datePublished: input.publishedTime,
      description: input.jsonLdDescription,
      headline: input.jsonLdTitle,
      image: input.image,
      mainEntityOfPage: { "@type": "WebPage", "@id": input.canonical },
      url: input.canonical,
    };
  }

  if (input.jsonLdType === "WebSite") {
    return {
      "@context": "https://schema.org",
      "@type": "WebSite",
      description: input.jsonLdDescription,
      headline: input.jsonLdTitle,
      image: input.image,
      name: input.siteTitle,
      url: input.canonical,
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    description: input.jsonLdDescription,
    headline: input.jsonLdTitle,
    image: input.image,
    url: input.canonical,
  };
}

function buildSeo(input: SeoPageInput, base: string): SeoResult {
  const type = input.type ?? "website";
  const pageTitle = smartifyText(input.title);
  const description = smartifyText(input.description);
  const siteTitle = siteConfig.title;
  const documentTitle = documentTitleFor(pageTitle, description, siteTitle);
  const canonical = absoluteUrl(input.canonicalPath, base);
  const imagePath = input.image ?? siteConfig.defaultImage;
  const image = absoluteUrl(imagePath, base);
  const jsonLdType = jsonLdTypeFor(type, input.canonicalPath);
  const jsonLd = jsonLdFor({
    jsonLdType,
    jsonLdTitle: escapeOnce(pageTitle),
    jsonLdDescription: escapeOnce(description),
    canonical,
    image,
    siteTitle,
    publishedTime: input.publishedTime,
  });

  return {
    title: documentTitle,
    pageTitle,
    description,
    canonical,
    image,
    type,
    publishedTime: input.publishedTime,
    twitterCard: "summary_large_image",
    jsonLd,
  };
}

/**
 * Build SEO metadata for a non-post page.
 *
 * @param page Page title, description, canonical path, and optional image/date metadata.
 * @param base Deployment base path, defaulting to `BASE_PATH` or `/`.
 * @returns SEO values matching the site metadata contract.
 */
export function seoForPage(page: SeoPageInput, base = defaultBase()): SeoResult {
  return buildSeo(page, base);
}

/**
 * Build SEO metadata for a blog post.
 *
 * @param post Post metadata including its canonical URL and publication date.
 * @param base Deployment base path, defaulting to `BASE_PATH` or `/`.
 * @returns SEO values including the effective social image and BlogPosting JSON-LD.
 */
export function seoForPost(post: SeoPostInput, base = defaultBase()): SeoResult {
  return buildSeo(
    {
      title: post.title,
      description: post.description,
      canonicalPath: post.url,
      image: postImage(post),
      type: "article",
      publishedTime: formatXmlSchemaDate(post.date),
    },
    base,
  );
}
