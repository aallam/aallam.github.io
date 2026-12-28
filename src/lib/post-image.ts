/** Minimal post fields needed to resolve the effective social/header image. */
export interface PostImageSource {
  image?: string;
  sourcePath: string;
}

/**
 * Return the effective social/header image path for a post.
 *
 * Posts without an explicit front matter image use the generated title card named after the
 * legacy post source file.
 *
 * @param post Normalized post metadata.
 * @returns A root-relative image path before the configured base is applied.
 */
export function postImage(post: PostImageSource): string {
  if (post.image) {
    return post.image;
  }

  const filename = post.sourcePath.replace(/\\/g, "/").split("/").pop() ?? post.sourcePath;
  const basename = filename.replace(/\.[^.]+$/, "");
  return `/assets/images/generated/posts/${basename}.png`;
}
