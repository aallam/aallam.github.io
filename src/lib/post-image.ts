/** Minimal post fields needed to resolve the effective social/header image. */
export interface PostImageSource {
  id: string;
  image?: string;
}

/**
 * Return the effective social/header image path for a post.
 *
 * Posts without an explicit front matter image use the generated title card named after the
 * post ID.
 *
 * @param post Normalized post metadata.
 * @returns A root-relative image path before the configured base is applied.
 */
export function postImage(post: PostImageSource): string {
  return post.image ?? `/assets/images/generated/posts/${post.id}.png`;
}
