import type { APIRoute } from "astro";
import { siteConfig } from "../config";
import { visiblePosts } from "../lib/content-visibility";
import { formatRfc822Date } from "../lib/dates";
import { renderMarkdownHtml } from "../lib/markdown/site-markdown";
import { getAllPosts } from "../lib/posts";
import { absoluteUrl, configuredBase } from "../lib/urls";
import { xmlEscape } from "../lib/xml";

function renderCategoryElement(category: string): string {
  return `        <category>${xmlEscape(category)}</category>`;
}

export const GET: APIRoute = async () => {
  const base = configuredBase();
  const posts = visiblePosts(await getAllPosts())
    .filter((post) => post.tags.includes("GSOC"))
    .slice(0, 10);
  const now = formatRfc822Date(new Date());
  const items = await Promise.all(
    posts.map(async (post) => {
      const link = absoluteUrl(post.url, base);
      const rendered = await renderMarkdownHtml(post.body, base);
      const categories = [...post.tags, ...post.category];
      const categoryXml = categories.map(renderCategoryElement).join("\n");

      return `      <item>
        <title>${xmlEscape(post.title)}</title>
        <description>${xmlEscape(rendered)}</description>
        <pubDate>${formatRfc822Date(post.date)}</pubDate>
        <link>${xmlEscape(link)}</link>
        <guid isPermaLink="true">${xmlEscape(link)}</guid>
${categoryXml}${categories.length > 0 ? "\n" : ""}      </item>`;
    }),
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(siteConfig.title)}</title>
    <description>${xmlEscape(siteConfig.description)}</description>
    <link>${xmlEscape(absoluteUrl("/", base))}</link>
    <atom:link href="${xmlEscape(absoluteUrl("/feed-gsoc.xml", base))}" rel="self" type="application/rss+xml"/>
    <pubDate>${now}</pubDate>
    <lastBuildDate>${now}</lastBuildDate>
    <generator>Astro</generator>
${items.join("\n")}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
