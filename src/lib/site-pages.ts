import type { PageKind } from "./page-identity";

/** Metadata for a non-post page route. */
export interface StaticPageMeta {
  pageKind: Exclude<PageKind, "post">;
  url: string;
  sitemap: boolean;
}

/**
 * Static page routes in the order used by the legacy sitemap.
 *
 * Keep this registry as the single source for canonical page URLs, page kinds, and sitemap
 * inclusion for non-post pages.
 */
export const STATIC_PAGES = {
  about: { pageKind: "about", url: "/about/", sitemap: true },
  blog: { pageKind: "blog", url: "/blog/", sitemap: true },
  home: { pageKind: "home", url: "/", sitemap: true },
  projects: { pageKind: "projects", url: "/projects/", sitemap: true },
  tags: { pageKind: "tags", url: "/tags/", sitemap: true },
  notFound: { pageKind: "404", url: "/404", sitemap: false },
} as const satisfies Record<string, StaticPageMeta>;

/** Static pages eligible for the sitemap, preserving registry order. */
export const SITEMAP_STATIC_PAGES = Object.values(STATIC_PAGES).filter(
  (page) => page.sitemap,
);
