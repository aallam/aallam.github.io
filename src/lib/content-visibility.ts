/** Visibility flags shared by posts and listing surfaces. */
export interface VisibilityFlags {
  archived?: boolean;
  unlisted?: boolean;
  url?: string;
  tags?: string[];
}

/** Page metadata considered when building the sitemap. */
export interface SitemapPage {
  url: string;
  sitemap?: boolean;
  noindex?: boolean;
}

/**
 * Return true unless a post is explicitly archived or unlisted.
 *
 * @param post Any item carrying legacy visibility flags.
 * @returns Whether the post should appear on public discovery surfaces.
 */
export function isVisible(post: VisibilityFlags): boolean {
  return post.archived !== true && post.unlisted !== true;
}

/**
 * Filter posts to visible entries while preserving input ordering.
 *
 * @param posts Posts or post-like records.
 * @returns Visible posts in the same order.
 */
export function visiblePosts<T extends VisibilityFlags>(posts: readonly T[]): T[] {
  return posts.filter((post) => isVisible(post));
}

/**
 * Filter posts to visible entries explicitly listed on the blog.
 *
 * @param posts Posts or post-like records.
 * @returns Visible blog posts in the same order.
 */
export function visibleBlogPosts<T extends VisibilityFlags & { blog?: boolean }>(
  posts: readonly T[],
): T[] {
  return posts.filter((post) => post.blog === true && isVisible(post));
}

/**
 * Return up to `limit` visible posts sharing a tag with the current post.
 *
 * Preserves input order, excludes the current post by identity or URL, and removes duplicate URLs.
 *
 * @param posts Candidate posts in display order.
 * @param current Current post.
 * @param limit Maximum number of related posts.
 * @returns Related visible posts.
 */
export function relatedPosts<T extends VisibilityFlags>(
  posts: readonly T[],
  current: T,
  limit = 5,
): T[] {
  const currentTags = current.tags ?? [];
  const currentUrl = current.url;
  const seenUrls = new Set<string | undefined>();
  const related: T[] = [];

  for (const post of posts) {
    if (related.length >= Math.max(0, Math.trunc(limit))) {
      break;
    }

    if (!isVisible(post)) {
      continue;
    }

    const url = post.url;
    if (post === current || url === currentUrl || seenUrls.has(url)) {
      continue;
    }

    const tags = post.tags ?? [];
    if (!tags.some((tag) => currentTags.includes(tag))) {
      continue;
    }

    if (url !== undefined) {
      seenUrls.add(url);
    }
    related.push(post);
  }

  return related;
}

/**
 * Return pages that should appear in the sitemap.
 *
 * @param pages Site page candidates.
 * @returns Indexable pages preserving input order.
 */
export function sitemapPages<T extends SitemapPage>(pages: readonly T[]): T[] {
  return pages.filter((page) => page.sitemap !== false && page.noindex !== true);
}
