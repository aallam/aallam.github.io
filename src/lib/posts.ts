import { getCollection } from "astro:content";
import { parseLegacyPostDate, formatPostDate } from "./dates";
import { hasPreformattedContent } from "./markdown-content";
import { normalizePostTags, normalizeTagValue } from "./post-data";
import { readingTimeMinutes } from "./reading-time";
import { legacyPostSlug, legacyPostUrl } from "./urls";

/** Normalized metadata and raw Markdown body for one legacy Jekyll post. */
export interface LegacyPost {
  id: string;
  sourcePath: string;
  slug: string;
  url: string;
  title: string;
  description: string;
  date: Date;
  displayDate: string;
  tags: string[];
  category: string[];
  image?: string;
  archived: boolean;
  unlisted: boolean;
  noindex: boolean;
  blog: boolean;
  projects: boolean;
  star: boolean;
  series?: string;
  mermaid: boolean;
  hasCodeBlock: boolean;
  readingTimeMinutes: number;
  headerImage: boolean;
  jemoji?: string;
  body: string;
}

/**
 * Load every post from the `blog` content collection, sorted newest first.
 *
 * Legacy slugs, dates, flags, and tag normalization keep the existing Jekyll URLs and metadata.
 *
 * @returns All published and hidden posts in reverse chronological order.
 */
export async function getAllPosts(): Promise<LegacyPost[]> {
  const entries = await getCollection("blog");

  const posts = entries.map((entry): LegacyPost => {
    const sourcePath = entry.filePath ?? `_posts/${entry.id}.md`;
    const data = entry.data;
    const date = parseLegacyPostDate(sourcePath, data.date);
    const body = entry.body ?? "";

    return {
      id: entry.id,
      sourcePath,
      slug: legacyPostSlug(sourcePath),
      url: legacyPostUrl(sourcePath, data.permalink),
      title: data.title,
      description: data.description,
      date,
      displayDate: formatPostDate(date, "long"),
      tags: normalizePostTags(data),
      category: normalizeTagValue(data.category),
      image: data.image,
      archived: data.archived,
      unlisted: data.unlisted,
      noindex: data.noindex,
      blog: data.blog,
      projects: data.projects,
      star: data.star,
      series: data.series,
      mermaid: data.mermaid,
      hasCodeBlock: hasPreformattedContent(body),
      readingTimeMinutes: readingTimeMinutes(body),
      headerImage: data.headerImage,
      jemoji: data.jemoji,
      body,
    };
  });

  return posts.sort((a, b) => b.date.getTime() - a.date.getTime());
}
