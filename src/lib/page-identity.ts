/** Stable page identities used for wrapper classes, navigation, and header visibility. */
export type PageKind = "home" | "blog" | "projects" | "tags" | "about" | "404" | "post";

/**
 * Return the wrapper class used by the shared page shell for a route kind.
 *
 * @param kind Stable page identity.
 * @returns The legacy wrapper class name.
 */
export function wrapperClassFor(kind: PageKind): string {
  return kind === "post" ? "post" : `page ${kind}`;
}

/**
 * Return whether a route kind renders the site header and navigation block.
 *
 * @param kind Stable page identity.
 * @returns True for list and home pages.
 */
export function showsHeaderFor(kind: PageKind): boolean {
  return kind === "home" || kind === "blog" || kind === "projects" || kind === "tags";
}
