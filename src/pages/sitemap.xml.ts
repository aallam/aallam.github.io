import type { APIRoute } from "astro";
import { sitemapPages, visiblePosts } from "../lib/content-visibility";
import { getAllPosts } from "../lib/posts";
import { SITEMAP_STATIC_PAGES } from "../lib/site-pages";
import { absoluteUrl, normalizeBase } from "../lib/urls";
import { xmlEscape } from "../lib/xml";

export const GET: APIRoute = async () => {
  const base = normalizeBase(process.env.BASE_PATH || "/");
  const posts = visiblePosts(await getAllPosts());
  const pages = sitemapPages(SITEMAP_STATIC_PAGES);
  const urls = [
    ...posts.map((post) => absoluteUrl(post.url, base)),
    ...pages.map((page) => absoluteUrl(page.url, base)),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `    <url>
        <loc>${xmlEscape(url)}</loc>
    </url>`).join("\n")}
</urlset>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
