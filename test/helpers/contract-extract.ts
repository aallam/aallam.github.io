import fs from "node:fs";
import path from "node:path";

/** A heading extracted from built HTML. */
export interface HeadingContract {
  level: number;
  id: string | null;
  text: string;
}

/** Contract fields extracted from a built HTML document. */
export interface HtmlContract {
  file: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  ogImage: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogUrl: string | null;
  ogSiteName: string | null;
  ogType: string | null;
  twitterCard: string | null;
  twitterImage: string | null;
  twitterTitle: string | null;
  publishedTime: string | null;
  jsonLd: Record<string, unknown> | string | null;
  noindex: boolean;
  bodyClasses: string[];
  headings: HeadingContract[];
  hasThemeToggle: boolean;
  hasMermaid: boolean;
  hasCopyCode: boolean;
  relatedCount: number;
  readingTime: number | null;
}

/** A normalized entry from an Atom feed. */
export interface AtomEntry {
  title: string | null;
  link: string | null;
  published: string | null;
  updated: string | null;
  id: string | null;
  categories: string[];
  summary: string | null;
  image: string | null;
  hasContent: boolean;
}

/** A normalized item from an RSS feed. */
export interface RssEntry {
  title: string | null;
  description: string | null;
  pubDate: string | null;
  link: string | null;
  guid: string | null;
  categories: string[];
}

/** Convert platform separators to POSIX for deterministic fixture keys. */
export function posixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

/** Recursively list files under a directory. */
export function walkFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  return fs.readdirSync(dirPath, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      return walkFiles(fullPath);
    }
    return [fullPath];
  });
}

/** Decode common HTML/XML character references. */
export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&nbsp;", "\u00a0")
    .replaceAll("&amp;", "&");
}

/** Collapse all whitespace runs to single spaces and trim. */
export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Remove HTML tags without decoding entities. */
export function stripTags(value: string): string {
  let result = "";
  let index = 0;
  while (index < value.length) {
    const start = value.indexOf("<", index);
    if (start === -1) {
      result += value.slice(index);
      break;
    }
    result += value.slice(index, start);
    const end = value.indexOf(">", start + 1);
    if (end === -1) {
      result += value.slice(start);
      break;
    }
    index = end + 1;
  }
  return result;
}

/** Return decoded, whitespace-normalized text content from an HTML fragment. */
export function textContent(value: string): string {
  return normalizeWhitespace(decodeEntities(stripTags(value)));
}

/** Map a built HTML file path to its public route path. */
export function routeForHtmlFile(relativeFile: string): string | null {
  if (relativeFile === "index.html") {
    return "/";
  }
  if (relativeFile === "404.html") {
    return "/404.html";
  }
  if (relativeFile.endsWith("/index.html")) {
    return `/${relativeFile.slice(0, -"index.html".length)}`;
  }
  return null;
}

function extractHeadings(html: string): HeadingContract[] {
  const headings: HeadingContract[] = [];

  for (const match of html.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)) {
    const [, level, attributes, content] = match;
    const idMatch = attributes.match(/\bid="([^"]*)"/);
    headings.push({
      level: Number(level),
      id: idMatch ? decodeEntities(idMatch[1]) : null,
      text: textContent(content),
    });
  }

  return headings;
}

/** Extract the page contract fixture fields from a built HTML document. */
export function extractHtmlContract(html: string, relativeFile: string): HtmlContract {
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const descriptionMatch = html.match(/<meta name="description" content="([^"]*)"/i);
  const canonicalMatch = html.match(/<link rel="canonical" href="([^"]*)"/i);
  const ogImageMatch = html.match(/<meta property="og:image" content="([^"]*)"/i);
  const bodyMatch = html.match(/<body[^>]*>\s*<div class="([^"]*)">\s*<div class="([^"]*)">/i);
  const readingTimeMatch = html.match(/class="reading-time"[^>]*>\s*(\d+)\s+min/);
  const metaContent = (selector: string, attribute: string): string | null => {
    const pattern = new RegExp(`<meta ${selector}="${attribute}" content="([^"]*)"`, "i");
    const match = html.match(pattern);
    return match ? decodeEntities(match[1]) : null;
  };
  let jsonLd: Record<string, unknown> | string | null = null;
  const lowerHtml = html.toLowerCase();
  const jsonLdStart = lowerHtml.indexOf('<script type="application/ld+json">');
  if (jsonLdStart !== -1) {
    const contentStart = jsonLdStart + '<script type="application/ld+json">'.length;
    const contentEnd = lowerHtml.indexOf("</script>", contentStart);
    if (contentEnd !== -1) {
      const jsonLdText = html.slice(contentStart, contentEnd).trim();
      try {
        jsonLd = JSON.parse(jsonLdText) as Record<string, unknown> | string;
      } catch {
        jsonLd = jsonLdText;
      }
    }
  }

  return {
    file: relativeFile,
    title: titleMatch ? textContent(titleMatch[1]) : null,
    description: descriptionMatch ? decodeEntities(descriptionMatch[1]) : null,
    canonical: canonicalMatch ? decodeEntities(canonicalMatch[1]) : null,
    ogImage: ogImageMatch ? decodeEntities(ogImageMatch[1]) : null,
    ogTitle: metaContent("property", "og:title"),
    ogDescription: metaContent("property", "og:description"),
    ogUrl: metaContent("property", "og:url"),
    ogSiteName: metaContent("property", "og:site_name"),
    ogType: metaContent("property", "og:type"),
    twitterCard: metaContent("name", "twitter:card"),
    twitterImage: metaContent("name", "twitter:image"),
    twitterTitle: metaContent("name", "twitter:title"),
    publishedTime: metaContent("property", "article:published_time"),
    jsonLd,
    noindex: /<meta\s+(?:name="robots"|name=robots)\s+content="noindex, nofollow"/i.test(html),
    bodyClasses: bodyMatch ? [...bodyMatch.slice(1).map(decodeEntities)] : [],
    headings: extractHeadings(html),
    hasThemeToggle: html.includes("data-theme-toggle"),
    hasMermaid: html.includes("data-mermaid-script"),
    hasCopyCode: html.includes("data-copy-code-script"),
    relatedCount: (html.match(/<li class="relatedPost">/g) ?? []).length,
    readingTime: readingTimeMatch ? Number(readingTimeMatch[1]) : null,
  };
}

/** Build a placeholder contract for XML routes. */
export function extractXmlRouteContract(relativeFile: string): HtmlContract {
  return {
    file: relativeFile,
    title: null,
    description: null,
    canonical: null,
    ogImage: null,
    ogTitle: null,
    ogDescription: null,
    ogUrl: null,
    ogSiteName: null,
    ogType: null,
    twitterCard: null,
    twitterImage: null,
    twitterTitle: null,
    publishedTime: null,
    jsonLd: null,
    noindex: false,
    bodyClasses: [],
    headings: [],
    hasThemeToggle: false,
    hasMermaid: false,
    hasCopyCode: false,
    relatedCount: 0,
    readingTime: null,
  };
}

/** Extract normalized Atom entry data from `feed.xml`. */
export function extractAtomEntries(feedXml: string): AtomEntry[] {
  const entries: AtomEntry[] = [];

  for (const match of feedXml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const block = match[1];
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link href="([^"]*)"/);
    const publishedMatch = block.match(/<published>([\s\S]*?)<\/published>/);
    const updatedMatch = block.match(/<updated>([\s\S]*?)<\/updated>/);
    const idMatch = block.match(/<id>([\s\S]*?)<\/id>/);
    const summaryMatch = block.match(/<summary type="html">(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/summary>/);
    const imageMatch = block.match(/<media:thumbnail[^>]*url="([^"]*)"/);

    entries.push({
      title: titleMatch ? decodeEntities(titleMatch[1]) : null,
      link: linkMatch ? decodeEntities(linkMatch[1]) : null,
      published: publishedMatch ? normalizeWhitespace(decodeEntities(publishedMatch[1])) : null,
      updated: updatedMatch ? normalizeWhitespace(decodeEntities(updatedMatch[1])) : null,
      id: idMatch ? decodeEntities(idMatch[1]) : null,
      categories: Array.from(block.matchAll(/<category term="([^"]*)"\s*\/>/g), (category) =>
        decodeEntities(category[1]),
      ),
      summary: summaryMatch ? normalizeWhitespace(summaryMatch[1]) : null,
      image: imageMatch ? decodeEntities(imageMatch[1]) : null,
      hasContent: /<content type="html"/.test(block),
    });
  }

  return entries;
}

/** Extract normalized RSS item data from `feed-gsoc.xml`. */
export function extractRssEntries(feedXml: string): RssEntry[] {
  const entries: RssEntry[] = [];

  for (const match of feedXml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const descriptionMatch = block.match(/<description>([\s\S]*?)<\/description>/);
    const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const guidMatch = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/);

    entries.push({
      title: titleMatch ? textContent(titleMatch[1]) : null,
      description: descriptionMatch ? textContent(decodeEntities(descriptionMatch[1])) : null,
      pubDate: pubDateMatch ? normalizeWhitespace(decodeEntities(pubDateMatch[1])) : null,
      link: linkMatch ? decodeEntities(linkMatch[1]) : null,
      guid: guidMatch ? decodeEntities(guidMatch[1]) : null,
      categories: Array.from(block.matchAll(/<category>([\s\S]*?)<\/category>/g), (category) =>
        textContent(category[1]),
      ),
    });
  }

  return entries;
}

/** Extract sorted sitemap URLs from `sitemap.xml`. */
export function extractSitemapFromXml(sitemapXml: string): string[] {
  return Array.from(sitemapXml.matchAll(/<loc>([\s\S]*?)<\/loc>/g), (match) =>
    decodeEntities(normalizeWhitespace(match[1])),
  ).sort((left, right) => left.localeCompare(right));
}
