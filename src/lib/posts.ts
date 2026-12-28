import { getCollection, type CollectionEntry } from "astro:content";
import { formatPostDate } from "./dates";
import { hasPreformattedContent } from "./markdown-content";
import { readingTimeMinutes } from "./reading-time";
import { postUrl } from "./urls";

/** Astro collection entry for one blog post. */
export type PostEntry = CollectionEntry<"blog">;

/** Normalized metadata and raw Markdown body for one blog post. */
export interface Post {
  entry: PostEntry;
  id: string;
  filePath: string;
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
  body: string;
}

/**
 * Load every post from the `blog` content collection, sorted newest first.
 *
 * @returns All published and hidden posts in reverse chronological order.
 */
export async function getAllPosts(): Promise<Post[]> {
  const entries = await getCollection("blog");

  const posts = entries.map((entry): Post => {
    const data = entry.data;
    const body = entry.body ?? "";
    const filePath = entry.filePath ?? `src/content/blog/${entry.id}.md`;

    return {
      entry,
      id: entry.id,
      filePath,
      url: postUrl(entry.id),
      title: data.title,
      description: data.description,
      date: data.date,
      displayDate: formatPostDate(data.date, "long"),
      tags: data.tags,
      category: data.category,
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
      readingTimeMinutes: data.readingTime ?? readingTimeMinutes(body),
      headerImage: data.headerImage,
      body,
    };
  });

  return posts.sort((a, b) => b.date.getTime() - a.date.getTime());
}
