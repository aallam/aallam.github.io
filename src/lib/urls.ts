import { siteConfig } from "../config";

/**
 * Resolve the configured deployment base path for Astro and Node scripts.
 *
 * Astro exposes the normalized Vite base through `import.meta.env.BASE_URL`. When these helpers
 * run directly under Node tests or scripts, fall back to `BASE_PATH`.
 *
 * @returns A leading and trailing slash-prefixed base path.
 */
export function configuredBase(): string {
  const envBase =
    typeof import.meta.env === "object" && import.meta.env !== null
      ? import.meta.env.BASE_URL
      : undefined;
  return normalizeBase(envBase ?? process.env.BASE_PATH ?? "/");
}

function hasSchemeOrProtocolRelative(value: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value);
}

function stripLeadingSlashes(value: string): string {
  let start = 0;
  while (value[start] === "/") {
    start += 1;
  }
  return value.slice(start);
}

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") {
    end -= 1;
  }
  return value.slice(0, end);
}

/**
 * Normalize a deployment base path to either `/` or `/<prefix>/`.
 *
 * @param value Raw base path such as `/`, `preview`, `/preview`, or `/preview/`.
 * @returns A leading and trailing slash-prefixed base path.
 */
export function normalizeBase(value: string): string {
  const trimmed = value.trim();

  if (!trimmed || trimmed === "/") {
    return "/";
  }

  const withoutLeading = stripTrailingSlashes(stripLeadingSlashes(trimmed));
  return withoutLeading ? `/${withoutLeading}/` : "/";
}

/**
 * Prefix an internal site path with the configured base path.
 *
 * External URLs, protocol-relative URLs, fragments, and absolute URLs are returned unchanged.
 * Relative asset and page paths are normalized to a leading slash before the base is applied.
 *
 * @param path Internal site path or URL.
 * @param base Normalized or unnormalized base path.
 * @returns The path prefixed with the base path exactly once.
 */
export function withBase(path: string, base = configuredBase()): string {
  if (path.startsWith("#") || hasSchemeOrProtocolRelative(path)) {
    return path;
  }

  const normalizedBase = normalizeBase(base);
  const relativePath = path.startsWith("./") ? path.slice(2) : path;
  const normalizedPath = (relativePath.startsWith("/") ? relativePath : `/${relativePath}`).replace(
    /\/{2,}/g,
    "/",
  );

  if (normalizedBase === "/") {
    return normalizedPath;
  }

  if (normalizedPath === "/") {
    return normalizedBase;
  }

  const baseWithoutTrailingSlash = normalizedBase.slice(0, -1);
  if (
    normalizedPath === baseWithoutTrailingSlash ||
    normalizedPath.startsWith(normalizedBase)
  ) {
    return normalizedPath;
  }

  return `${baseWithoutTrailingSlash}${normalizedPath}`;
}

/**
 * Build an absolute production URL for an internal site path.
 *
 * The configured base path is applied before prefixing the site origin.
 *
 * @param path Internal site path or an already absolute external URL.
 * @param base Base path used for internal paths.
 * @returns An absolute URL.
 */
export function absoluteUrl(path: string, base = configuredBase()): string {
  if (hasSchemeOrProtocolRelative(path)) {
    return path;
  }

  const origin = stripTrailingSlashes(siteConfig.url);
  return `${origin}${withBase(path, base)}`;
}

/**
 * Encode a share-link query value while keeping path characters readable.
 *
 * @param value Raw share text or URL.
 * @returns URI-encoded query value with query delimiters escaped.
 */
export function encodeShareQueryValue(value: string): string {
  return encodeURI(value).replaceAll(/[&?#]/g, (character) => encodeURIComponent(character));
}

/**
 * Derive the published URL for a post entry ID.
 *
 * @param id Content collection entry ID without a file extension.
 * @returns A root-relative post URL with a trailing slash.
 */
export function postUrl(id: string): string {
  const slug = stripTrailingSlashes(stripLeadingSlashes(id));
  if (!slug) {
    throw new Error(`Unsupported post ID: ${id}`);
  }
  return `/${slug}/`;
}

/**
 * Derive the stable Atom document ID for a post.
 *
 * @param post Post carrying its root-relative URL.
 * @param base Deployment base path, defaulting to `BASE_PATH` or `/`.
 * @returns An absolute document URL without a trailing slash.
 */
export function postFeedId(post: { url: string }, base = configuredBase()): string {
  return absoluteUrl(stripTrailingSlashes(post.url), base);
}
