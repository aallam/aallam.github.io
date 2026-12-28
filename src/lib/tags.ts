import type { LegacyPost } from "./posts";
import { visiblePosts } from "./content-visibility";

/** One visible tag section on the tags page. */
export interface TagIndexEntry {
  tag: string;
  slug: string;
  posts: LegacyPost[];
}

/**
 * Slugify a tag name using Jekyll's default slug rules.
 *
 * @param tag Raw tag name.
 * @returns Lowercase URL fragment slug.
 */
export function tagSlug(tag: string): string {
  return tag
    .toLowerCase()
    .replace(/[^\p{M}\p{L}\p{Nd}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Build visible tag sections in the legacy Jekyll ordering.
 *
 * Tag sections are ordered by first appearance in ascending post reading order, and each section
 * lists its visible posts oldest first.
 *
 * @param posts All posts loaded from the collection.
 * @returns Visible tag sections with heading slugs and ordered posts.
 */
export function buildTagIndex(posts: readonly LegacyPost[]): TagIndexEntry[] {
  const readingOrder = [...posts].sort((a, b) => a.date.getTime() - b.date.getTime());
  const tagPosts = new Map<string, LegacyPost[]>();

  for (const post of readingOrder) {
    for (const tag of post.tags) {
      const existing = tagPosts.get(tag);
      if (existing) {
        existing.push(post);
      } else {
        tagPosts.set(tag, [post]);
      }
    }
  }

  const index: TagIndexEntry[] = [];

  for (const [tag, taggedPosts] of tagPosts) {
    const newestFirst = [...taggedPosts].sort((a, b) => b.date.getTime() - a.date.getTime());
    const visible = visiblePosts(newestFirst);

    if (visible.length === 0) {
      continue;
    }

    index.push({ tag, slug: tagSlug(tag), posts: [...visible].reverse() });
  }

  return index;
}
