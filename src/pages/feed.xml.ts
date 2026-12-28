import type { APIRoute } from "astro";
import { siteConfig } from "../config";
import { visiblePosts } from "../lib/content-visibility";
import { formatXmlSchemaDate } from "../lib/dates";
import { renderMarkdownHtml } from "../lib/markdown/site-markdown";
import { postImage } from "../lib/post-image";
import { getAllPosts } from "../lib/posts";
import { smartifyText } from "../lib/seo";
import { absoluteUrl, legacyPostId, normalizeBase } from "../lib/urls";
import { normalizeWhitespaceText, stripHtmlTags, xmlEscape } from "../lib/xml";

export const GET: APIRoute = async () => {
  const base = normalizeBase(process.env.BASE_PATH || "/");
  const posts = visiblePosts(await getAllPosts()).slice(0, 10);
  const now = formatXmlSchemaDate(new Date());
  const entries = [];

  for (const post of posts) {
    const postTitle = xmlEscape(
      normalizeWhitespaceText(stripHtmlTags(smartifyText(post.title))),
    );
    const link = absoluteUrl(post.url, base);
    const content = (await renderMarkdownHtml(post.body, base)).trim();
    const image = xmlEscape(absoluteUrl(postImage(post), base));
    const categories = [
      ...(post.category.length > 0 ? [JSON.stringify(post.category)] : []),
      ...post.tags,
    ];
    const summary = normalizeWhitespaceText(stripHtmlTags(post.description));

    entries.push(`    <entry>
      <title type="html">${postTitle}</title>
      <link href="${xmlEscape(link)}" rel="alternate" type="text/html" title="${postTitle}" />
      <published>${formatXmlSchemaDate(post.date)}</published>
      <updated>${formatXmlSchemaDate(post.date)}</updated>
      <id>${xmlEscape(absoluteUrl(legacyPostId(post.sourcePath), base))}</id>
      <content type="html" xml:base="${xmlEscape(link)}"><![CDATA[${content}]]></content>
      <author>
        <name></name>
      </author>
${categories.map((category) => `      <category term="${xmlEscape(category)}" />`).join("\n")}${categories.length > 0 ? "\n" : ""}${
        summary
          ? `      <summary type="html"><![CDATA[${summary}]]></summary>\n`
          : ""
      }      <media:thumbnail xmlns:media="http://search.yahoo.com/mrss/" url="${image}" />
      <media:content medium="image" url="${image}" xmlns:media="http://search.yahoo.com/mrss/" />
    </entry>`);
  }

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <generator uri="https://astro.build/" version="7.5.3">Astro</generator>
  <link href="${xmlEscape(absoluteUrl("/feed.xml", base))}" rel="self" type="application/atom+xml" />
  <link href="${xmlEscape(absoluteUrl("/", base))}" rel="alternate" type="text/html" />
  <updated>${now}</updated>
  <id>${xmlEscape(absoluteUrl("/feed.xml", base))}</id>
  <title type="html">${xmlEscape(smartifyText(siteConfig.title || siteConfig.name))}</title>
  <subtitle>${xmlEscape(siteConfig.description)}</subtitle>
${entries.join("\n")}
</feed>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
